import { choices } from "./model";
import { fixtures, schema } from "./fixtures";
// The project uses Node 20 typings. SQLite is provided by the local Node 24 runtime.
type Row = Record<string, string | number | Uint8Array>;
export interface DatabaseSync {
  close(): void;
  exec(sql: string): void;
  prepare(sql: string): {
    all(...params: unknown[]): Row[];
    get(...params: unknown[]): Row | undefined;
    run(...params: unknown[]): { changes: number };
  };
}
import { mkdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { faces, validateEntry, type Entry } from "./model";

export type Actor = {
  roster?: import("./model").Member[];
  id: string;
  role: string;
  team: string;
  name: string;
};
export const photoPrefix = "/dashboard/comunidad/mural?foto=";

export function openWall() {
  const dir = join(
    process.env.LOCALAPPDATA || homedir(),
    "Datafut",
    "vestuario-local",
  );
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as {
    DatabaseSync: new (file: string) => DatabaseSync;
  };
  const db = new DatabaseSync(join(dir, "mural.sqlite"));
  db.exec("PRAGMA busy_timeout=4000; PRAGMA foreign_keys=ON;");
  initialize(db);
  return db;
}

export function initialize(db: DatabaseSync) {
  db.exec(`
 CREATE TABLE IF NOT EXISTS posts(
 id TEXT PRIMARY KEY, team TEXT NOT NULL, author TEXT NOT NULL, authorId TEXT NOT NULL,
 title TEXT NOT NULL, body TEXT NOT NULL, category TEXT NOT NULL,
 created INTEGER NOT NULL, pinned INTEGER NOT NULL, draft INTEGER NOT NULL);
 CREATE INDEX IF NOT EXISTS wallTeam ON posts(team,created);
 CREATE TABLE IF NOT EXISTS images(
 id TEXT PRIMARY KEY, post TEXT REFERENCES posts ON DELETE CASCADE, ordinal INTEGER, bytes BLOB);
 CREATE INDEX IF NOT EXISTS wallPhotos ON images(post,ordinal);
 CREATE TABLE IF NOT EXISTS reactions(
 post TEXT REFERENCES posts ON DELETE CASCADE, member TEXT, face TEXT, PRIMARY KEY(post,member));
 CREATE TABLE IF NOT EXISTS reads(
 post TEXT REFERENCES posts ON DELETE CASCADE, member TEXT, PRIMARY KEY(post,member));`);
  db.exec(schema);
}

export function wall(db: DatabaseSync, actor: Actor) {
  const { id, team, role } = actor;
  const calls = fixtures(db, actor);
  const admin = role === "admin";
  const visible = "team=? AND (draft=0 OR ?=1)";
  const args = [team, Number(admin)] as const;
  function find(post: string) {
    return db
      .prepare("SELECT * FROM posts WHERE id=? AND " + visible)
      .get(post, ...args);
  }
  function apply(op: string, key: string, input: unknown) {
    const current = key ? find(key) : undefined;
    if (key && !current) throw Error("missing");
    if (op === "seen" && current && !current.draft) {
      db.prepare("INSERT OR IGNORE INTO reads VALUES (?,?)").run(key, id);
      return;
    }
    if (current && !current.draft) {
      if (op === "attendance") return calls.respond(key, input);
      if (op === "close") return calls.close(key, input);
      if (op === "react" && calls.get(key)) throw Error("forbidden");
    }
    if (op === "react" && current && !current.draft && role === "player") {
      if (input === "")
        db.prepare("DELETE FROM reactions WHERE post=? AND member=?").run(
          key,
          id,
        );
      else if (typeof input === "string" && faces.includes(input)) {
        db.prepare(
          "INSERT INTO reactions VALUES(?,?,?) ON CONFLICT(post,member) DO UPDATE SET face=excluded.face",
        ).run(key, id, input);
      } else throw Error("invalid");
      return;
    }
    if (!admin) throw Error("forbidden");
    if (op === "delete" && current) {
      db.prepare("DELETE FROM posts WHERE id=?").run(key);
      return;
    }
    if (op === "pin" && current && !current.draft) {
      db.prepare("UPDATE posts SET pinned=0 WHERE team=?").run(team);
      if (!current.pinned)
        db.prepare("UPDATE posts SET pinned=1 WHERE id=?").run(key);
      return;
    }
    if (op !== "save") throw Error("invalid");
    const data = validateEntry(input);
    if (
      (data.category === "Convocatorias") !== !!data.match ||
      (data.match && data.photos.length) ||
      (current && !!calls.get(key) !== !!data.match)
    )
      throw Error("invalid");
    const post = key || randomUUID();
    const pin = Number(data.pinned && !data.draft);
    if (pin) db.prepare("UPDATE posts SET pinned=0 WHERE team=?").run(team);
    const time =
      current && !current.draft ? Number(current.created) : Date.now();
    db.prepare(
      `INSERT INTO posts VALUES(?,?,?,?,?,?,?,?,?,?)
     ON CONFLICT(id) DO UPDATE SET title=excluded.title,body=excluded.body,category=excluded.category,
     created=excluded.created,pinned=excluded.pinned,draft=excluded.draft`,
    ).run(
      post,
      team,
      actor.name,
      id,
      data.title.trim(),
      data.body.trim(),
      data.category,
      time,
      pin,
      Number(data.draft),
    );
    if (data.match) calls.save(post, data.match);
    if (data.draft) db.prepare("DELETE FROM reads WHERE post=?").run(post);
    db.prepare("UPDATE images SET ordinal=-1 WHERE post=?").run(post);
    data.photos.forEach((url, n) => {
      if (url.startsWith(photoPrefix)) {
        const result = db
          .prepare(
            "UPDATE images SET ordinal=? WHERE id=? AND post=? AND ordinal=-1",
          )
          .run(n, url.slice(photoPrefix.length), post);
        if (!result.changes) throw Error("invalid");
      } else {
        if (!url.startsWith("data:image/jpeg;base64,")) throw Error("invalid");
        const bytes = Buffer.from(url.slice(23), "base64");
        if (
          bytes.length > 4000000 ||
          bytes[0] !== 255 ||
          bytes[1] !== 216 ||
          bytes[2] !== 255
        )
          throw Error("invalid");
        db.prepare("INSERT INTO images VALUES(?,?,?,?)").run(
          randomUUID(),
          post,
          n,
          bytes,
        );
      }
    });
    db.prepare("DELETE FROM images WHERE post=? AND ordinal=-1").run(post);
  }
  return {
    share(key: string) {
      if (!admin) throw Error("forbidden");
      const post = find(key);
      if (!post || post.draft) throw Error("missing");
      const { match, attendance } = calls.details(key);
      if (!match || !attendance) throw Error("missing");
      const date = new Date(match.day + "T12:00:00Z").toLocaleDateString(
        "es-CL",
        { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" },
      );
      const groups: string[][] = [[], [], []];
      for (const { name, status } of attendance.players) {
        const group = status === choices[0] ? 0 : status === choices[1] ? 1 : 2;
        groups[group].push(name.replace(/\s+/g, " ").trim());
      }
      const sections = ["Nómina · Confirmados", "Ausentes", "Pendientes"].map(
        (label, i) => {
          const names = groups[i];
          return [
            label + " (" + names.length + "):",
            ...(names.length
              ? names.map((name, index) => index + 1 + ". " + name)
              : ["Sin jugadores"]),
          ].join("\n");
        },
      );
      const header = [
        "Rival: " + match.rival,
        date[0].toUpperCase() + date.slice(1),
        "Hora partido: " + match.start,
        "Hora citación: " + match.meet,
        "Cancha: " + match.pitch,
        post.body,
        attendance.closed ? "Convocatoria cerrada" : "",
      ]
        .filter(Boolean)
        .join("\n");
      return [header, ...sections].join("\n\n");
    },
    unread() {
      return db
        .prepare(
          "SELECT count(*) n FROM posts WHERE team=? AND draft=0 AND NOT EXISTS(SELECT 1 FROM reads WHERE post=posts.id AND member=?)",
        )
        .get(team, id)?.n;
    },
    image(photo: string) {
      return db
        .prepare(
          "SELECT bytes FROM images JOIN posts ON posts.id=images.post WHERE images.id=? AND " +
            visible,
        )
        .get(photo, ...args)?.bytes as Uint8Array | undefined;
    },
    list(): Entry[] {
      return db
        .prepare(
          "SELECT * FROM posts WHERE " +
            visible +
            " ORDER BY pinned DESC,created DESC",
        )
        .all(...args)
        .map((p) => {
          const rows = db
            .prepare("SELECT face,member FROM reactions WHERE post=?")
            .all(p.id);
          return {
            ...calls.details(String(p.id)),
            id: String(p.id),
            title: String(p.title),
            body: String(p.body),
            category: String(p.category),
            created: Number(p.created),
            pinned: !!p.pinned,
            draft: !!p.draft,
            author: String(p.author),
            photos: db
              .prepare("SELECT id FROM images WHERE post=? ORDER BY ordinal")
              .all(p.id)
              .map((i) => photoPrefix + i.id),
            counts: faces.map((f) => rows.filter((r) => r.face === f).length),
            mine: String(rows.find((r) => r.member === id)?.face || ""),
            views: admin
              ? Number(
                  db
                    .prepare("SELECT count(*) n FROM reads WHERE post=?")
                    .get(p.id)?.n,
                )
              : 0,
            seen: !!db
              .prepare("SELECT 1 FROM reads WHERE post=? AND member=?")
              .get(p.id, id),
          };
        });
    },
    mutate(op: string, key: string, input: unknown) {
      db.exec("BEGIN IMMEDIATE");
      try {
        apply(op, key, input);
        db.exec("COMMIT");
      } catch (e) {
        db.exec("ROLLBACK");
        throw e;
      }
    },
  };
}

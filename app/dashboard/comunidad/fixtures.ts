import {
  choices,
  problem,
  type Match,
  type Member,
  type Attendance,
} from "./model";
import type { DatabaseSync, Actor } from "./store";
export const schema = `
CREATE TABLE IF NOT EXISTS fixtures(post TEXT PRIMARY KEY REFERENCES posts ON DELETE CASCADE,info TEXT NOT NULL,closed INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS attendance(post TEXT REFERENCES fixtures ON DELETE CASCADE,member TEXT,name TEXT,status TEXT DEFAULT '',reason TEXT DEFAULT '', PRIMARY KEY(post,member));`;
export function fixtures(db: DatabaseSync, actor: Actor) {
  const admin = actor.role === "admin";
  function get(post: string) {
    return db.prepare("SELECT * FROM fixtures WHERE post=?").get(post);
  }
  function details(post: string): { match?: Match; attendance?: Attendance } {
    const row = get(post);
    if (!row) return {};
    const players = db
      .prepare(
        "SELECT * FROM attendance WHERE post=? ORDER BY name COLLATE NOCASE",
      )
      .all(post)
      .map((r) => ({
        id: String(r.member),
        name: String(r.name),
        status: String(r.status),
        reason: admin || actor.role === "coach" ? String(r.reason) : undefined,
      }));
    return {
      match: {
        ...JSON.parse(String(row.info)),
        ...(!admin ? { demoRoster: undefined } : {}),
        ids: players.map((p) => p.id),
      },
      attendance: { closed: !!row.closed, players },
    };
  }
  function save(post: string, m: Match) {
    // Only a locally seeded fixture can supply its own roster. Never trust client IDs.
    const existing = get(post);
    const demoRoster: Member[] | undefined = existing
      ? JSON.parse(String(existing.info)).demoRoster
      : undefined;
    const roster = demoRoster ?? actor.roster ?? [];
    if (
      !admin ||
      problem(m) ||
      !m.ids.every((id) => roster.some((p) => p.id === id))
    )
      throw Error("invalid");
    const { rival, day, meet, start, pitch } = m;
    db.prepare(
      "INSERT INTO fixtures(post,info) VALUES(?,?) ON CONFLICT(post) DO UPDATE SET info=excluded.info",
    ).run(post, JSON.stringify({ rival, day, meet, start, pitch, demoRoster }));
    for (const row of db
      .prepare("SELECT member FROM attendance WHERE post=?")
      .all(post)) {
      if (!m.ids.includes(String(row.member)))
        db.prepare("DELETE FROM attendance WHERE post=? AND member=?").run(
          post,
          row.member,
        );
    }
    for (const p of roster.filter((p: Member) => m.ids.includes(p.id))) {
      db.prepare(
        "INSERT INTO attendance(post,member,name) VALUES(?,?,?) ON CONFLICT(post,member) DO UPDATE SET name=excluded.name",
      ).run(post, p.id, p.name);
    }
  }
  function respond(post: string, input: unknown) {
    const row = get(post),
      r = input as { id: string; status: string; reason?: string };
    if (
      !row ||
      row.closed ||
      !r ||
      typeof r.id !== "string" ||
      (!admin &&
        (actor.id !== r.id || !["coach", "player"].includes(actor.role)))
    )
      throw Error("forbidden");
    if (
      !choices.includes(r.status) ||
      typeof (r.reason ?? "") !== "string" ||
      (r.reason || "").length > 160
    )
      throw Error("invalid");
    const reason = r.status === choices[1] ? r.reason?.trim() || "" : "";
    if (
      !db
        .prepare(
          "UPDATE attendance SET status=?,reason=? WHERE post=? AND member=?",
        )
        .run(r.status, reason, post, r.id).changes
    )
      throw Error("forbidden");
  }
  function close(post: string, closed: unknown) {
    if (!admin || typeof closed !== "boolean" || !get(post))
      throw Error("forbidden");
    db.prepare("UPDATE fixtures SET closed=? WHERE post=?").run(
      Number(closed),
      post,
    );
  }
  return { get, save, details, respond, close };
}

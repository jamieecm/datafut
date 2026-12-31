import type { createClient } from "@/src/lib/supabase/server";
import { randomUUID } from "node:crypto";
import { problem, validateEntry, type Entry } from "./model";
import { share, restoreArchive } from "./fixtures";

type Client = Awaited<ReturnType<typeof createClient>>;
const photoPrefix = "/dashboard/comunidad/mural?foto=";
const validFile = /^[0-9a-f-]{36}\.jpg$/;
export function wall(client: Client, team: string, role: string) {
  const storage = client.storage.from("vestuario");
  function path(file: string) {
    if (!validFile.test(file)) throw Error("invalid");
    return team + "/" + file;
  }
  async function remove(paths: string[]) {
    if (!paths.length) return;
    try {
      const { error } = await storage.remove(paths);
      if (error)
        console.warn("No se pudieron limpiar fotos de Vestuario", error.name);
    } catch {
      console.warn("Limpieza de fotos pendiente");
    }
  }
  async function prepare(input: unknown, uploaded: string[]) {
    if (role !== "admin") throw Error("forbidden");
    const post = validateEntry(input);
    if (post.match && problem(post.match)) throw Error("invalid");
    const photos: string[] = [];
    for (const url of post.photos) {
      if (url.startsWith(photoPrefix)) {
        photos.push(path(url.slice(photoPrefix.length)));
        continue;
      }
      const marker = "data:image/jpeg;base64,";
      if (!url.startsWith(marker)) throw Error("invalid");
      const bytes = Buffer.from(url.slice(marker.length), "base64");
      if (
        bytes.length > 4000000 ||
        bytes[0] !== 255 ||
        bytes[1] !== 216 ||
        bytes[2] !== 255
      )
        throw Error("invalid");
      const file = path(randomUUID() + ".jpg");
      const { error } = await storage.upload(file, bytes, {
        contentType: "image/jpeg",
        upsert: false,
      });
      if (error) throw Error("upload");
      photos.push(file);
      uploaded.push(file);
    }
    const { title, body, category, draft, pinned, match } = post;
    return { title, body, category, draft, pinned, match, photos };
  }
  return {
    async image(file: string) {
      const { data, error } = await storage.download(path(file));
      if (error || !data) throw Error("missing");
      return data;
    },
    async run(op: string, key: string, input: unknown) {
      const uploaded: string[] = [];
      try {
        const payload = op === "save" ? await prepare(input, uploaded) : input;
        const { data, error } = await client.rpc("team_wall", {
          op,
          k: key || null,
          payload: payload ?? null,
        });
        if (error) {
          if (["forbidden", "missing", "invalid"].includes(error.message))
            throw Error(error.message);
          if (/^(22|23)/.test(error.code)) throw Error("invalid");
          console.error("Vestuario RPC", error.code);
          throw Error("database");
        }
        uploaded.length = 0;
        if (op === "unread") return data as number;
        const { entries, removed } = data as {
          entries: Entry[];
          removed: string[];
        };
        await remove(removed);
        entries.forEach(restoreArchive);
        if (role === "admin" && entries.some(p=>p.draft && p.author==="DataFut · Automático")) {
          const art = await client.rpc("wall_award_art");
          if (art.error && op==="list") throw Error("database");
          for (const post of entries) {
            if (post.draft && art.data?.[post.id]) post.award = art.data[post.id];
          }
        }
        const visible = entries.map((post) => ({
          ...post,
          photos: post.photos.map(
            (file) => photoPrefix + file.slice(team.length + 1),
          ),
        }));
        if (op !== "share") return visible;
        if (role !== "admin") throw Error("forbidden");
        const post = visible[0];
        if (!post || post.draft || post.id !== key) throw Error("missing");
        if (post.match) return share(post);
        return {
          text: [post.title, post.body].filter(Boolean).join("\n\n"),
          photos: post.photos,
        };
      } catch (e) {
        await remove(uploaded);
        throw e;
      }
    },
  };
}

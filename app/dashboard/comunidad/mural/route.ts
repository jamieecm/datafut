import { roster } from "../roster";
import { createClient } from "@/src/lib/supabase/server";
import { openWall, wall } from "../store";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const reject = (status: number) => new Response(null, { status, headers });
async function handle(request: Request) {
  const url = new URL(request.url);
  if (process.env.NODE_ENV !== "development") return reject(404);
  const write = request.method === "POST";
  if (
    write &&
    (request.headers.get("x-datafut") !== "vestuario" ||
      request.headers.get("origin") !==
        url.protocol + "//" + request.headers.get("host"))
  )
    return reject(403);
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return reject(401);
  const { data: p } = await supabase
    .from("profiles")
    .select("nickname,role,team_id,onboarding_completed")
    .eq("id", user.id)
    .single();
  if (!p?.team_id || !p.onboarding_completed) return reject(403);
  if (write && Number(request.headers.get("content-length")) > 55000000)
    return reject(413);
  const body = write ? await request.json().catch(() => null) : null;
  if (write && (typeof body?.op !== "string" || typeof body?.key !== "string"))
    return reject(400);
  const db = openWall();
  try {
    const store = wall(db, {
      roster:
        p.role === "admin" && body?.op === "save" && body?.input?.match
          ? await roster(supabase, p.team_id)
          : [],
      id: user.id,
      name: p.nickname,
      team: p.team_id,
      role: p.role,
    });
    if (write && body.op === "share")
      return Response.json(store.share(body.key), { headers });
    if (write) store.mutate(body.op, body.key, body.input);
    const photo = url.searchParams.get("foto");
    if (photo) {
      const bytes = store.image(photo);
      return bytes
        ? new Response(new Uint8Array(bytes), {
            headers: { ...headers, "Content-Type": "image/jpeg" },
          })
        : reject(404);
    }
    return Response.json(
      url.searchParams.has("unread") ? store.unread() : store.list(),
      { headers },
    );
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    return reject(
      code === "forbidden"
        ? 403
        : code === "missing"
          ? 404
          : code === "invalid"
            ? 400
            : 500,
    );
  } finally {
    db.close();
  }
}
export async function GET(request: Request) {
  return handle(request);
}
export async function POST(request: Request) {
  return handle(request);
}

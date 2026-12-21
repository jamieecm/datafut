import { createClient } from "@/src/lib/supabase/server";
import { wall } from "../store";

const headers = {
  "Cache-Control": "private, no-store",
  "X-Content-Type-Options": "nosniff",
};
const reject = (status: number) => new Response(null, { status, headers });
async function handle(request: Request) {
  const url = new URL(request.url);

  const write = request.method === "POST";
  if (
    write &&
    (request.headers.get("x-datafut") !== "vestuario" ||
      request.headers.get("origin") !==
        (request.headers.get("x-forwarded-proto")?.split(",")[0] ||
          url.protocol.slice(0, -1)) +
          "://" +
          request.headers.get("host"))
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

  try {
    const store = wall(supabase, p.team_id, p.role);
    const photo = url.searchParams.get("foto");
    if (!write && photo)
      return new Response(await store.image(photo), {
        headers: { ...headers, "Content-Type": "image/jpeg" },
      });
    const op = write
      ? body.op
      : url.searchParams.has("unread")
        ? "unread"
        : "list";
    const result = await store.run(op, body?.key || "", body?.input);
    return Response.json(result, { headers });
  } catch (e) {
    const code = e instanceof Error ? e.message : "";
    return reject(
      code === "forbidden"
        ? 403
        : code === "missing"
          ? 404
          : code === "invalid"
            ? 400
            : code === "upload"
              ? 502
              : 500,
    );
  }
}
export async function GET(request: Request) {
  return handle(request);
}
export async function POST(request: Request) {
  return handle(request);
}

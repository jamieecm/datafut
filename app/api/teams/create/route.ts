import { createClient } from "@/src/lib/supabase/server";
import { createTeamDnsRecord } from "@/src/lib/team/cloudflare-dns";

const slugPattern = /^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/;
const reserved = new Set(["www", "app", "api", "admin", "mail", "support", "help", "status", "auth", "datafut"]);

export async function POST(request: Request) {
  let body: { name?: unknown; slug?: unknown; logoUrl?: unknown; colors?: unknown };
  try { body = await request.json(); } catch { return Response.json({ error: "Solicitud no válida." }, { status: 400 }); }
  if (typeof body.name !== "string" || body.name.trim().length < 2 || body.name.trim().length > 80 ||
      typeof body.slug !== "string" || !slugPattern.test(body.slug) || reserved.has(body.slug)) {
    return Response.json({ error: "El nombre o subdominio no es válido." }, { status: 400 });
  }
  const supabase = await createClient();
  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user) return Response.json({ error: "Tu sesión expiró. Inicia sesión otra vez." }, { status: 401 });
  const { data: team, error } = await supabase.rpc("create_team_for_current_user", {
    p_name: body.name.trim(), p_slug: body.slug,
    p_logo_url: typeof body.logoUrl === "string" ? body.logoUrl : "",
    p_colors: body.colors ?? ["#00CFE8", "#090D09"],
  });
  if (error) return Response.json({ error: error.message, code: error.code }, { status: 400 });
  try {
    await createTeamDnsRecord(body.slug);
  } catch (cause) {
    // Compensate the database insert so a failed DNS provision doesn't strand this account.
    await supabase.rpc("remove_team_after_dns_failure", { p_team_id: team.id });
    return Response.json({ error: cause instanceof Error ? cause.message : "No se pudo registrar el DNS." }, { status: 502 });
  }
  return Response.json({ team }, { status: 201 });
}

import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";

export async function loadAcademy() {
  const account = await getAuthenticatedPlayer();
  const { supabase, user } = account;
  const [team, membership] = await Promise.all([
    supabase.from("teams").select("id,slug,match_venue,match_opponent").eq("slug", "academia").maybeSingle(),
    supabase.from("profiles").select("team_id,role").eq("id", user.id).single(),
  ]);
  const id = team.data?.id;
  const current = membership.data?.team_id;
  const problem = team.error || membership.error || !id || !membership.data
    ? "No pudimos consultar tu equipo. Recarga la página para volver a intentarlo."
    : current && current !== id
      ? "Ya perteneces a otro equipo. Tu asignación se mantiene."
      : !current && !["player","coach"].includes(membership.data.role)
        ? "Tu perfil necesita una asignación del administrador para conservar su rol." : "";
  // The preference only controls the welcome screen. Membership comes from profiles.
  const confirmed = !problem && current === id && user.user_metadata?.sr_team_selected === id;
  return { ...account, team: team.data, membership: membership.data, problem, confirmed };
}

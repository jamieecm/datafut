import { isPlayerPosition, validatePlayerAttributes } from "@/src/lib/player/rating";
import type { Player } from "./season";
import type { loadAcademy } from "./academy";
import LinkPanel from "./link-panel";

export async function loadLinks({
  supabase,
  user,
  profile,
}: Awaited<ReturnType<typeof loadAcademy>>) {
  const admin = profile.role === "admin";
  const team = profile.team_id;
  const [squad, requests] = await Promise.all([
    supabase
      .from("team_players")
      .select("id,full_name,profile_id,is_active")
      .eq("team_id", team)
      .order("full_name"),
    supabase
      .from("player_link_requests")
      .select(
        "id,profile_id,player_id,status,profiles!player_link_requests_profile_id_fkey(nickname)",
      )
      .eq("team_id", team)
      .or("status.eq.pending,profile_id.eq." + user.id)
      .order("created_at", { ascending: false }),
  ]);
  const players = squad.data || [];
  const own = players.find((p) => p.profile_id === user.id)?.full_name;
  const names = players
    .filter((p) => p.is_active || p.profile_id === user.id)
    .map((p) => String(p.full_name));
  const cardEntries: [string, Player | null][] = [];
  const linked = players.filter((p) => p.profile_id && (p.is_active || p.profile_id === user.id));
  const ids = linked.map((p) => String(p.profile_id));
  if (ids.length) {
    const [profiles, stats] = await Promise.all([
      supabase.from("profiles").select("id,nickname,position,avatar_url").in("id", ids),
      supabase.from("player_stats").select("player_id,pace,shooting,passing,dribbling,defending,physical").in("player_id", ids),
    ]);
    const profilesById = new Map((profiles.data || []).map((p) => [String(p.id), p]));
    const statsById = new Map((stats.data || []).map((p) => [String(p.player_id), p]));
    for (const member of linked) {
      const id = String(member.profile_id);
      const playerProfile = profilesById.get(id);
      const attributes = statsById.get(id);
      const card: Player | null = playerProfile && attributes &&
        typeof playerProfile.position === "string" && isPlayerPosition(playerProfile.position) &&
        validatePlayerAttributes(attributes).valid
        ? { name: playerProfile.nickname?.trim() || String(member.full_name), position: playerProfile.position,
            avatar: playerProfile.avatar_url || "", attributes: {
              pace: attributes.pace, shooting: attributes.shooting, passing: attributes.passing,
              dribbling: attributes.dribbling, defending: attributes.defending, physical: attributes.physical,
            } }
        : null;
      cardEntries.push([String(member.full_name), card]);
    }
  }
  const cards = Object.fromEntries(cardEntries);
  if (squad.error || requests.error)
    return {
      own,
      names,
      cards,
      panel: (
        <p role="alert">
          No se pudieron cargar las vinculaciones. Recarga Mi Equipo.
        </p>
      ),
    };
  const items = requests.data.map((r) => {
    const profile = Array.isArray(r.profiles) ? r.profiles[0] : r.profiles;
    return {
      id: String(r.id),
      mine: r.profile_id === user.id,
      reference: String(r.profile_id).slice(0, 8),
      person: String(profile?.nickname || "Jugador"),
      player: String(
        players.find((p) => p.id === r.player_id)?.full_name ||
          "Ficha no disponible",
      ),
      status: r.status,
    };
  });
  const latest = items.find((r) => r.mine);
  const available = players
    .filter((p) => p.is_active && !p.profile_id)
    .map((p) => ({ id: String(p.id), full_name: String(p.full_name) }));
  const panel =
    admin || profile.role === "player" ? (
      <LinkPanel
        name={own}
        admin={admin}
        available={available}
        pending={latest?.status === "pending" ? latest : undefined}
        rejected={latest?.status === "rejected" ? latest.player : undefined}
        queue={
          admin ? items.filter((r) => !r.mine && r.status === "pending") : []
        }
      />
    ) : null;
  return { own, names, cards, panel };
}

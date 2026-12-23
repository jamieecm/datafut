import { isPlayerPosition, validatePlayerAttributes } from "@/src/lib/player/rating";
import type { Player } from "./season";
import type { SupabaseClient } from "@supabase/supabase-js";

export async function loadPlayerCards(supabase: SupabaseClient, players: {profile_id:string|null;full_name:string}[]) {
  const cardEntries: [string, Player | null][] = [];
  const linked = players.filter((p) => p.profile_id);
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
  return Object.fromEntries(cardEntries);
}

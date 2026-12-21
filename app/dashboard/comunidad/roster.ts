import type { createClient } from "@/src/lib/supabase/server";
import type { Member } from "./model";
export async function roster(
  client: Awaited<ReturnType<typeof createClient>>,
  team: string,
): Promise<Member[]> {
  const { data, error } = await client
    .from("profiles")
    .select("id,nickname,role")
    .eq("team_id", team)
    .eq("onboarding_completed", true)
    .in("role", ["player", "admin", "coach"])
    .order("nickname");
  if (error) return [];
  return data.map((p) => ({
    id: p.id,
    name: p.nickname || "Jugador",
    coach: p.role === "coach",
  }));
}

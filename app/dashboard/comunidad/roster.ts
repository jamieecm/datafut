import type { createClient } from "@/src/lib/supabase/server";
import type { Member } from "./model";
export async function roster(
  client: Awaited<ReturnType<typeof createClient>>,
  team: string,
): Promise<Member[]> {
  const { data, error } = await client
    .from("team_players")
    .select("id,full_name")
    .eq("team_id", team)
    .eq("is_active", true)
    .order("full_name");
  if (error) return [];
  return data.map((p) => ({
    id: p.id,
    name: p.full_name,
  }));
}

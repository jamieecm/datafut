import { redirect } from "next/navigation";
import { connection } from "next/server";

import { createClient } from "@/src/lib/supabase/server";

export async function getAuthenticatedPlayer() {
  await connection();

  const supabase = await createClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("nickname, position, avatar_url, onboarding_completed, role, team_id")
    .eq("id", user.id)
    .maybeSingle();

  if (profileError || !profile?.onboarding_completed) redirect("/onboarding");

  return { supabase, user, profile };
}

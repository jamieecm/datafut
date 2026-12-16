
import { createClient } from "@/src/lib/supabase/server";

export async function getUserDestination() {
  const supabase = await createClient();

  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    return "/";
  }

  const { data: profile, error: profileError } =
    await supabase
      .from("profiles")
      .select("onboarding_completed, role, team_id")
      .eq("id", user.id)
      .maybeSingle();

  if (profileError || !profile) {
    return "/onboarding";
  }

  if (profile.role === "owner") return "/gestion-equipo";
  if (!profile.team_id || !profile.onboarding_completed) return "/onboarding";
  return profile.role === "coach" ? "/dashboard/tecnico" : "/dashboard";
}

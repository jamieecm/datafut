import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/src/lib/supabase/server";

export async function getAuthenticatedProfile() {
  await connection();
  const supabase = await createClient();
  const { data, error: claimsError } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (claimsError || !userId) redirect("/");

  const { data: profile, error: profileError } = await supabase
    .from("profiles")
    .select("nickname, position, avatar_url, onboarding_completed, team_id, role")
    .eq("id", userId)
    .maybeSingle();

  if (profileError) throw profileError;
  if (!profile) redirect("/onboarding");
  if (!profile.onboarding_completed && profile.role !== "owner") redirect("/onboarding");
  if (!profile.team_id) redirect("/onboarding");

  return { supabase, userId, profile };
}

export async function getAuthenticatedPlayer() {
  const auth = await getAuthenticatedProfile();
  if (auth.profile.role === "owner") redirect("/gestion-equipo");
  if (auth.profile.role === "coach") redirect("/dashboard/tecnico");
  if (auth.profile.role !== "player") redirect("/");
  return { ...auth, user: { id: auth.userId } };
}

export async function getAuthenticatedCoach() {
  const auth = await getAuthenticatedProfile();
  if (auth.profile.role === "owner") redirect("/gestion-equipo");
  if (auth.profile.role !== "coach") redirect("/dashboard");
  return auth;
}

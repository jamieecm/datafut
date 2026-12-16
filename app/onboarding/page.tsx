import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { createClient } from "@/src/lib/supabase/server";
import { redirect } from "next/navigation";
import OnboardingWizard from "@/src/components/player/onboarding-wizard";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import CoachOnboardingForm from "@/src/components/team/coach-onboarding-form";

export const instant = false;

function isMissingColumnError(error: unknown, column: string) {
  if (typeof error !== "object" || error === null) return false;

  const details = ["message", "details", "hint"]
    .map((key) => {
      const value = (error as Record<string, unknown>)[key];
      return typeof value === "string" ? value : "";
    })
    .join(" ")
    .toLowerCase();

  return details.includes(column.toLowerCase()) &&
    (details.includes("column") || details.includes("schema cache") ||
      (error as Record<string, unknown>).code === "42703");
}

export default function OnboardingPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <OnboardingContent />
    </Suspense>
  );
}

async function OnboardingContent() {
  await connection();

  const supabase = await createClient();

  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    redirect("/");
  }

  const teamSlug = (await headers()).get("x-datafut-team") || "";
  let teamId: string | null = null;
  if (teamSlug) {
    const role = user.user_metadata?.datafut_role === "coach" ? "coach" : "player";
    const { data, error } = await supabase.rpc("join_team_for_current_user", { p_slug: teamSlug, p_role: role });
    if (error) throw new Error(error.message.includes("join_team_for_current_user")
      ? "Falta aplicar supabase/migrations/20261216_multi_team_foundation.sql en Supabase."
      : error.message);
    teamId = data;
  }

  // Obtener datos iniciales si ya existen en el perfil
  let profileResult = await supabase
    .from("profiles")
    .select("nickname, position, secondary_positions, avatar_url, onboarding_completed, team_id, role")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResult.error && isMissingColumnError(profileResult.error, "secondary_positions")) {
    profileResult = await supabase
      .from("profiles")
      .select("nickname, position, avatar_url, onboarding_completed, team_id, role")
      .eq("id", user.id)
      .maybeSingle();
  }

  if (profileResult.error) throw profileResult.error;
  const profile = profileResult.data;

  if (profile?.onboarding_completed) {
    redirect(profile.role === "owner" ? "/gestion-equipo" : profile.role === "coach" ? "/dashboard/tecnico" : "/dashboard");
  }

  if (profile?.role === "owner") redirect("/gestion-equipo");
  teamId = teamId || profile?.team_id || null;
  if (!teamId) redirect("/crear-equipo");
  if (profile?.role === "coach") {
    return <CoachOnboardingForm initialNickname={profile?.nickname || ""} />;
  }

  const { data: team } = await supabase.from("teams").select("name, logo_url, colors").eq("id", teamId).maybeSingle();
  const teamColors = Array.isArray(team?.colors) ? team.colors.filter((color): color is string => typeof color === "string") : [];

  return (
    <OnboardingWizard
      initialNickname={profile?.nickname || ""}
      initialPosition={profile?.position || ""}
      initialSecondaryPositions={profile?.secondary_positions || []}
      initialAvatar={profile?.avatar_url || ""}
      teamName={team?.name || "Datafut"}
      teamLogo={team?.logo_url || ""}
      teamPrimaryColor={teamColors[0]}
    />
  );
}

import { Suspense } from "react";
import { connection } from "next/server";
import { createClient } from "@/src/lib/supabase/server";
import { redirect } from "next/navigation";
import OnboardingWizard from "@/src/components/player/onboarding-wizard";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";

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

  // Obtener datos iniciales si ya existen en el perfil
  let profileResult = await supabase
    .from("profiles")
    .select("nickname, position, secondary_positions, avatar_url, onboarding_completed")
    .eq("id", user.id)
    .maybeSingle();

  if (profileResult.error && isMissingColumnError(profileResult.error, "secondary_positions")) {
    profileResult = await supabase
      .from("profiles")
      .select("nickname, position, avatar_url, onboarding_completed")
      .eq("id", user.id)
      .maybeSingle();
  }

  if (profileResult.error) throw profileResult.error;
  const profile = profileResult.data;

  if (profile?.onboarding_completed) {
    redirect("/dashboard");
  }

  return (
    <OnboardingWizard
      initialNickname={profile?.nickname || ""}
      initialPosition={profile?.position || ""}
      initialSecondaryPositions={profile?.secondary_positions || []}
      initialAvatar={profile?.avatar_url || ""}
    />
  );
}

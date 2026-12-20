import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Activity, Target } from "lucide-react";

import ChallengeBoard from "@/src/components/dashboard/challenge-board";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { calculatePlayerRating, isPlayerPosition, type PlayerAttributes } from "@/src/lib/player/rating";

export default function ChallengesPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <ChallengesContent />
    </Suspense>
  );
}

async function ChallengesContent() {
  const { supabase, user, profile } = await getAuthenticatedPlayer();
  const [{ data: stats, error: statsError }, weekStart] = await Promise.all([
    supabase
      .from("player_stats")
      .select("pace, shooting, passing, dribbling, defending, physical")
      .eq("player_id", user.id)
      .maybeSingle(),
    Promise.resolve(getWeekStartUtc()),
  ]);

  if (statsError || !stats) throw new Error("No fue posible cargar tus estadísticas para los desafíos.");
  if (typeof profile.position !== "string" || !isPlayerPosition(profile.position)) redirect("/onboarding");

  const attributes: PlayerAttributes = {
    pace: stats.pace,
    shooting: stats.shooting,
    passing: stats.passing,
    dribbling: stats.dribbling,
    defending: stats.defending,
    physical: stats.physical,
  };
  const rating = calculatePlayerRating(profile.position, attributes);
  const { data: completionRows, error: completionError } = await supabase
    .from("player_challenge_completions")
    .select("challenge_id")
    .eq("player_id", user.id)
    .eq("week_start", weekStart);

  return (
    <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={profile.nickname?.trim() || "Jugador"} />
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#b4f17c]"><Activity size={14} /> Mejora semana a semana</span>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Desafíos del jugador</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">Completa ejercicios concretos, fortalece tus atributos y haz crecer tu Player Card.</p>
        </header>

        <div className="mb-5 flex items-start gap-3 rounded-2xl border border-[#36D414]/15 bg-[#36D414]/[0.04] p-4">
          <Target size={18} className="mt-0.5 shrink-0 text-[#78eb68]" />
          <p className="text-xs leading-5 text-gray-400">Cada ejercicio completado mejora en <strong className="text-white">2 puntos</strong> el atributo relacionado. El OVR y la categoría de la tarjeta se recalculan con tus atributos y tu posición principal.</p>
        </div>

        <fieldset disabled={profile.role === "coach"} className="min-w-0"><ChallengeBoard
          weekStart={weekStart}
          completedChallenges={(completionRows ?? []).map((row) => row.challenge_id)}
          challengeStorageReady={!completionError}
          initialOverall={rating.overall}
          initialAttributes={rating.attributes}
        /></fieldset>
      </div>
    </main>
  );
}

function getWeekStartUtc() {
  const currentDate = new Date();
  const dayOffset = (currentDate.getUTCDay() + 6) % 7;
  currentDate.setUTCDate(currentDate.getUTCDate() - dayOffset);
  currentDate.setUTCHours(0, 0, 0, 0);
  return currentDate.toISOString().slice(0, 10);
}

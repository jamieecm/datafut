import { Suspense } from "react";
import { MessageCircle, Share2, Users } from "lucide-react";

import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import PlayerAwardVoting, {
  type AwardCandidate,
  type AwardPoll,
} from "@/src/components/dashboard/player-award-voting";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";

export default function CommunityPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <CommunityContent />
    </Suspense>
  );
}

async function CommunityContent() {
  const { profile, supabase } = await getAuthenticatedPlayer();
  const nickname = profile.nickname?.trim() || "Jugador";
  const [expertResult, matchResult] = await Promise.all([
    supabase.rpc("get_player_award_candidates", { p_award_type: "expert_player" }),
    supabase.rpc("get_player_award_candidates", { p_award_type: "match_player" }),
  ]);
  const polls: AwardPoll[] = [
    {
      type: "expert_player",
      title: "Jugador experto",
      description: "Reconoce a quien destaca por su técnica, criterio y compromiso.",
      candidates: (expertResult.data ?? []) as AwardCandidate[],
    },
    {
      type: "match_player",
      title: "Jugador del partido",
      description: "Vota por quien tuvo el mejor rendimiento futbolístico de la semana.",
      candidates: (matchResult.data ?? []) as AwardCandidate[],
    },
  ];
  const votingReady = !expertResult.error && !matchResult.error;

  return (
    <main className="min-h-screen bg-[#090D09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={nickname} />
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300"><Users size={14} /> Comunidad futbolera</span>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">El vestuario</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">Un espacio para compartir partidos, entrenamientos y logros con otros jugadores.</p>
        </header>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <article className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-[#111711] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><MessageCircle size={18} /></span>
            <div><h2 className="text-sm font-bold">Publicaciones de jugadores</h2><p className="mt-1 text-xs leading-5 text-gray-500">Comparte tus momentos destacados y conversa con el equipo.</p></div>
          </article>
          <article className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-[#111711] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#00CFE8]/10 text-[#55E8F4]"><Share2 size={18} /></span>
            <div><h2 className="text-sm font-bold">Logros compartidos</h2><p className="mt-1 text-xs leading-5 text-gray-500">Celebra partidos, avances y reconocimientos de la academia.</p></div>
          </article>
        </div>

        <PlayerAwardVoting polls={polls} storageReady={votingReady} />
        <div className="mt-4 rounded-2xl border border-white/[.06] bg-[#111711] p-4 text-xs leading-5 text-gray-500">
          Las publicaciones y reacciones del vestuario aún no se guardan; la votación semanal sí se registra en Supabase.
        </div>
      </div>
    </main>
  );
}

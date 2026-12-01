import { Suspense } from "react";
import { Award, ChartNoAxesColumn, Goal, Trophy } from "lucide-react";

import FeatureEmptyState from "@/src/components/dashboard/feature-empty-state";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";

const rankingTypes = [
  { label: "Mejor valoración", detail: "OVR de jugadores", icon: Award },
  { label: "Goleadores", detail: "Goles por temporada", icon: Goal },
  { label: "Entrenamientos", detail: "Sesiones y actividad", icon: ChartNoAxesColumn },
];

export default function RankingPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <RankingContent />
    </Suspense>
  );
}

async function RankingContent() {
  const { profile } = await getAuthenticatedPlayer();
  const nickname = profile.nickname?.trim() || "Jugador";

  return (
    <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={nickname} />
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-amber-300"><Trophy size={14} /> Temporada de academia</span>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Rankings</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">Consulta las clasificaciones de rendimiento y los reconocimientos de la comunidad.</p>
        </header>

        <section className="mb-5 grid gap-3 sm:grid-cols-3">
          {rankingTypes.map(({ label, detail, icon: Icon }) => (
            <article key={label} className="flex items-center gap-3 rounded-2xl border border-white/[0.08] bg-[#101610] p-4">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-amber-300/10 text-amber-200"><Icon size={18} /></span>
              <span><span className="block text-sm font-bold">{label}</span><span className="mt-1 block text-xs text-gray-500">{detail}</span></span>
            </article>
          ))}
        </section>

        <FeatureEmptyState
          icon={Trophy}
          eyebrow="Clasificación de jugadores"
          title="El ranking de la academia está por comenzar"
          description="Esta sección ya está creada, pero el proyecto todavía no cuenta con una clasificación compartida ni estadísticas de temporada para ordenar a los jugadores."
          footer="El ranking se llenará con datos reales cuando se conecten los registros de actividad y rendimiento."
        />
      </div>
    </main>
  );
}

import { Suspense } from "react";
import { MessageCircle, Share2, Users } from "lucide-react";

import FeatureEmptyState from "@/src/components/dashboard/feature-empty-state";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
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
  const { profile } = await getAuthenticatedPlayer();
  const nickname = profile.nickname?.trim() || "Jugador";

  return (
    <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={nickname} />
      <div className="mx-auto max-w-7xl">
        <header className="mb-6">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-sky-300"><Users size={14} /> Comunidad futbolera</span>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">El vestuario</h1>
          <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">Un espacio para compartir partidos, entrenamientos y logros con otros jugadores.</p>
        </header>

        <div className="mb-5 grid gap-3 sm:grid-cols-2">
          <article className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-[#101610] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-sky-400/10 text-sky-300"><MessageCircle size={18} /></span>
            <div><h2 className="text-sm font-bold">Publicaciones de jugadores</h2><p className="mt-1 text-xs leading-5 text-gray-500">Comparte tus momentos destacados y conversa con el equipo.</p></div>
          </article>
          <article className="flex items-start gap-3 rounded-2xl border border-white/[0.08] bg-[#101610] p-4">
            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#36D414]/10 text-[#78eb68]"><Share2 size={18} /></span>
            <div><h2 className="text-sm font-bold">Logros compartidos</h2><p className="mt-1 text-xs leading-5 text-gray-500">Celebra partidos, avances y reconocimientos de la academia.</p></div>
          </article>
        </div>

        <FeatureEmptyState
          icon={Users}
          eyebrow="Vestuario social"
          title="La conversación empieza pronto"
          description="La interfaz de comunidad ya está preparada. Las publicaciones y reacciones todavía no se guardan porque el proyecto aún no tiene un feed conectado a Supabase."
          footer="Cuando se conecte el feed, aquí verás publicaciones reales de los jugadores de tu academia."
        />
      </div>
    </main>
  );
}

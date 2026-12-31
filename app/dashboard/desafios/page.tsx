import { Suspense } from "react";
import ChallengeBoard from "@/src/components/dashboard/challenge-board";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import PageHeading from "@/src/components/dashboard/page-heading";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";

export default function ChallengesPage() {
  return <Suspense fallback={<RouteLoadingSkeleton message="" />}><ChallengesContent /></Suspense>;
}

async function ChallengesContent() {
  const { supabase, user, profile } = await getAuthenticatedPlayer();
  const [catalog, history, competition] = await Promise.all([
    supabase.from("training_catalog").select("*").order("sort_order"),
    supabase.from("training_entries").select("*").eq("player_id", user.id).order("submitted_at",{ascending:false}),
    supabase.rpc("training_competition"),
  ]);
  const today = new Intl.DateTimeFormat("sv-SE",{timeZone:"America/Santiago"}).format(new Date());
  return <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
    <div className="dashboard-page-container">
      <PageHeading label="Mejora semana a semana" title="Desafíos" description="Registra tu actividad y sigue el progreso de tus atributos."/>
      {!catalog.data?.length || history.error ? <p role="alert">No se pudieron cargar las actividades. Vuelve a intentarlo.</p> :
        <ChallengeBoard competition={competition.data} catalog={catalog.data} entries={history.data} today={today} playerId={user.id}
          enabled={!!profile.team_id && ["admin","player"].includes(profile.role)}/>}
    </div>
  </main>;
}

import Achievements from "@/src/components/dashboard/achievements";
import { RefreshTraining } from "@/src/components/dashboard/training-ui";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ArrowUpRight, Award, TrendingUp } from "lucide-react";

import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import PageHeading from "@/src/components/dashboard/page-heading";

import {
  calculatePlayerRating,
  getPlayerPositionName,
  isPlayerPosition,
  type PlayerAttributes,
} from "@/src/lib/player/rating";
import { getNextPlayerTier, getTierProgress } from "@/src/lib/player/tier";

const attributesInfo: Record<keyof PlayerAttributes, { label: string; short: string }> = {
  pace: { label: "Ritmo", short: "RIT" },
  shooting: { label: "Tiro", short: "TIR" },
  passing: { label: "Pase", short: "PAS" },
  dribbling: { label: "Regate", short: "REG" },
  defending: { label: "Defensa", short: "DEF" },
  physical: { label: "Físico", short: "FIS" },
};

export default function ProgressPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <ProgressContent />
    </Suspense>
  );
}

async function ProgressContent() {
  const { supabase, user, profile } = await getAuthenticatedPlayer();
  const { data: stats, error } = await supabase
    .from("player_stats")
    .select("pace, shooting, passing, dribbling, defending, physical")
    .eq("player_id", user.id)
    .maybeSingle();

  if (error || !stats) throw new Error("No fue posible cargar tu progreso.");
  if (typeof profile.position !== "string" || !isPlayerPosition(profile.position)) {
    redirect("/onboarding");
  }

  const [achievements,xp,recent] = await Promise.all([
    supabase.rpc("my_achievements"),
    supabase.from("training_xp").select("progress").eq("player_id",user.id).maybeSingle(),
    supabase.from("training_entries").select("title,total,gains").eq("player_id",user.id)
      .eq("status","approved").order("reviewed_at",{ascending:false}).limit(1).maybeSingle(),
  ]);
  const latest=recent.data;
  const position = profile.position;
  const attributes: PlayerAttributes = {
    pace: stats.pace,
    shooting: stats.shooting,
    passing: stats.passing,
    dribbling: stats.dribbling,
    defending: stats.defending,
    physical: stats.physical,
  };
  const rating = calculatePlayerRating(position, attributes);
  const ranked = (Object.keys(attributesInfo) as (keyof PlayerAttributes)[])
    .map((key) => ({ key, ...attributesInfo[key], value: attributes[key] }))
    .sort((a, b) => b.value - a.value);
  const nextTier = getNextPlayerTier(rating.overall);
  const tierProgress = getTierProgress(rating.overall);

  return (
    <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <div className="dashboard-page-container">
        <PageHeading label="Desarrollo del jugador" title="Mis estadísticas" description={`${getPlayerPositionName(position)} · evolución de tus seis atributos.`} />

        <RefreshTraining/>
        <Achievements data={achievements.data} name={profile.nickname||"Jugador"} position={position} overall={rating.overall}>
        <section className="grid gap-3 sm:grid-cols-3">
          <article className="rounded-2xl border border-[#36D414]/20 bg-gradient-to-br from-[#173017] to-[#101610] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-gray-400">Valoración actual</p>
            <p className="mt-2 text-5xl font-black leading-none text-[#8af276]">{rating.overall}<span className="ml-2 text-xs tracking-widest text-gray-400">OVR</span></p>
            <p className="mt-3 text-xs text-gray-400">Calculada para tu posición principal</p>
          </article>
          <article className="rounded-2xl border border-white/[0.08] bg-[#101610] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-gray-400">Mejor atributo</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-sky-400/10 text-xs font-black text-sky-300">{ranked[0].short}</span>
              <div><p className="font-bold">{ranked[0].label}</p><p className="text-xs text-gray-400">{ranked[0].value} / 99</p></div>
            </div>
          </article>
          <article className="rounded-2xl border border-white/[0.08] bg-[#101610] p-5">
            <p className="text-[10px] font-bold uppercase tracking-[0.17em] text-gray-400">Siguiente categoría</p>
            <div className="mt-3 flex items-center gap-3">
              <span className="grid h-10 w-10 place-items-center rounded-xl bg-amber-300/10 text-amber-200"><Award size={18} /></span>
              <div><p className="font-bold">{nextTier?.label ?? "Leyenda alcanzada"}</p><p className="text-xs text-gray-400">{nextTier ? `Meta ${nextTier.threshold} OVR` : "Rango máximo actual"}</p></div>
            </div>
          </article>
        </section>


        <section className="mt-5 rounded-2xl border border-white/10 bg-[#101610] p-4 sm:p-6">
          {latest && <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-green-300/25 bg-green-400/10 p-4">
            <div><p className="text-xs text-green-200">Última actividad aprobada</p><strong>{latest.title}</strong></div>
            <strong className="text-xl text-[#8af276]">+{latest.total} XP</strong>
          </div>}
          <h2 className="mb-4 text-xl font-black">Progreso por atributo</h2>
          {xp.error || recent.error ? <p role="alert">No se pudo consultar el progreso de XP.</p> :
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(attributesInfo) as (keyof PlayerAttributes)[]).map((key,i)=>{
              const value=attributes[key];
              const goal=value<60?100:value<70?150:value<80?200:value<90?300:value<95?450:600;
              const current=xp.data?.progress[i] ?? 0;
              const gain=latest?.gains?.[i] ?? 0;
              return <article key={key} className={"rounded-xl border p-3 "+(gain?"border-amber-300/70 bg-amber-300/5":"border-white/10")}>
                <div className="mb-2 flex items-center justify-between gap-2">
                  <strong>{attributesInfo[key].label} {value}</strong>
                  <span className="text-sm tabular-nums">{value===99?"MAX":current+" / "+goal+" XP"}</span>
                </div>
                <div className="h-2.5 overflow-hidden rounded-full bg-white/15" role="progressbar"
                  aria-label={attributesInfo[key].label} aria-valuemax={goal} aria-valuenow={value===99?goal:current}>
                  <div className="h-full rounded-full bg-gradient-to-r from-[#8af276] to-lime-300" style={{width:(value===99?100:100*current/goal)+"%"}}/>
                </div>
                {gain>0 && <p className="mt-2 text-xs text-amber-200">↑ +{gain} · De {value-gain} a {value}</p>}
              </article>;
            })}
          </div>}
          <p className="mt-4 text-xs text-gray-400">Al completar la barra subes un punto y conservas los XP sobrantes. El nivel máximo es 99.</p>
        </section>

        <section className="mt-5 rounded-2xl border border-[#36D414]/15 bg-[#36D414]/[0.04] p-5">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#36D414]/10 text-[#78eb68]"><TrendingUp size={18} /></span><div><h2 className="font-bold">Progreso hacia la siguiente carta</h2><div className="mt-3 flex items-center justify-between text-xs text-gray-400"><span>OVR {rating.overall}</span><span>{nextTier ? `${nextTier.threshold} OVR · ${nextTier.label}` : "Leyenda alcanzada"}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#36D414] to-[#b2ff72]" style={{ width: `${tierProgress}%` }} /></div><p className="mt-2 flex items-center gap-1 text-[11px] text-gray-400"><ArrowUpRight size={13} /> Tu OVR depende de tus atributos y posición principal.</p></div></div>
        </section>
        </Achievements>
      </div>
    </main>
  );
}

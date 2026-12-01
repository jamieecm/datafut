import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Activity, ArrowUpRight, Award, Target, TrendingUp } from "lucide-react";

import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";

import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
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
      <DashboardSubpageHeader nickname={profile.nickname?.trim() || "Jugador"} />
      <div className="mx-auto max-w-5xl">
        <header className="mb-7">
          <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#73e563]">
            <Activity size={14} /> Desarrollo del jugador
          </span>
          <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">Mis estadísticas</h1>
          <p className="mt-2 text-sm text-gray-400">
            {getPlayerPositionName(position)} · evolución de tus seis atributos.
          </p>
        </header>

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
              <div><p className="font-bold">{nextTier?.label ?? "Oro alcanzado"}</p><p className="text-xs text-gray-400">{nextTier ? `Meta ${nextTier.threshold} OVR` : "Rango máximo actual"}</p></div>
            </div>
          </article>
        </section>

        <section className="mt-5 rounded-2xl border border-white/[0.08] bg-[#101610] p-5 sm:p-7">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#73e563]"><Target size={14} /> Perfil técnico</p><h2 className="mt-2 text-xl font-black">Atributos del jugador</h2></div>
            <p className="text-[11px] text-gray-400">Escala de valoración · 1 a 99</p>
          </div>
          <div className="mt-7 grid gap-x-10 gap-y-6 sm:grid-cols-2">
            {ranked.map((attribute) => (
              <div key={attribute.key}>
                <div className="mb-2 flex items-center justify-between"><span className="text-sm font-semibold">{attribute.label}</span><span className="text-sm font-black tabular-nums">{attribute.value}</span></div>
                <div className="h-2 overflow-hidden rounded-full bg-white/[0.07]" role="progressbar" aria-label={`${attribute.label}: ${attribute.value} de 99`} aria-valuemin={1} aria-valuemax={99} aria-valuenow={attribute.value}>
                  <div className="h-full rounded-full bg-gradient-to-r from-[#248d1d] to-[#72ed5b]" style={{ width: `${(attribute.value / 99) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="mt-5 rounded-2xl border border-[#36D414]/15 bg-[#36D414]/[0.04] p-5">
          <div className="flex items-start gap-3"><span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#36D414]/10 text-[#78eb68]"><TrendingUp size={18} /></span><div><h2 className="font-bold">Progreso hacia la siguiente carta</h2><div className="mt-3 flex items-center justify-between text-xs text-gray-400"><span>OVR {rating.overall}</span><span>{nextTier ? `${nextTier.threshold} OVR · ${nextTier.label}` : "Oro alcanzado"}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-gradient-to-r from-[#36D414] to-[#b2ff72]" style={{ width: `${tierProgress}%` }} /></div><p className="mt-2 flex items-center gap-1 text-[11px] text-gray-400"><ArrowUpRight size={13} /> Tu OVR depende de tus atributos y posición principal.</p></div></div>
        </section>
      </div>
    </main>
  );
}

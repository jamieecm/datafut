import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import Link from "next/link";
import { Activity, ArrowRight, ChartNoAxesColumn, ClipboardList, Goal, LogOut, Sparkles, Target, Trophy, TrendingUp, Users } from "lucide-react";

import { signOut } from "@/app/auth/actions";
import PlayerCard, { type PlayerStats } from "@/src/components/player/player-card";
import { calculatePlayerRating, isPlayerPosition, type PlayerAttributes } from "@/src/lib/player/rating";
import { createClient } from "@/src/lib/supabase/server";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import { getNextPlayerTier, getTierProgress } from "@/src/lib/player/tier";

export const instant = false;

const shortcuts = [
  { href: "/dashboard/progreso", title: "Mi progreso", description: "Revisa atributos y evolución", icon: ChartNoAxesColumn, color: "text-sky-300", tint: "bg-sky-400/10" },
  { href: "/dashboard/desafios", title: "Entrenar", description: "Completa retos de la semana", icon: Target, color: "text-[#8af276]", tint: "bg-[#36d414]/10" },
  { href: "/dashboard/tecnico", title: "Modo Técnico", description: "Prepara esquemas y partidos", icon: ClipboardList, color: "text-violet-300", tint: "bg-violet-400/10" },
  { href: "/dashboard/comunidad", title: "Vestuario", description: "Conecta con la comunidad", icon: Users, color: "text-amber-200", tint: "bg-amber-300/10" },
  { href: "/dashboard/ranking", title: "Rankings", description: "Mira las tablas de la academia", icon: Trophy, color: "text-rose-300", tint: "bg-rose-400/10" },
];

export default function DashboardPage() {
  return <Suspense fallback={<RouteLoadingSkeleton message="" />}><DashboardContent /></Suspense>;
}

async function DashboardContent() {
  await connection();
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) redirect("/");

  const [profileResult, statsResult, awardsResult] = await Promise.all([
    supabase.from("profiles").select("nickname, position, avatar_url, onboarding_completed").eq("id", user.id).maybeSingle(),
    supabase.from("player_stats").select("pace, shooting, passing, dribbling, defending, physical").eq("player_id", user.id).single(),
    supabase.rpc("get_player_award_status"),
  ]);
  const { data: profile, error: profileError } = profileResult;
  const { data: stats, error: statsError } = statsResult;
  if (profileError || !profile || !profile.onboarding_completed) redirect("/onboarding");
  if (statsError || !stats) throw new Error("No fue posible cargar las estadísticas del jugador.");
  if (typeof profile.position !== "string" || !isPlayerPosition(profile.position)) throw new Error("La posición guardada del jugador no es válida.");

  const position = profile.position;
  const attributes: PlayerAttributes = { pace: stats.pace, shooting: stats.shooting, passing: stats.passing, dribbling: stats.dribbling, defending: stats.defending, physical: stats.physical };
  const rating = calculatePlayerRating(position, attributes);
  const playerStats: PlayerStats = { ...rating.attributes, overall: rating.overall };
  const nextTier = getNextPlayerTier(rating.overall);
  const tierProgress = getTierProgress(rating.overall);
  const awardRows = (awardsResult.data ?? []) as { award_type: string; provisional: boolean }[];
  const hasExpertAward = awardRows.some((award) => award.award_type === "expert_player");
  const hasMatchAward = awardRows.some((award) => award.award_type === "match_player");
  const specialAwards = [
    hasExpertAward ? "MVP · EXPERTO" : "",
    hasMatchAward ? "MVP · PARTIDO" : "",
  ].filter(Boolean);
  const specialAward = specialAwards.length > 0 ? specialAwards.join(" · ") : undefined;
  const nickname = profile.nickname?.trim() || "Jugador";
  const bestAttribute = Object.entries(rating.attributes).sort((a, b) => b[1] - a[1])[0];
  const attributeLabels: Record<string, string> = { pace: "Ritmo", shooting: "Tiro", passing: "Pase", dribbling: "Regate", defending: "Defensa", physical: "Físico" };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#080c09] px-4 pt-5 pb-28 text-white sm:px-6 sm:pt-8 xl:pb-10">
      <div className="pointer-events-none absolute -left-48 top-40 h-[420px] w-[420px] rounded-full bg-[#36d414]/[0.06] blur-[140px]" />
      <div className="pointer-events-none absolute -right-48 top-[620px] h-[460px] w-[460px] rounded-full bg-emerald-400/[0.035] blur-[150px]" />
      <header className="relative mx-auto flex max-w-7xl items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 backdrop-blur sm:px-5">
        <div className="flex items-center gap-3"><div className="grid h-10 w-10 place-items-center rounded-xl bg-[#36d414]/10 text-[#8af276]"><Activity size={19}/></div><div><p className="text-xs font-black uppercase tracking-wide sm:text-sm">Mi espacio</p><p className="mt-0.5 text-[9px] font-bold tracking-[0.18em] text-[#70e65c]">PLAYER PLATFORM</p></div></div>
        <form action={signOut}><button type="submit" className="inline-flex h-10 items-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-semibold text-gray-300 transition hover:border-white/25 hover:bg-white/5 hover:text-white"><LogOut size={15}/><span>Salir</span></button></form>
      </header>

      <div className="relative mx-auto max-w-7xl pb-8 pt-7 sm:pt-10">
        <header className="mb-6"><p className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8af276]"><Sparkles size={13}/> Tu temporada</p><h1 className="mt-2 text-2xl font-black tracking-tight sm:text-3xl">¡Hola, {nickname}!</h1><p className="mt-1.5 max-w-2xl text-sm leading-6 text-gray-400">Este es tu centro de desarrollo. Revisa tu carta, mejora tus habilidades y sigue avanzando.</p></header>

        <div className="grid items-start gap-5 lg:grid-cols-[minmax(280px,350px)_minmax(0,1fr)] xl:gap-7">
          <aside className="mx-auto w-full max-w-[350px] space-y-4 lg:mx-0">
            <PlayerCard nickname={nickname} position={position} avatarUrl={profile.avatar_url ?? ""} stats={playerStats} rarity={specialAward ? "MVP" : rating.rarity} specialAward={specialAward}/>
            
          </aside>

          <section className="min-w-0 space-y-4">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <Summary label="Valoración" value={`${rating.overall}`} suffix="OVR" color="text-[#8af276]"/>
              <Summary label="Tu posición" value={position} color="text-sky-300"/>
              <Summary label="Mejor atributo" value={attributeLabels[bestAttribute[0]] ?? bestAttribute[0]} suffix={`${bestAttribute[1]}`} color="text-amber-200"/>
            </div>
            <section className="rounded-2xl border border-white/[0.08] bg-[#101610] p-4 sm:p-5">
              <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#8af276]">Acceso rápido</p><h2 className="mt-1 text-base font-black sm:text-lg">¿Qué quieres hacer hoy?</h2></div><Goal size={18} className="text-[#8af276]"/></div>
              <div className="grid gap-2.5 sm:grid-cols-2">
                {shortcuts.map(({ href, title, description, icon: Icon, color, tint }) => <Link key={href} href={href} className="group flex min-w-0 items-center gap-3 rounded-xl border border-white/[0.06] bg-black/15 p-3 transition hover:border-white/15 hover:bg-white/[.035] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#75e964]"><span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${tint} ${color}`}><Icon size={18}/></span><span className="min-w-0 flex-1"><span className="block truncate text-xs font-bold text-white">{title}</span><span className="mt-0.5 block truncate text-[10px] text-gray-500">{description}</span></span><ArrowRight size={14} className="shrink-0 text-gray-600 transition group-hover:translate-x-0.5 group-hover:text-white"/></Link>)}
              </div>
            </section>
            <Link href="/dashboard/progreso" className="flex flex-col gap-3 rounded-2xl border border-sky-300/10 bg-sky-300/[.035] p-4 transition hover:bg-sky-300/[.06] sm:flex-row sm:items-center sm:justify-between sm:p-5">
              <div className="flex items-start gap-3"><span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sky-300/10 text-sky-200"><ChartNoAxesColumn size={17}/></span><div><h2 className="text-xs font-bold">Tu atributo más fuerte: {attributeLabels[bestAttribute[0]] ?? bestAttribute[0]}</h2><p className="mt-1 text-[10px] leading-4 text-gray-400">{bestAttribute[1]} puntos · consulta tus estadísticas para ver cómo potenciar tu perfil.</p></div></div><span className="inline-flex items-center gap-1 pl-12 text-[10px] font-bold text-sky-200 sm:pl-0">Ver mis stats <ArrowRight size={13}/></span>
            </Link>
          </section>
        </div>
      </div>
    </main>
  );
}

function Summary({ label, value, suffix, color }: { label: string; value: string; suffix?: string; color: string }) {
  return <article className="min-w-0 rounded-2xl border border-white/[.08] bg-[#101610] p-3.5 sm:p-4"><p className="truncate text-[9px] font-bold uppercase tracking-wider text-gray-500">{label}</p><p className={`mt-2 truncate text-lg font-black leading-tight sm:text-xl ${color}`}>{value}<span className="ml-1 text-[9px] font-bold tracking-wider text-gray-500">{suffix}</span></p></article>;
}

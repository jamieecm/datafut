"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Check,
  Crosshair,
  Dumbbell,
  Footprints,
  Goal,
  ShieldCheck,
  Target,
  Zap,
  type LucideIcon,
} from "lucide-react";

import { createClient } from "@/src/lib/supabase/client";
import type { PlayerAttributes } from "@/src/lib/player/rating";

type Challenge = {
  id: string;
  title: string;
  exercise: string;
  duration: string;
  attribute: keyof PlayerAttributes;
  attributeLabel: string;
  icon: LucideIcon;
  color: string;
};

const challenges: Challenge[] = [
  {
    id: "pace_accelerations",
    title: "Aceleraciones progresivas",
    exercise: "Completa 6 aceleraciones de 20 metros y vuelve caminando para recuperar.",
    duration: "12 min",
    attribute: "pace",
    attributeLabel: "RIT",
    icon: Zap,
    color: "text-sky-300 bg-sky-400/10 border-sky-300/15",
  },
  {
    id: "passing_target",
    title: "Pases al objetivo",
    exercise: "Haz 30 pases contra una pared: alterna ambos perfiles y controla cada devolución.",
    duration: "15 min",
    attribute: "passing",
    attributeLabel: "PAS",
    icon: Crosshair,
    color: "text-violet-300 bg-violet-400/10 border-violet-300/15",
  },
  {
    id: "dribbling_slalom",
    title: "Conducción en slalom",
    exercise: "Marca 5 puntos y completa 4 recorridos de ida y vuelta con ambos perfiles.",
    duration: "15 min",
    attribute: "dribbling",
    attributeLabel: "REG",
    icon: Footprints,
    color: "text-amber-200 bg-amber-300/10 border-amber-200/15",
  },
  {
    id: "shooting_finish",
    title: "Definición controlada",
    exercise: "Realiza 20 remates: 10 con cada perfil, alternando zonas y distancias.",
    duration: "20 min",
    attribute: "shooting",
    attributeLabel: "TIR",
    icon: Goal,
    color: "text-rose-300 bg-rose-400/10 border-rose-300/15",
  },
  {
    id: "physical_strength",
    title: "Circuito de fuerza",
    exercise: "Completa 3 rondas de sentadillas, zancadas y plancha, con técnica controlada.",
    duration: "18 min",
    attribute: "physical",
    attributeLabel: "FIS",
    icon: Dumbbell,
    color: "text-[#88ed75] bg-[#36D414]/10 border-[#88ed75]/15",
  },
  {
    id: "defending_footwork",
    title: "Desplazamiento defensivo",
    exercise: "Haz 4 bloques de desplazamientos laterales y cambios de dirección sin cruzar los pies.",
    duration: "12 min",
    attribute: "defending",
    attributeLabel: "DEF",
    icon: ShieldCheck,
    color: "text-orange-200 bg-orange-400/10 border-orange-200/15",
  },
];

type ChallengeBoardProps = {
  weekStart: string;
  completedChallenges: string[];
  challengeStorageReady: boolean;
  initialOverall: number;
  initialAttributes: PlayerAttributes;
};

function getWeekLabel(weekStart: string) {
  const date = new Date(`${weekStart}T00:00:00.000Z`);
  return new Intl.DateTimeFormat("es-CL", {
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  }).format(date);
}

export default function ChallengeBoard({
  weekStart,
  completedChallenges,
  challengeStorageReady,
  initialOverall,
  initialAttributes,
}: ChallengeBoardProps) {
  const router = useRouter();
  const [completed, setCompleted] = useState(() => new Set(completedChallenges));
  const [overall, setOverall] = useState(initialOverall);
  const [attributes, setAttributes] = useState(initialAttributes);
  const [pendingChallenge, setPendingChallenge] = useState("");
  const [notice, setNotice] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

  async function completeChallenge(challenge: Challenge) {
    if (!challengeStorageReady || pendingChallenge) return;

    setPendingChallenge(challenge.id);
    setNotice("");
    setErrorMessage("");

    try {
      const supabase = createClient();
      const { data, error } = await supabase.rpc("complete_player_challenge", {
        p_challenge_id: challenge.id,
      });

      if (error) {
        if (error.code === "PGRST202" || error.code === "42883") {
          throw new Error("Falta ejecutar la consulta SQL de desafíos en Supabase.");
        }
        throw error;
      }

      if (typeof data !== "object" || data === null || Array.isArray(data)) {
        throw new Error("Supabase no confirmó la recompensa del desafío.");
      }

      const result = data as Record<string, unknown>;
      const nextCompleted = new Set(completed);
      nextCompleted.add(challenge.id);
      setCompleted(nextCompleted);

      if (typeof result.overall === "number") setOverall(result.overall);

      const nextAttributes = { ...attributes };
      for (const key of Object.keys(nextAttributes) as (keyof PlayerAttributes)[]) {
        if (typeof result[key] === "number") nextAttributes[key] = result[key] as number;
      }
      setAttributes(nextAttributes);

      const improvedValue = nextAttributes[challenge.attribute];
      setNotice(
        result.already_completed === true
          ? "Este desafío ya estaba completado esta semana."
          : `¡Desafío completado! ${challenge.attributeLabel} ahora está en ${improvedValue}. Tu tarjeta ya refleja el nuevo OVR.`
      );
      router.refresh();
    } catch (challengeError) {
      setErrorMessage(
        challengeError instanceof Error
          ? challengeError.message
          : "No se pudo guardar el desafío. Inténtalo de nuevo."
      );
    } finally {
      setPendingChallenge("");
    }
  }

  const completedCount = challenges.filter((challenge) => completed.has(challenge.id)).length;

  return (
    <div>
      <section className="mb-5 grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#36D414]/20 bg-gradient-to-br from-[#173017] to-[#101610] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-400">OVR actual</p>
          <p className="mt-2 text-3xl font-black text-[#8af276]">{overall}<span className="ml-1 text-[10px] tracking-widest text-gray-400">OVR</span></p>
        </article>
        <article className="rounded-2xl border border-white/[0.08] bg-[#101610] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">Desafíos de la semana</p>
          <p className="mt-2 text-3xl font-black">{completedCount}<span className="ml-1 text-base text-gray-500">/ {challenges.length}</span></p>
        </article>
        <article className="rounded-2xl border border-white/[0.08] bg-[#101610] p-4">
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-gray-500">Recompensa total posible</p>
          <p className="mt-2 text-3xl font-black text-amber-200">+12<span className="ml-1 text-xs text-gray-500">atributos</span></p>
        </article>
      </section>

      {!challengeStorageReady && (
        <div role="status" className="mb-5 rounded-2xl border border-amber-300/20 bg-amber-300/[0.06] p-4 text-sm leading-6 text-amber-100/80">
          Los desafíos están listos, pero falta activar su guardado seguro en Supabase. Aplica la consulta SQL de configuración para habilitar las recompensas.
        </div>
      )}

      {notice && <p role="status" className="mb-4 rounded-xl border border-[#36D414]/20 bg-[#36D414]/[0.07] p-3 text-sm text-[#baf5ae]">{notice}</p>}
      {errorMessage && <p role="alert" className="mb-4 rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-sm text-red-200">{errorMessage}</p>}

      <div className="mb-4 flex items-end justify-between gap-3">
        <div><h2 className="text-lg font-black">Desafíos disponibles</h2><p className="mt-1 text-xs text-gray-500">Semana iniciada el {getWeekLabel(weekStart)}</p></div>
        <p className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wide text-gray-500"><Target size={13} /> +2 por reto</p>
      </div>

      <section className="grid gap-3 lg:grid-cols-2">
        {challenges.map((challenge) => {
          const Icon = challenge.icon;
          const isCompleted = completed.has(challenge.id);
          const isPending = pendingChallenge === challenge.id;
          const attributeValue = attributes[challenge.attribute];
          const isMaxed = attributeValue >= 99;

          return (
            <article key={challenge.id} className={`rounded-2xl border bg-[#101610] p-4 sm:p-5 ${isCompleted ? "border-[#36D414]/20" : "border-white/[0.08]"}`}>
              <div className="flex items-start gap-3">
                <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-xl border ${challenge.color}`}><Icon size={19} /></span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-black">{challenge.title}</h3>
                    {isCompleted && <span className="inline-flex items-center gap-1 rounded-full bg-[#36D414]/10 px-2 py-0.5 text-[9px] font-bold uppercase text-[#8af276]"><Check size={11} /> Completado</span>}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-gray-400">{challenge.exercise}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                <div className="flex items-center gap-2 text-[10px] font-semibold text-gray-500">
                  <span>{challenge.duration}</span><span className="text-white/20">·</span>
                  <span className="rounded-md bg-white/[0.05] px-2 py-1 text-gray-300">{challenge.attributeLabel} {attributeValue} → {Math.min(99, attributeValue + 2)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => completeChallenge(challenge)}
                  disabled={!challengeStorageReady || isCompleted || isMaxed || Boolean(pendingChallenge)}
                  className={`inline-flex h-9 items-center justify-center gap-2 rounded-lg px-3 text-[10px] font-black uppercase tracking-wide transition disabled:cursor-not-allowed disabled:opacity-45 ${isCompleted ? "border border-white/10 bg-white/[0.04] text-gray-500" : "bg-[#36D414] text-[#081405] hover:bg-[#52e631]"}`}
                >
                  {isPending ? "GUARDANDO..." : isCompleted ? "RETO COMPLETADO" : isMaxed ? "ATRIBUTO AL MÁXIMO" : "COMPLETÉ EL EJERCICIO"}
                </button>
              </div>
            </article>
          );
        })}
      </section>

      <p className="mt-5 text-center text-[11px] leading-5 text-gray-600">
        Confirma cada reto después de realizar el ejercicio. La recompensa mejora un atributo; el OVR se recalcula según tu posición y no aumenta necesariamente con cada reto.
      </p>
    </div>
  );
}

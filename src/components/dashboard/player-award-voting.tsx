"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Crown, LoaderCircle, Medal, Trophy } from "lucide-react";

import { createClient } from "@/src/lib/supabase/client";

export type AwardType = "expert_player" | "match_player";

export type AwardCandidate = {
  candidate_id: string;
  nickname: string;
  position: string;
  avatar_url: string;
  vote_count: number;
  has_voted: boolean;
  is_self: boolean;
  is_winner: boolean;
};

export type AwardPoll = {
  type: AwardType;
  title: string;
  description: string;
  candidates: AwardCandidate[];
};

export default function PlayerAwardVoting({
  polls,
  storageReady,
}: {
  polls: AwardPoll[];
  storageReady: boolean;
}) {
  const router = useRouter();
  const [pendingType, setPendingType] = useState<AwardType | null>(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  async function castVote(type: AwardType, candidateId: string) {
    if (!storageReady || pendingType) return;

    setPendingType(type);
    setErrorMessage("");
    setNotice("");

    try {
      const supabase = createClient();
      const { error } = await supabase.rpc("cast_player_award_vote", {
        p_award_type: type,
        p_nominee_id: candidateId,
      });

      if (error) {
        if (error.code === "PGRST202" || error.code === "42883") {
          throw new Error("Falta aplicar la migración de reconocimientos en Supabase.");
        }
        throw error;
      }

      setNotice("Tu voto quedó guardado. Puedes cambiarlo hasta el cierre semanal.");
      router.refresh();
    } catch (error) {
      setErrorMessage(
        error instanceof Error ? error.message : "No se pudo guardar el voto. Inténtalo de nuevo."
      );
    } finally {
      setPendingType(null);
    }
  }

  return (
    <section className="space-y-4" aria-labelledby="awards-title">
      <header className="rounded-2xl border border-[#36D414]/15 bg-gradient-to-br from-[#172416] to-[#101610] p-4 sm:p-5">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#36D414]/10 text-[#8af276]">
            <Trophy size={19} />
          </span>
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-[#8af276]">Reconocimientos semanales</p>
            <h2 id="awards-title" className="mt-1 text-xl font-black">Vota por tus compañeros</h2>
            <p className="mt-1 text-xs leading-5 text-gray-400">Puedes votar una vez en cada categoría. La persona que lidera cada votación aparece con una tarjeta especial durante esta semana.</p>
          </div>
        </div>
      </header>

      {!storageReady ? (
        <div role="status" className="rounded-2xl border border-amber-200/15 bg-amber-200/[.04] p-4 text-sm text-amber-100">
          Aplica `supabase/migrations/20261215_player_awards.sql` en Supabase para habilitar la votación.
        </div>
      ) : polls.every((poll) => poll.candidates.length === 0) ? (
        <div className="rounded-2xl border border-white/[.08] bg-[#101610] p-5 text-sm text-gray-400">
          Aún no hay otros jugadores con el perfil completo para votar.
        </div>
      ) : (
        <div className="grid gap-4 xl:grid-cols-2">
          {polls.map((poll) => {
            const Icon = poll.type === "expert_player" ? Medal : Crown;
            const votedCandidate = poll.candidates.find((candidate) => candidate.has_voted);

            return (
              <article key={poll.type} className="rounded-2xl border border-white/[.08] bg-[#101610] p-4 sm:p-5">
                <div className="flex items-start gap-3">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-300/10 text-amber-200"><Icon size={17} /></span>
                  <div className="min-w-0">
                    <h3 className="text-base font-black">{poll.title}</h3>
                    <p className="mt-1 text-xs leading-5 text-gray-500">{poll.description}</p>
                  </div>
                </div>

                {poll.candidates.length > 0 ? (
                  <ul className="mt-4 space-y-2">
                    {poll.candidates.map((candidate) => (
                      <li key={candidate.candidate_id}>
                        <button
                          type="button"
                          onClick={() => castVote(poll.type, candidate.candidate_id)}
                          disabled={Boolean(pendingType) || !storageReady || candidate.is_self}
                          aria-pressed={candidate.has_voted}
                          className={`flex min-h-14 w-full items-center gap-3 rounded-xl border p-2.5 text-left transition disabled:cursor-wait disabled:opacity-60 ${candidate.has_voted ? "border-[#70e65c]/40 bg-[#36D414]/[.07]" : "border-white/[.06] bg-black/15 hover:border-white/15 hover:bg-white/[.035]"}`}
                        >
                          {candidate.avatar_url ? (
                            <img src={candidate.avatar_url} alt="" className="h-10 w-10 shrink-0 rounded-lg bg-white/5 object-cover" />
                          ) : (
                            <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-white/[.06] text-sm font-black text-gray-300">{candidate.nickname.charAt(0).toUpperCase()}</span>
                          )}
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-xs font-bold text-white">{candidate.nickname}</span>
                            <span className="mt-0.5 block text-[10px] text-gray-500">{candidate.position || "Jugador"} · {candidate.is_self ? "tú" : `${candidate.vote_count} ${candidate.vote_count === 1 ? "voto" : "votos"}`}</span>
                          </span>
                          {pendingType === poll.type ? (
                            <LoaderCircle size={16} className="shrink-0 animate-spin text-[#8af276]" />
                          ) : candidate.has_voted ? (
                            <Check size={17} className="shrink-0 text-[#8af276]" />
                          ) : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-4 rounded-xl bg-black/15 p-3 text-xs text-gray-500">No hay candidatos disponibles.</p>
                )}

                <p className="mt-3 text-[10px] text-gray-600">
                  {votedCandidate ? `Tu voto actual: ${votedCandidate.nickname}. Si eliges a otra persona, se reemplazará.` : "Tu voto es privado; solo se muestran los totales."}
                </p>
              </article>
            );
          })}
        </div>
      )}

      {(errorMessage || notice) && (
        <p role={errorMessage ? "alert" : "status"} className={`rounded-xl border p-3 text-xs ${errorMessage ? "border-rose-300/15 bg-rose-300/[.04] text-rose-200" : "border-[#70e65c]/20 bg-[#36D414]/[.04] text-[#8af276]"}`}>
          {errorMessage || notice}
        </p>
      )}
    </section>
  );
}

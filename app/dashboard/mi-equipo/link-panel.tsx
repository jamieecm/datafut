"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { UserRoundCheck, ChevronDown } from "lucide-react";
import { processLink } from "./actions";

type RequestItem = {
  id: string;
  player: string;
  person: string;
  reference: string;
};
type Props = {
  name?: string;
  available: { id: string; full_name: string }[];
  pending?: RequestItem;
  rejected?: string;
  queue: RequestItem[];
  admin: boolean;
};
const primary =
  "min-h-10 cursor-pointer rounded-xl bg-[#8af276] px-4 text-sm font-bold text-black disabled:opacity-50";
const secondary =
  "min-h-10 cursor-pointer rounded-xl border border-white/20 px-4 text-sm disabled:opacity-50";

export default function LinkPanel({
  name,
  available,
  pending,
  rejected,
  queue,
  admin,
}: Props) {
  const router = useRouter();
  const [choice, select] = useState("");
  const [message, notify] = useState("");
  const [busy, run] = useTransition();
  const [review, confirm] = useState("");
  function act(
    action: "request" | "cancel" | "approve" | "reject",
    id: string,
  ) {
    notify("");
    run(async () => {
      try {
        const result = await processLink(action, id);
        notify(result);
        confirm("");
        select("");
        router.refresh();
      } catch {
        notify("No pudimos verificar la operación. Recarga la página.");
      }
    });
  }
  return (
    <section className="rounded-2xl border border-white/10 bg-[#101912] p-4 sm:p-5">
      <div className="flex flex-wrap items-center gap-3">
        <UserRoundCheck className="text-[#8af276]" size={22} />
        <div className="min-w-0 flex-1">
          <h2 className="font-bold">
            {name
              ? "Ficha vinculada"
              : pending
                ? "Solicitud pendiente"
                : "Vincula tu ficha de Liga Norte"}
          </h2>
          <p className="mt-1 text-sm text-gray-300">
            {name ||
              pending?.player ||
              "Elige tu nombre oficial. Un administrador revisará tu solicitud."}
          </p>
        </div>
        {pending && (
          <button
            className={secondary}
            disabled={busy}
            onClick={() => act("cancel", pending.id)}
          >
            Cancelar solicitud
          </button>
        )}
      </div>
      {!name && !pending && (
        <>
          {rejected && (
            <p className="mt-3 text-sm text-amber-200">
              Solicitud rechazada para {rejected}. Revisa el nombre o consulta
              al administrador.
            </p>
          )}
          {available.length ? (
            <div className="mt-4 flex flex-wrap gap-3">
              <select
                aria-label="Jugador de Liga Norte"
                className="min-h-11 w-full min-w-0 rounded-xl border border-white/15 bg-[#101912] px-3 sm:w-auto sm:flex-1"
                disabled={busy}
                value={choice}
                onChange={(e) => select(e.target.value)}
              >
                <option value="">Selecciona tu nombre</option>
                {available.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.full_name}
                  </option>
                ))}
              </select>
              <button
                className={primary}
                disabled={!choice || busy}
                onClick={() => act("request", choice)}
              >
                Solicitar vinculación
              </button>
            </div>
          ) : (
            <p className="mt-3 text-sm">
              No quedan fichas disponibles. Consulta al administrador.
            </p>
          )}
        </>
      )}
      {admin && (
        <details
          open={queue.length > 0}
          className="mt-4 border-t border-white/10 pt-3"
        >
          <summary className="flex cursor-pointer items-center gap-2 text-sm font-semibold">
            Solicitudes de vinculación{" "}
            <span className="rounded-full bg-[#8af276]/15 px-2 text-[#8af276]">
              {queue.length}
            </span>
            <ChevronDown size={16} />
          </summary>
          {!queue.length && (
            <p className="mt-3 text-sm text-gray-400">
              No hay solicitudes pendientes de revisión.
            </p>
          )}
          {queue.map((q) => (
            <div key={q.id} className="mt-3 rounded-xl bg-black/25 p-4">
              <div className="text-xs text-gray-400">
                Cuenta de DataFut · {q.reference}
              </div>
              <p className="my-1 font-semibold">{q.person}</p>
              <p className="text-sm text-gray-300">
                Solicita la ficha de {q.player}
              </p>
              {review === q.id && (
                <p className="mt-2 text-sm text-amber-200">
                  Verifica la identidad antes de aprobar. Las demás solicitudes
                  para esta ficha se rechazarán.
                </p>
              )}
              <div className="mt-3 flex flex-wrap gap-2">
                {review === q.id ? (
                  <>
                    <button
                      disabled={busy}
                      className={primary}
                      onClick={() => act("approve", q.id)}
                    >
                      Confirmar vinculación
                    </button>
                    <button
                      className={secondary}
                      disabled={busy}
                      onClick={() => confirm("")}
                    >
                      Volver
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className={primary}
                      disabled={busy}
                      onClick={() => confirm(q.id)}
                    >
                      Aprobar
                    </button>
                    <button
                      className={secondary}
                      disabled={busy}
                      onClick={() => act("reject", q.id)}
                    >
                      Rechazar
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </details>
      )}
      <div role="status" className="text-sm text-[#a4ee93]">
        {(busy || message) && (
          <p className="mt-3">{busy ? "Actualizando…" : message}</p>
        )}
      </div>
    </section>
  );
}

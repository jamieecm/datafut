import { useState } from "react";
import {
  CalendarDays,
  Shield,
  Megaphone,
  CircleCheck,
  CircleX,
  Clock,
  ChevronDown,
} from "lucide-react";
import Image from "next/image";
import {
  choices,
  type Match,
  type Member,
  type Attendance,
  type Viewer,
} from "./model";
import "./calls.css";

export function matchDefaults(roster: Member[]): Match {
  return {
    rival: "",
    day: "",
    meet: "",
    start: "",
    pitch: "",
    ids: roster.filter((p) => !p.coach).map((p) => p.id),
  };
}

export function MatchFields({
  m,
  roster,
  change,
}: {
  m: Match;
  roster: Member[];
  change: (m: Match) => void;
}) {
  const field = (
    key: Exclude<keyof Match, "ids" | "demoRoster">,
    label: string,
    type = "text",
    placeholder = "",
  ) => (
    <label>
      {label}
      <input
        type={type}
        maxLength={key === "pitch" ? 60 : 65}
        value={m[key]}
        placeholder={placeholder}
        onChange={(e) => change({ ...m, [key]: e.target.value })}
      />
    </label>
  );
  const all = matchDefaults(roster).ids;
  return (
    <>
      {field("rival", "Rival", "text", "Ej. ATL QCD")}
      {field("day", "Fecha del partido", "date")}
      <div className="df-times">
        {field("meet", "Hora de citación", "time")}
        {field("start", "Inicio del partido", "time")}
      </div>
      {field("pitch", "Cancha", "text", "Ej. 3")}
      <label className="vestuario-check">
        Toda la plantilla · {m.ids.length} convocados
        <input
          type="checkbox"
          checked={!!all.length && all.every((id) => m.ids.includes(id))}
          onChange={(e) => change({ ...m, ids: e.target.checked ? all : [] })}
        />
      </label>
      {!roster.length ? (
        <p role="alert">No se pudo cargar la plantilla. Recarga la página.</p>
      ) : (
        <details className="df-list">
          <summary>
            Elegir jugadores <ChevronDown size={16} />
          </summary>
          {roster.map((p) => (
            <label key={p.id} className="vestuario-check">
              {p.name}
              {p.coach ? " · DT" : ""}
              <input
                type="checkbox"
                checked={m.ids.includes(p.id)}
                onChange={(e) =>
                  change({
                    ...m,
                    ids: e.target.checked
                      ? [...m.ids, p.id]
                      : m.ids.filter((id) => id !== p.id),
                  })
                }
              />
            </label>
          ))}
          <small>
            Solo cuentas activas del equipo. Al quitar un jugador también se
            elimina su respuesta.
          </small>
        </details>
      )}
    </>
  );
}

export function MatchCard({
  m,
  body,
  viewer,
  attendance,
  act,
  busy,
}: {
  m: Match;
  body: string;
  viewer: Viewer;
  attendance?: Attendance;
  act?: (op: string, input?: unknown) => Promise<void>;
  busy?: boolean;
}) {
  const [target, pick] = useState("");
  const [reason, setReason] = useState("");
  const [sending, send] = useState(false);
  const players = attendance?.players || [];
  const mine = players.find((p) => p.id === viewer.id);
  const groups = [
    players.filter((p) => p.status === choices[0]),
    players.filter((p) => p.status === choices[1]),
    players.filter((p) => !p.status || p.status === choices[2]),
  ];
  const closed = attendance?.closed;
  const respond = async (id: string, status: string, note = "") => {
    if (!act) return;
    send(true);
    try {
      await act("attendance", { id, status, reason: note });
      pick("");
      setReason("");
    } finally {
      send(false);
    }
  };
  function choose(id: string, status: string) {
    if (status === choices[1]) {
      pick(id);
      setReason(players.find((p) => p.id === id)?.reason || "");
      return;
    }
    void respond(id, status);
  }
  const day = new Date(m.day + "T12:00:00").toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  return (
    <div className="df-call">
      <div className="df-fixture">
        <div className="df-between">
          <strong>
            {closed
              ? "Convocatoria cerrada"
              : act
                ? "Convocatoria abierta"
                : "Convocatoria"}
          </strong>
          <small>{m.ids.length} jugadores</small>
        </div>
        <div className="df-duel">
          <b>
            {viewer.team === "ACADEMIA SR" ? (
              <Image
                unoptimized
                src="/escudo-academia.png"
                alt=""
                width={52}
                height={52}
              />
            ) : (
              <Shield />
            )}
            {viewer.team}
          </b>
          <small>VS</small>
          <b>
            <Shield size={42} />
            {m.rival}
          </b>
        </div>
        <div className="df-day">
          <CalendarDays size={16} />
          {day}
        </div>
        <div className="df-duel df-kick">
          <b>
            {m.meet}
            <small>Citación</small>
          </b>
          <b>
            {m.start}
            <small>Partido</small>
          </b>
          <b>
            {m.pitch}
            <small>Cancha</small>
          </b>
        </div>
        {body && (
          <div className="df-note">
            <Megaphone size={17} />
            {body}
          </div>
        )}
      </div>
      {attendance && (
        <>
          {mine && !closed && act && (
            <>
              <h2>¿Vas al partido?</h2>
              <div className="df-options">
                {[CircleCheck, CircleX, Clock].map((Icon, i) => (
                  <button
                    key={i}
                    disabled={busy || sending}
                    aria-pressed={mine.status === choices[i]}
                    onClick={() => choose(mine.id, choices[i])}
                  >
                    <Icon size={20} />
                    {choices[i]}
                  </button>
                ))}
              </div>
              {mine.status && (
                <div className="df-response">
                  {mine.status === choices[0]
                    ? "Asistencia confirmada"
                    : mine.status}{" "}
                  · Puedes cambiar tu respuesta
                </div>
              )}
            </>
          )}
          {act && !closed && target && (
            <div className="df-reason">
              <label>
                Ausencia de {players.find((p) => p.id === target)?.name}
                <input
                  maxLength={160}
                  placeholder="Motivo opcional"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                />
              </label>
              <small>Solo visible para los administradores y el DT.</small>
              <div className="df-between">
                <button onClick={() => pick("")}>Cancelar</button>
                <button
                  className="vestuario-primary"
                  disabled={busy || sending}
                  onClick={() => respond(target, choices[1], reason)}
                >
                  Confirmar ausencia
                </button>
              </div>
            </div>
          )}
          <div className="df-list">
            <div className="df-between">
              <b>Nómina</b>
              <small>
                {groups[0].length} de {players.length} disponibles
              </small>
            </div>
            <div className="df-progress">
              {groups.map((g, i) => (
                <i
                  key={i}
                  style={{ width: (g.length / players.length) * 100 + "%" }}
                />
              ))}
            </div>
            {groups.map((group, i) => (
              <details key={i}>
                <summary>
                  {["Confirmados", "Ausentes", "Pendientes"][i]}
                  <b>{group.length}</b>
                  <ChevronDown size={15} />
                </summary>
                {!group.length && <small>Sin jugadores</small>}
                {group.map((p) => (
                  <div className="df-between" key={p.id}>
                    <div>
                      {p.name}
                      {p.id === viewer.id ? " (Tú)" : ""}
                      {p.reason && <small>{p.reason}</small>}
                      {i === 2 && <small>{p.status || "Sin respuesta"}</small>}
                    </div>
                    {viewer.role === "admin" && !closed && act && (
                      <select
                        aria-label={"Asistencia de " + p.name}
                        disabled={busy || sending}
                        value={p.status}
                        onChange={(e) => choose(p.id, e.target.value)}
                      >
                        <option value="" disabled>
                          Registrar
                        </option>
                        {choices.map((c) => (
                          <option key={c}>{c}</option>
                        ))}
                      </select>
                    )}
                  </div>
                ))}
              </details>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

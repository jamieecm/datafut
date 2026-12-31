export const categories = [
  "Comunicados",
  "Noticias",
  "Convocatorias",
  "Avisos",
];
export const faces = ["👏", "🔥", "💚", "😢"];
export type Viewer = {
  roster?: Member[];
  id: string;
  role: string;
  team: string;
  name: string;
};
export type Award = {
  kind:"mvp"|"team"|"growth"|"machine"|"streak"|"tier";
  detail:string; name:string; avatar:string|null; week:string|null;
  position:string|null; overall:number|null;
};
export type Entry = {
  award?: Award;
  match?: Match;
  attendance?: Attendance;
  id: string;
  title: string;
  body: string;
  category: string;
  pinned: boolean;
  draft: boolean;
  photos: string[];
  author: string;
  created: number;
  counts: number[];
  mine: string;
  views: number;
  seen: boolean;
};
export function validateEntry(input: unknown) {
  const post = input as Partial<Entry>;
  if (
    !post ||
    typeof post.title !== "string" ||
    !post.title.trim() ||
    post.title.length > 110 ||
    typeof post.body !== "string" ||
    post.body.length > 4000 ||
    !categories.includes(post.category || "") ||
    typeof post.draft !== "boolean" ||
    typeof post.pinned !== "boolean" ||
    !Array.isArray(post.photos) ||
    post.photos.length > 10 ||
    !post.photos.every((p) => typeof p === "string")
  ) {
    throw new Error("invalid");
  }
  return post as Entry;
}

export type Member = { id: string; name: string; coach?: boolean };
export type Match = {
  archive?: { confirmed: string[]; absent: string[] };
  rival: string;
  day: string;
  meet: string;
  start: string;
  pitch: string;
  ids: string[];
};
export type Answer = Member & {
  self: boolean;
  status: string;
  reason?: string;
};
export type Attendance = { closed: boolean; players: Answer[] };
export const choices = ["Asistiré", "No asistiré", "Por confirmar"];
export function problem(m: Match) {
  if (
    !m ||
    typeof m.rival !== "string" ||
    !m.rival.trim() ||
    m.rival.length > 65
  )
    return "Indica el rival.";
  if (
    typeof m.day !== "string" ||
    !/^\d{4}-\d\d-\d\d$/.test(m.day) ||
    !Number.isFinite(Date.parse(m.day)) ||
    new Date(m.day).toISOString().slice(0, 10) !== m.day
  )
    return "Revisa la fecha del partido.";
  if (
    ![m.meet, m.start].every(
      (t) => typeof t === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(t),
    ) ||
    m.meet > m.start
  )
    return "La citación debe ser a más tardar al inicio del partido.";
  if (typeof m.pitch !== "string" || !m.pitch.trim() || m.pitch.length > 60)
    return "Indica la cancha.";
  if (
    !Array.isArray(m.ids) ||
    !m.ids.length ||
    new Set(m.ids).size !== m.ids.length
  )
    return "Selecciona al menos un jugador.";
  return "";
}

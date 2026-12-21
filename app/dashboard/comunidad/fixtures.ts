import { choices, type Entry } from "./model";
export function share(post: Entry) {
  const { match, attendance } = post;
  if (!match || !attendance) throw Error("missing");
  const date = new Date(match.day + "T12:00:00Z").toLocaleDateString("es-CL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  const groups: string[][] = [[], [], []];
  for (const { name, status } of attendance.players) {
    const group = status === choices[0] ? 0 : status === choices[1] ? 1 : 2;
    groups[group].push(name.replace(/\s+/g, " ").trim());
  }
  const sections = ["Nómina · Confirmados", "Ausentes", "Pendientes"].map(
    (label, i) => {
      const names = groups[i];
      return [
        label + " (" + names.length + "):",
        ...(names.length
          ? names.map((name, index) => index + 1 + ". " + name)
          : ["Sin jugadores"]),
      ].join("\n");
    },
  );
  const header = [
    "Rival: " + match.rival,
    date[0].toUpperCase() + date.slice(1),
    "Hora partido: " + match.start,
    "Hora citación: " + match.meet,
    "Cancha: " + match.pitch,
    post.body,
    attendance.closed ? "Convocatoria cerrada" : "",
  ]
    .filter(Boolean)
    .join("\n");
  return [header, ...sections].join("\n\n");
}

// Historical WhatsApp names identify entries in this post only.
export function restoreArchive(post: Entry) {
  const match = post.match;
  if (!match?.archive) return;
  const { confirmed, absent } = match.archive;
  const players = [...confirmed, ...absent].map((name, index) => ({
    id: "archive-" + index,
    name,
    self: false,
    status: choices[index < confirmed.length ? 0 : 1],
  }));
  match.ids = players.map((player) => player.id);
  post.attendance = { closed: true, players };
}

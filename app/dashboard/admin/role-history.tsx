type Event = {
  event_id: number; changed_at: string; actor: string; member: string;
  category: string; before_value: string; after_value: string;
};
const labels: Record<string,string> = {
  player:"Jugador", coach:"DT", admin:"Administrador", owner:"Propietario",
  captain:"Capitán", delegate:"Delegado", captain_delegate:"Capitán y Delegado", none:"Sin cargo",
};
const date = new Intl.DateTimeFormat("es-CL",{
  timeZone:"America/Santiago",dateStyle:"medium",timeStyle:"short",
});
export default function RoleHistory({ events }: { events: Event[] | null }) {
  return <details>
    <summary className="cursor-pointer font-bold">Historial de permisos y cargos</summary>
    {!events ? <p role="alert">No se pudo cargar el historial.</p> : !events.length ?
      <p className="mt-3 text-sm text-gray-400">Todavía no hay cambios registrados.</p> :
      <ol className="mt-3 max-h-96 divide-y divide-white/10 overflow-y-auto">
        {events.map(event=><li key={event.event_id} className="space-y-1 py-3 text-sm break-words">
          <p><strong>{event.member}</strong> · {event.category==="duty"?"Cargo":"Rol"}</p>
          <p className="text-green-200">{labels[event.before_value]} → {labels[event.after_value]}</p>
          <p className="text-xs text-gray-400">Por {event.actor} · <time dateTime={event.changed_at}>{date.format(new Date(event.changed_at))}</time> · Santiago</p>
        </li>)}
      </ol>}
  </details>;
}

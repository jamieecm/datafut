"use client";

import { useRef, useState } from "react";
import { ChevronDown, Search } from "lucide-react";
import Editor from "./editor";

type Member = {
  id: string;
  nickname: string;
  role: string;
  position: string;
  self: boolean;
  editable: boolean;
};

const labels: Record<string, string> = {
  owner: "Propietario", admin: "Administrador", coach: "DT", player: "Jugador",
};
const colors: Record<string, string> = {
  owner: "border-amber-300/30 bg-amber-300/10 text-amber-200",
  admin: "border-violet-300/30 bg-violet-300/10 text-violet-200",
  coach: "border-sky-300/30 bg-sky-300/10 text-sky-200",
  player: "border-lime-300/30 bg-lime-300/10 text-lime-200",
};

export default function MemberList({ members }: { members: Member[] }) {
  const [search, setSearch] = useState("");
  const [role, setRole] = useState("all");
  const [preview, setPreview] = useState<Member | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = members.filter(member =>
    (member.nickname || "").toLowerCase().includes(search.trim().toLowerCase()) &&
    (role === "all" || member.role === role)
  );

  return <div>
    <div className="mb-4 grid gap-2 sm:grid-cols-[1fr_auto]">
      <label className="flex items-center gap-2 rounded-xl border border-white/10 bg-black/20 px-3">
        <Search size={17} className="text-gray-400"/>
        <input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar integrante"
          aria-label="Buscar integrante" className="min-w-0 flex-1 bg-transparent py-3 text-sm outline-none"/>
      </label>
      <select value={role} onChange={e=>setRole(e.target.value)} aria-label="Filtrar por rol"
        className="rounded-xl border border-white/10 bg-[#101610] px-3 py-3 text-sm">
        <option value="all">Todos los roles</option>
        {Object.entries(labels).map(([value,label])=><option key={value} value={value}>{label}</option>)}
      </select>
    </div>
    <p className="mb-3 text-xs text-gray-400">{visible.length} de {members.length} integrantes</p>
    <div className="space-y-2">
      {visible.map(member=>{
        const row = <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime-300/10 font-black text-lime-200">
            {(member.nickname || "?").charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{member.nickname || "Jugador"}{member.self ? " (tú)" : ""}</span>
            <span className="text-xs text-gray-400">{member.position || "Sin posición"}</span>
          </span>
          <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${colors[member.role] || "border-white/10 text-gray-300"}`}>
            {labels[member.role] || member.role}
          </span>
          {member.editable && <ChevronDown size={16} className="shrink-0 text-gray-400"/>}
        </span>;
        return <div key={member.id} className="rounded-xl border border-white/10 bg-black/15 p-3">
          {member.editable
          ? <details>
              <summary className="cursor-pointer list-none">{row}</summary>
              <Editor member={member} manage={!member.self}/>
            </details>
          : row}
          {!member.self && member.role === "player" && <button type="button"
            className="mt-3 rounded-lg border border-violet-300/25 bg-violet-300/10 px-3 py-2 text-xs font-bold text-violet-200"
            onClick={()=>{setPreview(member); dialog.current?.showModal();}}>
            Vista previa de administrador
          </button>}
        </div>;
      })}
      {!visible.length && <p className="rounded-xl border border-white/10 p-4 text-sm text-gray-400">No hay integrantes que coincidan.</p>}
    </div>
    <dialog ref={dialog} onClose={()=>setPreview(null)} aria-label="Vista previa de rol"
      className="m-auto w-[min(90vw,360px)] rounded-2xl border border-white/15 bg-[#151b16] p-5 text-white backdrop:bg-black/70">
      {preview && <>
        <h3 className="text-lg font-black">Vista previa de rol</h3>
        <p className="mt-2 text-sm text-gray-300">{preview.nickname}</p>
        <span className={"mt-3 inline-block rounded-full border px-3 py-1 text-xs font-bold "+colors.admin}>Administrador</span>
        <p className="mt-4 text-xs text-gray-400">Esta vista es una simulación visual. No se guardarán cambios.</p>
        <button type="button" onClick={()=>dialog.current?.close()}
          className="mt-4 w-full rounded-xl bg-white/10 px-4 py-2 text-sm font-bold">Cerrar</button>
      </>}
    </dialog>
  </div>;
}

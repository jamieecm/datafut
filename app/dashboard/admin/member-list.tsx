"use client";

import { useRef, useState, useTransition } from "react";
import { ChevronDown, Search } from "lucide-react";
import { changeAdmin } from "./actions";
import Editor from "./editor";

type Member = {
  id: string;
  nickname: string;
  role: string;
  position: string;
  self: boolean;
  editable: boolean;
  previousRole: string | null;
  active: boolean;
  fullName: string;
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
  const [busy, startTransition] = useTransition();
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const revoking = preview?.role === "admin";
  const nextRole = revoking ? preview.previousRole || "player" : "admin";
  const admins = members.filter(m=>m.role==="admin");
  const activeAdmins = admins.filter(m=>m.active).length;
  function confirmChange() {
    if (!preview || busy) return;
    const target = preview;
    startTransition(async () => {
      try {
        const message = await changeAdmin(target.id, target.role, nextRole);
        if (message) { setError(message); return; }
        setNotice((target.nickname || "Integrante")+" · Nuevo rol: "+labels[nextRole]);
        dialog.current?.close();
      } catch {
        setError("No se pudo confirmar el cambio. Actualiza la página para revisar el rol.");
      }
    });
  }
  const normalize = (value: string) => value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase();
  const visible = members.filter(member =>
    normalize((member.nickname || "")+" "+member.fullName).includes(normalize(search.trim())) &&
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
    <p className="mb-3 text-sm text-violet-200">{admins.length}/4 administradores · Mínimo 1 activo</p>
    {admins.length>=4 && <p className="mb-3 text-xs text-amber-200">Cupos completos. Retira un permiso para asignar otro.</p>}
    <p role="status" className="mb-2 text-sm text-green-300">{notice}</p>
    <div className="space-y-2">
      {visible.map(member=>{
        const row = <span className="flex min-w-0 items-center gap-3">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-lime-300/10 font-black text-lime-200">
            {(member.nickname || "?").charAt(0).toUpperCase()}
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">{member.nickname || "Jugador"}{member.self ? " (tú)" : ""}</span>
            <span className="text-xs text-gray-400">{member.fullName && member.fullName+" · "}{member.position || "Sin posición"}</span>
          </span>
          <span className={`rounded-full border px-2 py-1 text-[10px] font-bold ${colors[member.role] || "border-white/10 text-gray-300"}`}>
            {labels[member.role] || member.role}
          </span>
          {member.editable && <ChevronDown size={16} className="shrink-0 text-gray-400"/>}
        </span>;
        return <div key={member.id+member.role} className="rounded-xl border border-white/10 bg-black/15 p-3">
          {member.editable
          ? <details>
              <summary className="cursor-pointer list-none">{row}</summary>
              <Editor member={member} manage={!member.self}/>
            </details>
          : row}
          {!member.self && member.active && ["admin","coach","player"].includes(member.role) && (
            member.role === "admin" && activeAdmins < 2
              ? <p className="mt-2 text-xs text-amber-200">Último administrador activo. Asigna otro antes de retirar este permiso.</p>
              : <button type="button" disabled={busy || (member.role!=="admin" && admins.length>=4)}
                className="mt-3 cursor-pointer disabled:cursor-default disabled:opacity-40 rounded-lg border border-violet-300/25 bg-violet-300/10 px-3 py-2 text-xs font-bold text-violet-200"
                onClick={()=>{setNotice("");setError("");setPreview(member);dialog.current?.showModal();}}>
                {member.role === "admin" ? "Retirar permiso de administrador" : "Asignar administrador"}
              </button>
          )}
          {!member.active && <p className="mt-2 text-xs text-gray-400">Cuenta pendiente de completar el registro.</p>}
        </div>;
      })}
      {!visible.length && <p className="rounded-xl border border-white/10 p-4 text-sm text-gray-400">No hay integrantes que coincidan.</p>}
    </div>
    <dialog ref={dialog} aria-labelledby="admin-title" aria-describedby="admin-description"
      onCancel={event=>{if (busy) event.preventDefault();}}
      onClose={()=>{setPreview(null);setError("");}}
      className="m-auto w-[min(92vw,400px)] rounded-2xl border border-white/15 bg-[#151b16] p-5 text-white backdrop:bg-black/70">
      {preview && <>
        <h3 id="admin-title" className="text-lg font-black">{revoking ? "Retirar permiso de administrador" : "Asignar administrador"}</h3>
        <p className="mt-3 break-words font-semibold">{preview.nickname || "Sin apodo"}</p>
        {preview.fullName && <p className="text-xs text-gray-400">{preview.fullName}</p>}
        <p className="my-3 text-sm font-bold">{labels[preview.role]} → {labels[nextRole]}</p>
        <p id="admin-description" className="text-sm leading-6 text-gray-300">
          {revoking ? "Perderá el acceso administrativo a este equipo y recuperará su rol de "+labels[nextRole]+"."
            : "Podrá gestionar integrantes, asignar y retirar permisos de administrador, editar el equipo, publicar en Vestuario y acceder al banco de fotos."}
          {" "}Su carta y sus estadísticas se conservarán.
        </p>
        {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
        <div className="mt-5 flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={()=>dialog.current?.close()}
            className="flex-1 cursor-pointer rounded-xl bg-white/10 px-3 py-3 text-sm font-bold">Cancelar</button>
          <button type="button" disabled={busy} onClick={confirmChange}
            className={"flex-1 cursor-pointer rounded-xl px-3 py-3 text-sm font-bold text-black disabled:opacity-60 "+(revoking?"bg-amber-300":"bg-[#8af276]")}>
            {busy ? "Guardando…" : revoking ? "Retirar permiso" : "Confirmar"}
          </button>
        </div>
      </>}
    </dialog>
  </div>;
}

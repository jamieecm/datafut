"use client";

import { useState, useTransition } from "react";
import { changeDuty } from "./actions";

type Player = { id: string; full_name: string; team_duty: string | null };
const labels: Record<string,string> = { captain:"Capitán", delegate:"Delegado", captain_delegate:"Capitán y Delegado", none:"Sin cargo" };

export default function TeamDuties({players}:{players:Player[]}) {
  const [id, select] = useState("");
  const [desired, choose] = useState("none");
  const [notice, setNotice] = useState("");
  const [busy, start] = useTransition();
  const selected = players.find(p=>p.id===id);
  const current = selected?.team_duty || "none";
  const captains = players.filter(p=>p.team_duty?.includes("captain")).length;
  const delegate = players.find(p=>p.team_duty?.includes("delegate"));
  const full = captains>=3 && !current.includes("captain");
  const occupied = !!delegate && delegate.id!==id;
  const captain = desired.includes("captain");
  const delegated = desired.includes("delegate");
  function toggle(c:boolean,d:boolean) {
    choose(c && d ? "captain_delegate" : c ? "captain" : d ? "delegate" : "none");
    setNotice("");
  }
  const field="mt-2 block w-full min-w-0 rounded-xl border border-white/10 bg-[#101610] p-3 text-sm text-white";
  function edit(value:string) {
    select(value);
    choose(players.find(p=>p.id===value)?.team_duty || "none");
    setNotice("");
  }
  function save() {
    if (!selected || busy || desired===current) return;
    if (!window.confirm(selected.full_name+" · "+labels[current]+" → "+labels[desired]+"\n¿Confirmar el cambio de cargo?")) return;
    setNotice("");
    start(async()=>{
      try {
        const error = await changeDuty(id,current,desired);
        setNotice(error || selected.full_name+" · "+labels[desired]);
      } catch { setNotice("No se pudo confirmar el cambio. Actualiza la página."); }
    });
  }
  return <>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 className="text-xl font-black">Cargos del equipo</h2>
      <span className="rounded-full bg-lime-300/10 px-3 py-1 text-xs font-bold text-lime-200">{captains}/3 capitanes · {delegate?1:0}/1 delegado</span>
    </div>
    <p className="mt-1 text-sm text-gray-400">Puedes marcar ambos cargos para la misma persona. Desmarca un cargo para retirarlo. Los cargos no otorgan permisos de administrador.</p>
    <div className="mt-3 flex flex-wrap gap-2">
      {players.filter(p=>p.team_duty).map(p=>
        <button key={p.id} type="button" disabled={busy} onClick={()=>edit(p.id)}
          className="cursor-pointer rounded-lg border border-lime-300/20 px-3 py-2 text-left text-xs">
          <span className="text-lime-200">{labels[p.team_duty!]}</span> · {p.full_name}
        </button>)}
    </div>
    <fieldset disabled={busy} className="mt-3 grid min-w-0 gap-3 text-xs text-gray-300 sm:grid-cols-[minmax(0,1fr)_13rem_auto] sm:items-end">
      <label className="min-w-0">Integrante
        <select className={field} value={id} onChange={e=>edit(e.target.value)}>
          <option value="">Selecciona integrante</option>
          {players.map(p=><option key={p.id} value={p.id}>{p.full_name}{p.team_duty?" · "+labels[p.team_duty]:""}</option>)}
        </select>
      </label>
      <div className="flex flex-wrap gap-4 py-2">
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="size-5 accent-[#8af276]" disabled={!selected || (full && !captain)}
            checked={captain} onChange={e=>toggle(e.target.checked,delegated)}/>Capitán
        </label>
        <label className="flex items-center gap-1.5">
          <input type="checkbox" className="size-5 accent-[#8af276]" disabled={!selected || (occupied && !delegated)}
            checked={delegated} onChange={e=>toggle(captain,e.target.checked)}/>Delegado
        </label>
      </div>
      <button type="button" onClick={save} disabled={!selected || current===desired || (full && captain) || (occupied && delegated)}
        className="cursor-pointer rounded-xl bg-[#8af276] px-4 py-3 font-bold text-[#081405] disabled:cursor-default disabled:opacity-40">
        {busy?"Guardando…":"Guardar cargos"}
      </button>
    </fieldset>
    {selected && occupied && <p className="mt-2 text-xs text-amber-200">Delegado actual: {delegate.full_name}. Retira ese cargo antes de asignarlo a otra persona.</p>}
    {full && <p className="mt-2 text-xs text-amber-200">Hay tres capitanes. Libera un cupo para nombrar a otro.</p>}
    <p role="status" className="mt-2 text-sm text-green-200">{notice}</p>
  </>;
}

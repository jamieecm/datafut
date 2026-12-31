"use client";

import {useState} from "react";
import {Award, CheckCircle2, Clock, Dumbbell, Footprints, HeartPulse, Layers, MessageCircle, Plus, Trophy, Users} from "lucide-react";
import {panel, primary, RefreshTraining} from "./training-ui";

type Row={name:string;mine:boolean;sessions:number;weekly:number;monthly_sessions:number;monthly:number;contribution:number};
export type Competition={monday:string;today:string;counts:number[];rows:Row[]};
const green="text-[#8af276]";
const muted="text-xs text-gray-400";
const missing=<p role="alert" className={panel}>No pudimos cargar la competencia. Inténtalo de nuevo.</p>;

export function Switcher({items,value,onChange}:{items:string[];value:number;onChange:(index:number)=>void}){
  return <div className="mb-4 flex rounded-2xl border border-white/10 bg-white/5 p-1">
    {items.map((label,i)=><button type="button" key={label} aria-pressed={i===value} onClick={()=>onChange(i)}
      className={"min-h-11 flex-1 cursor-pointer rounded-xl text-sm font-bold "+(i===value?"bg-[#8af276] text-black":"text-gray-300")}>{label}</button>)}
  </div>;
}

export function Ranking({data,card}:{data:Competition|null;card:string}){
  const [period,setPeriod]=useState(0);
  if(!data)return missing;
  const points=period?"monthly":"weekly", count=period?"monthly_sessions":"sessions";
  const rows=data.rows.filter(r=>r[count]).sort((a,b)=>b[points]-a[points]);
  const rank=(r:Row)=>rows.findIndex(other=>other[points]===r[points])+1;
  const me=rows.find(r=>r.mine);
  return <section className={panel+" space-y-4"}>
    <RefreshTraining/>
    <h2 className="text-xl font-black">Ranking de entrenamiento</h2>
    <Switcher items={["Semanal","Mensual"]} value={period} onChange={setPeriod}/>
    {me&&<div className="flex items-center gap-3 rounded-2xl border border-lime-300/25 bg-gradient-to-r from-green-900/50 to-green-950/30 p-4">
      <Trophy className="shrink-0 text-yellow-300"/>
      <div className="min-w-0 flex-1 break-words"><strong>{rank(me)}.º {me.name} (Tú)</strong><p className={muted}>{card}</p>
        <p className="text-xs">{me[count]} actividades aprobadas</p></div>
      <strong className={green+" text-xl"}>{me[points]} XP</strong>
    </div>}
    {rows.length?<table className="w-full text-right text-sm tabular-nums">
      <thead className={muted}><tr><th className="text-left">Jugador</th><th>Actividades</th><th>XP</th></tr></thead>
      <tbody>{rows.map((r,i)=><tr key={i} className={"border-t border-white/10 "+(r.mine?"bg-lime-300/10 font-bold":"")}>
        <td className="max-w-32 break-words py-4 text-left"><span className={"inline-block w-7 "+(["text-yellow-300","text-slate-300","text-orange-300"][rank(r)-1]||"")}>{rank(r)}.</span>{r.name}{r.mine?" (Tú)":""}</td>
        <td>{r[count]}</td><td className={green+" pl-4 font-bold"}>{r[points]}</td></tr>)}</tbody></table>:
      <p className={muted}>Aún no hay actividades aprobadas este período.</p>}
    <p className={muted}>Solo actividades aprobadas · Incluye bonos de misiones.</p>
  </section>;
}

export function Goal({data,admin,nickname,team}:{data:Competition|null;admin:boolean;nickname:string;team:string}){
  if(!data)return missing;
  const people=data.rows.filter(r=>r.contribution);
  const total=people.reduce((sum,r)=>sum+r.contribution,0);
  const mine=people.find(r=>r.mine)?.contribution||0;
  const days=5-Math.round((Date.parse(data.today)-Date.parse(data.monday))/86400000);
  const status=total>=50?"¡Objetivo cumplido!":days>0?"Faltan "+(50-total)+" entrenamientos":"Semana cerrada · Nueva meta el lunes";
  const message=team+" ⚽\n"+total+"/50 entrenamientos antes del sábado · "+people.length+" participantes.\n"+status;
  return <section className={panel+" space-y-4 lg:col-span-2"}>
    <RefreshTraining/>
    <div className="relative isolate overflow-hidden rounded-xl bg-gradient-to-br from-[#193921] to-black p-5">
      <svg aria-hidden viewBox="0 0 200 120" className="absolute -right-12 -top-4 -z-10 w-72 rotate-12 fill-none stroke-lime-200/20"><rect x="5" y="5" width="190" height="110"/><path d="M100 5V115M5 30H35V90H5M195 30H165V90H195"/><circle cx="100" cy="60" r="20"/></svg>
      <span className="rounded bg-[#8af276] px-2 py-1 text-xs font-black text-black">OBJETIVO COLECTIVO</span>
      <h2 className="my-4 max-w-xs text-2xl font-black">50 entrenamientos antes del sábado</h2>
      <strong className="text-3xl"><span className={green}>{total}</span> / 50</strong>
      <progress aria-label="Objetivo colectivo" className="my-3 block h-3 w-full overflow-hidden rounded-full accent-[#8af276]" max={50} value={Math.min(total,50)}/>
      <p className={green}>{status}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2 text-sm"><Users size={17}/>{people.length} participantes <Clock size={17}/>{days>0?days+" días restantes":"Finalizado"}</div>
    </div>
    <div className="grid grid-cols-2 gap-2 text-sm"><div className="break-words"><Dumbbell className={green}/>Tu aporte, {nickname}<p className={muted}>{mine} entrenamientos</p></div>
      <div><Award className="text-yellow-300"/>{total>=50&&mine?"¡Insignia obtenida!":"Recompensa"}<p className={muted}>Insignia de equipo · Semanal</p></div></div>
    <p className={muted}>De lunes a viernes · Solo actividades aprobadas.</p>
    {admin&&<a className="flex min-h-12 items-center justify-center gap-2 rounded-xl border border-lime-300/60 font-bold text-lime-300" target="_blank" rel="noopener noreferrer" href={"https://wa.me/?text="+encodeURIComponent(message)}><MessageCircle/>Compartir avance</a>}
  </section>;
}

const tasks=[
  ["Entrena con un compañero",1,30,Users],["Juega el partido oficial",1,40,Footprints],
  ["Completa 3 actividades",3,50,Dumbbell],["Haz cardio",1,20,HeartPulse],["Combina 2 disciplinas",2,30,Layers],
] as const;
export function Missions({data,xp,register,enabled}:{data:Competition|null;xp:number;register:()=>void;enabled:boolean}){
  if(!data)return missing;
  const done=tasks.filter(([,goal],i)=>data.counts[i]>=goal).length;
  return <section className="space-y-3">
    <h2 className="text-xl font-black">Misiones semanales</h2>
    <div className={panel+" flex items-center gap-4"}>
      <div className="shrink-0 rounded-full p-1" style={{background:"conic-gradient(#8af276 "+done*72+"deg,#29352c 0)"}}>
        <strong className="grid size-16 place-content-center rounded-full bg-[#101612] text-xl">{done}/5</strong></div>
      <div className="flex-1"><h3 className="font-bold">{done===5?"¡Semana perfecta!":"Semana perfecta"}</h3>
        <p className="text-sm">{xp} / 600 XP</p><progress className="h-2 w-full accent-[#8af276]" max={600} value={xp} aria-label="XP semanales"/></div>
    </div>
    {tasks.map(([name,target,bonus,Icon],i)=>{
      const count=Math.min(target,data.counts[i]),complete=count===target;
      return <div key={name} className={panel+" flex items-center gap-3 text-sm "+(complete?"border-lime-300/25 bg-green-950/40":"")}>
        {complete?<CheckCircle2 className={green+" shrink-0"}/>:<Icon className="shrink-0"/>}
        <div className="flex-1"><strong>{name}</strong><p className={muted}>{count}/{target}</p></div>
        <strong className={green}>+{bonus} XP</strong></div>;
    })}
    <p className={muted+" leading-5"}>De lunes a domingo. Solo cuentan aprobaciones. Los bonos son máximos y se ajustan al saldo disponible tras reservar los envíos pendientes. Revisa los XP acreditados en Historial.</p>
    {enabled&&<button className={primary} onClick={register}><Plus/>Registrar actividad</button>}
  </section>;
}

"use client";
import BirthdayCard from "./birthday-card";
import { useBirthdays } from "./use-birthdays";

import { useEffect, useState, useTransition, type ReactNode } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import leagueGoals from "./goles-liga-norte.json";
import PlayerCard from "@/src/components/player/player-card";
import { calculatePlayerRating } from "@/src/lib/player/rating";
import { matches, buildSquad, nextSaturday, type Player } from "./season";

const panel = "rounded-2xl border border-white/10 bg-white/[.03] p-5";
const heading = "mb-4 text-xs font-bold uppercase tracking-widest text-[#8af276]";
const controls = "rounded-lg px-3 py-2 text-xs font-semibold cursor-pointer hover:bg-white/10 aria-pressed:bg-[#8af276] aria-pressed:text-black";
const tabs = ["Resumen","Plantilla","Ranking","Calendario"];
const options = ["Asistiré","No asistiré","Por confirmar"];
const labels = ["Goles","Asistencias","MVP","Vallas invictas","Asistencia","Amarillas","OVR"];
const week = 7*86400000;
const date = (ms:number) => new Date(ms).toLocaleDateString("es-CL",{
  timeZone:"America/Santiago",weekday:"short",day:"numeric",month:"short"
});
function rating(p:Player) {
  return calculatePlayerRating(p.position,p.attributes);
}
function count(ids:number[],id:number) {
  return ids.filter(n=>n===id).length;
}
const goalsByName = new Map(Object.entries(leagueGoals));
const gf = matches.flatMap(m=>m.goals);
const ga = matches.reduce((n,m)=>n+m.against,0);

export default function TeamSections({goal,training,duties,photoBank,linkedName,squadNames,cards,venue,opponent,readOnly,player,nickname,account,children}:{
  duties?: Record<string,string>; photoBank?: ReactNode; linkedName?:string; squadNames?:string[]; cards?:Record<string, Player | null>;
  venue:string; opponent:string; readOnly:boolean;
  player:Player|null; nickname:string; account:string; children:ReactNode; goal:ReactNode; training:ReactNode;
}) {
  const birthdays = useBirthdays();
  const celebrates = (name:string) => birthdays.some(p => p.full_name === name);
  const router = useRouter();
  const [refreshing, startRefresh] = useTransition();
  const params = useSearchParams();
  const tab = Math.max(0, tabs.findIndex(t => t.toLowerCase() === params.get("seccion")));
  function select(index: number) {
    const url = new URL(window.location.href);
    if (index === 0) url.searchParams.delete("seccion");
    else url.searchParams.set("seccion", tabs[index].toLowerCase());
    window.history.replaceState(null, "", url);
  }
  const [selected,pick] = useState(14);
  const [expandedPlayer, expandPlayer] = useState<number | null>(null);
  const [metric,rank] = useState(0);
  const [now,tick] = useState(0);
  const [answer,respond] = useState(2);
  const [warning,warn] = useState(false);
  const next = now ? nextSaturday(new Date(now)) : 0;
  const key = next ? "sr-demo:"+account+":"+next : "";
  useEffect(()=>{
    const update=()=>tick(Date.now());
    update();
    const timer=setInterval(update,30000);
    return ()=>clearInterval(timer);
  },[]);
  useEffect(()=>{
    if(!key) return;
    const load = window.setTimeout(()=>{
    try {
      const value=localStorage.getItem(key);
      respond(value==="0"?0:value==="1"?1:2);
    } catch { warn(true); }
    },0);
    return ()=>window.clearTimeout(load);
  },[key]);
  const minutes=Math.ceil((next-now)/60000);
  const { members, memberNames, ownName } = buildSquad(linkedName,player,squadNames,cards);
  const ownId = ownName ? memberNames.indexOf(ownName) + 1 : undefined;
  const roster = members.map((p,i)=>{
    const id=i+1;
    const name = memberNames[i] || p?.name || nickname;
    const scores=[
      goalsByName.get(name) ?? 0,count(matches.flatMap(m=>m.assists),id),
      count(matches.map(m=>m.mvp),id),id===1?2:0,
      id<=10 || id===14 ? 100 : id===11?88:63,
      count(matches.map(m=>m.yellow),id),p?rating(p).overall:0
    ];
    return {id,p,name,scores};
  });
  const name=(id:number)=>roster[id-1]?.name ?? "—";
  const chosen=roster[selected-1] ?? (ownId ? roster[ownId-1] : undefined) ?? roster[0];
  function previewCard(row: (typeof roster)[number]) {
    const ratingData = row.p && rating(row.p);
    return <>
      {celebrates(row.name) ? <BirthdayCard name={row.name} player={row.p}/> : row.p && ratingData ?
        <PlayerCard nickname={row.p.name} position={row.p.position} avatarUrl={row.p.avatar}
          stats={{...ratingData.attributes,overall:ratingData.overall}} rarity={ratingData.rarity}/> :
        <p className="text-sm text-gray-400">La tarjeta de este jugador aún no está disponible. Intenta actualizar las tarjetas.</p>}
      <p className="mt-3 text-center text-sm text-gray-300">{row.scores[0]} goles · {row.scores[1]} asistencias · {row.scores[2]} MVP</p>
    </>;
  }
  const ranking=roster.filter(row=>row.scores[metric]>0).sort((a,b)=>b.scores[metric]-a.scores[metric]);
  const upcoming = <section className={panel}>
    <h2 className={heading}>Próximo partido</h2>
    <p className="text-lg font-black">ACADEMIA SR vs. {opponent}</p>
    <p className="my-2 text-sm">{next ? date(next) : "Sábado"} · 16:00 h · Chile</p>
    <p className="text-sm text-gray-400">{venue}</p>
    {next>0 && <p className="my-3 text-xl font-bold tabular-nums text-[#8af276]">Faltan {Math.floor(minutes/1440)} d {Math.floor(minutes/60)%24} h {minutes%60} min</p>}
    <details><summary className="cursor-pointer text-sm font-semibold">Citación y asistencia · {answer===2?"Pendiente":options[answer]}</summary>
      <p className="my-3 text-sm">15:15 h · Uniforme titular · {10+Number(answer===0)} de {roster.length} confirmados</p>
      <div className="flex flex-wrap gap-1">{options.map((o,i)=><button disabled={readOnly || !key} key={o} className={controls} aria-pressed={answer===i} onClick={()=>{
        respond(i);
        try {localStorage.setItem(key,String(i));warn(false);} catch {warn(true);}
      }}>{o}</button>)}</div>
      <p className="mt-2 text-xs text-gray-400">{readOnly?"Solo lectura":warning?"No se pudo guardar en este navegador.":"Tu respuesta solo se guarda en este navegador."}</p>
    </details>
  </section>;
  const history=<section className={panel}>
    <h2 className={heading}>Resultados · ACADEMIA SR</h2>
    {matches.map((m,i)=><details key={i} className="border-t border-white/10 py-3 text-sm">
      <summary className="cursor-pointer"><span className="mr-3 text-gray-400">F{i+1}</span>
        <strong className="mr-3 text-[#8af276]">{m.goals.length} – {m.against}</strong>{m.rival}</summary>
      <div className="mt-3 space-y-2 text-xs leading-5 text-gray-300">
        <p>{next?date(next-(8-i)*week):""} · MVP {name(m.mvp)} · Amarilla {name(m.yellow)}</p>
        {m.goals.map((id,j)=><p key={j}>Gol de {name(id)}{m.assists[j]?" · Asistencia de "+name(m.assists[j]):""}</p>)}
        <p>4-3-3 · Titulares {roster.filter(r=>r.id<=10 || r.id===14).map(r=>r.name).join(", ")}</p>
        <p>70′ · Entra {name(11)} por {name(10)}</p>
      </div>
    </details>).reverse().slice(0,tab===0?3:8)}
    {tab===0 && <button className={controls+" text-green-300"} onClick={()=>select(3)}>Calendario completo →</button>}
  </section>;
  return <>
    <nav aria-label="Secciones de Mi Equipo" className="flex flex-wrap gap-1 border-b border-white/10 pb-3">
      {tabs.map((t,i)=><button key={t} className={controls} aria-pressed={i===tab} onClick={()=>select(i)}>{t}</button>)}
    </nav>
    {tab===0 && <div className="grid items-start gap-4 lg:grid-cols-2">
      {goal}
      {upcoming}
      <section className={panel}><h2 className={heading}>Últimos 5 partidos</h2>
        <div className="flex gap-2">{matches.slice(-5).map((m,i)=>{
          const d=m.goals.length-m.against;
          return <span key={i} title={"vs. "+m.rival} className={"grid size-9 place-items-center rounded-full text-sm font-black "+(d>0?"bg-green-400/15 text-green-300":d===0?"bg-yellow-300/15 text-yellow-200":"bg-red-400/15 text-red-300")}>{d>0?"G":d===0?"E":"P"}</span>;
        })}</div>
        <p className="mt-4 text-sm">Temporada · 5 victorias · 2 empates · 1 derrota</p>
        <p className="mt-2 text-xs text-gray-400">{gf.length} a favor · {ga} en contra · +{gf.length-ga} diferencia · 70,8 % de rendimiento</p>
      </section>
      {children}{history}
    </div>}
    {tab===1 && photoBank}
    {tab===1 && <div className="grid items-start gap-5 md:grid-cols-[minmax(260px,330px)_1fr]">
      <div className="hidden w-full max-w-[330px] md:block" aria-live="polite">
        {previewCard(chosen)}
      </div>
      <section className="min-w-0 rounded-2xl border border-white/10 bg-white/[.03] p-3 sm:p-5"><div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className={heading+" mb-0"}>Plantilla · {roster.length} jugadores</h2>
        <button type="button" className={controls} disabled={refreshing} onClick={()=>startRefresh(()=>router.refresh())}>
          {refreshing ? "Actualizando…" : "Actualizar tarjetas"}
        </button>
      </div>
      <p className="mb-3 text-xs text-gray-400 md:hidden">Toca un jugador para ver su carta.</p>
        <div className="space-y-1 md:max-h-[470px] md:overflow-y-auto">{(ownId && roster[ownId-1] ? [roster[ownId-1],...roster.filter(row=>row.id!==ownId)] : roster).map(row=>{
          const {id,name,p,scores}=row;
          return <div key={id} className="min-w-0">
            <button type="button" onClick={()=>{pick(id); expandPlayer(current=>current===id?null:id);}} aria-pressed={selected===id} aria-expanded={expandedPlayer===id}
              className="flex min-h-14 w-full cursor-pointer items-center gap-2 rounded-xl border border-transparent px-2 py-2 text-left text-sm hover:bg-white/5 focus-visible:outline-2 focus-visible:outline-[#8af276] aria-pressed:border-green-400/20 aria-pressed:bg-green-400/10 aria-pressed:text-green-300 sm:gap-3">
              <span className="w-5 shrink-0 text-xs text-gray-400">{id}</span>
              <span className="w-9 shrink-0 text-xs font-bold text-[#8af276]">{p?.position || "—"}</span>
              <span className="min-w-0 flex-1 break-words font-semibold">{celebrates(name) && <span aria-label="Cumpleaños">🎂 </span>}{name}{id===ownId?" (tú)":""}{duties?.[name] && <small className="block font-normal text-lime-200">{duties[name]==="captain_delegate"?"Capitán y Delegado":duties[name]==="captain"?"Capitán":"Delegado"}</small>}
                <small className="block font-normal text-gray-400">{id===ownId?options[answer]:id<=10?"Disponible":id===11?"Baja":"Por confirmar"}</small>
              </span><b className="shrink-0 text-xs tabular-nums">{scores[6]||"—"} OVR</b>
              <span className="text-gray-400 md:hidden" aria-hidden="true">{expandedPlayer===id?"−":"+"}</span>
            </button>
            {expandedPlayer===id && <div className="mx-auto max-w-[330px] px-2 py-4 md:hidden">{previewCard(row)}</div>}
          </div>;
        })}</div>
      </section>
    </div>}
    {tab===2 && training}
    {tab===2 && <section className={panel}>
      <label className={heading}>Ranking interno
        <select className="ml-3 rounded-lg bg-[#16291a] p-2 text-white" value={metric} onChange={e=>rank(Number(e.target.value))}>
          {labels.map((l,i)=><option value={i} key={l}>{l}</option>)}
        </select>
      </label>
      {ranking.map(row=><button key={row.id} className="flex w-full cursor-pointer gap-4 border-b border-white/10 py-4 text-left text-sm hover:text-green-300"
        onClick={()=>{pick(row.id);select(1);}}>
        <span>{ranking.findIndex(r=>r.scores[metric]===row.scores[metric])+1}.</span>
        <span className="flex-1">{row.name}{row.id===ownId?" (tú)":""}</span>
        <strong>{row.scores[metric]}{metric===4?"%":""}</strong>
      </button>)}
    </section>}
    {tab===3 && <div className="grid items-start gap-4 lg:grid-cols-2"><div className="space-y-4">{upcoming}
      <section className={panel}><h2 className={heading}>Fecha 10 · {next?date(next+week):""}</h2>Atlético Valle vs. ACADEMIA SR · 16:00 h</section>
    </div>{history}</div>}
  </>;
}

"use client";

import {useState,type ReactNode} from "react";
import {CheckCircle2,ChevronsUp,Dumbbell,Flame,Footprints,Lock,Trophy,Zap} from "lucide-react";
import {Switcher} from "./competition";
import {panel} from "./training-ui";
import {TIERS,getPlayerRarity} from "@/src/lib/player/rating";

type RecordStats={sessions:number;disciplines:number;streak:number;growth:number;wins:number;place:number|null;points:number|null};
const badges=[
  ["Primer paso","Completa un entrenamiento","sessions",1,Footprints,"#4ade80"],
  ["Versátil","Entrena en dos categorías","disciplines",2,Zap,"#38bdf8"],
  ["En racha","Entrena cuatro semanas consecutivas","streak",4,Flame,"#fb6435"],
  ["Máquina","Completa diez entrenamientos","sessions",10,Dumbbell,"#d1a3ff"],
  ["MVP semanal","Termina la semana en primer lugar","wins",1,Trophy,"#ffcb48"],
  ["Evolución","Gana cinco puntos de OVR entrenando","growth",5,ChevronsUp,"#56e7d8"],
] as const;

function Medal({index,earned,small=false}:{index:number;earned:boolean;small?:boolean}){
  const [,,,,Icon,hue]=badges[index];
  const color=earned?hue:"#889498";
  const shape="polygon(50% 0,95% 17%,95% 65%,82% 82%,50% 100%,18% 82%,5% 65%,5% 17%)";
  return <div aria-hidden className={"relative grid shrink-0 place-items-center "+(small?"size-12":"size-20")}
    style={{filter:"drop-shadow(0 4px 10px "+color+"35)"}}>
    <div className="absolute inset-0" style={{clipPath:shape,background:"linear-gradient(135deg,white,"+color+" 34%,#252830 55%,white 75%,"+color+")"}}/>
    <div className="absolute inset-1 grid place-items-center" style={{clipPath:shape,background:"conic-gradient(from 25deg,#0b1119,"+color+"99,#080d12,"+color+"88,#0b1119)"}}>
      <Icon size={small?22:40} strokeWidth={2.4} color={earned?"#fff6c3":"#acb3b6"}/>
    </div>
  </div>;
}

export default function Achievements({children,data,name,position,overall}:{
  children:ReactNode;data:RecordStats|null;name:string;position:string;overall:number;
}){
  const [tab,select]=useState(0);
  const tier=TIERS.find(t=>t.code===getPlayerRarity(overall));
  const earned=badges.map(([, ,key,target])=>(data?.[key]??0)>=target);
  const amount=earned.filter(Boolean).length;
  return <>
    <Switcher items={["Progreso","Insignias","Logros"]} value={tab} onChange={select}/>
    {tab===0?children:!data?<p role="alert">No pudimos consultar tus logros. Inténtalo de nuevo.</p>:
      <div className="mx-auto max-w-2xl space-y-4">
        <div className={panel+" flex items-center justify-between gap-2 text-sm"}>
          <strong className="break-words">{name} · {position} · {overall} OVR</strong>
          <span className="rounded-lg bg-white/10 px-3 py-1 font-bold text-lime-200">{tier?.label}</span>
        </div>
        {tab===1?<><h2 className="flex justify-between text-xl font-black">Mis insignias <span>{amount} / {badges.length}</span></h2>
          <progress aria-label="Insignias desbloqueadas" className="block h-2 w-full accent-[#8af276]" max={badges.length} value={amount}/>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {badges.map(([label,goal],i)=><article key={label} className={panel+" relative flex flex-col items-center gap-2 text-center"}>
              {!earned[i]&&<Lock aria-label="Bloqueada" className="absolute right-3 top-3 text-gray-400" size={14}/>}
              <Medal index={i} earned={earned[i]}/><strong>{label}</strong>
              <p className="text-xs text-gray-400">{earned[i]?"Conseguida":goal}</p>
            </article>)}
          </div></>:<>
          {[false,true].map(done=><section key={String(done)} className="space-y-3">
            <h2 className="text-xl font-black">{done?"Conseguidos":"Próximos logros"}</h2>
            {(!done&&amount===badges.length||done&&!amount)&&<p className="text-sm text-gray-400">{done?"Tu primera actividad aprobada desbloquea Primer paso.":"¡Completaste la colección!"}</p>}
            {badges.map(([label,goal,key,target],i)=>earned[i]===done&&<article key={label} className={panel+" flex items-center gap-3"}>
              <Medal small index={i} earned={done}/>
              <div className="min-w-0 flex-1"><strong>{label}</strong><p className="text-xs text-gray-300">{goal}</p>
                {!done&&(key==="wins"?<p className="mt-2 text-sm font-bold text-lime-300">{data.place?"Vas "+data.place+".º · "+data.points+" XP":"Sin posición esta semana"}</p>:
                  <div className="mt-2 flex items-center gap-3 text-xs"><progress aria-label={label} className="h-2 min-w-0 flex-1 accent-[#8af276]" max={target} value={data[key]}/>{data[key]} / {target}</div>)}
              </div>{done&&<CheckCircle2 className="shrink-0 text-lime-300"/>}
            </article>)}
          </section>)}
          <p className="text-xs text-gray-400">Se conserva tu mejor racha. El MVP se decide al cerrar el domingo en Chile con los XP aprobados hasta ese momento. Los líderes empatados comparten el logro.</p>
        </>}
      </div>}
  </>;
}

"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Expand, X } from "lucide-react";
import { createClient } from "@/src/lib/supabase/client";

export const bucket = "training-evidence";
export const names = ["Ritmo","Tiro","Pase","Regate","Defensa","Físico"];
export const short = ["RIT","TIR","PAS","REG","DEF","FIS"];
export const panel = "rounded-2xl border border-white/10 bg-[#101612] p-4 sm:p-5";
export const field = "mt-1 block min-w-0 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-base text-white";
export const primary = "flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#8af276] px-3 py-3 font-bold text-[#071506] disabled:cursor-default disabled:opacity-50";
export const secondary = "flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/20 px-3 py-2 text-sm font-semibold disabled:opacity-50";
export type Activity = {
  paired:boolean; official:boolean; bonuses:number[];
  id:string; title:string; code:string; activity_date:string; minutes:number;
  status:"pending"|"approved"|"rejected"; reason:string|null; evidence:string;
  player_name:string; player_id:string; rewards:number[]; total:number; gains:number[]|null;
};
export function Rewards({values}:{values:number[]}) {
  return <div className="flex flex-wrap gap-2">{values.map((v,i)=>v>0 &&
    <span key={short[i]} className="rounded-lg border border-lime-300/20 bg-lime-300/5 px-3 py-2 text-xs font-bold text-lime-200">{short[i]} +{v}</span>)}</div>;
}
export function dateLabel(date:string) {
  return new Date(date+"T12:00:00Z").toLocaleDateString("es-CL",{day:"numeric",month:"short",year:"numeric",timeZone:"America/Santiago"});
}
export function Evidence({src}:{src:string}) {
  const ref=useRef<HTMLDialogElement>(null);
  return <>
    <button type="button" className="relative block w-full cursor-zoom-in" aria-label="Ampliar evidencia" onClick={()=>ref.current?.showModal()}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Evidencia de la actividad" className="h-44 w-full rounded-xl object-cover"/>
      <Expand className="absolute right-2 top-2 rounded-lg bg-black/70 p-1" size={30}/>
    </button>
    <dialog ref={ref} aria-label="Evidencia ampliada" className="m-auto rounded-xl bg-black text-white backdrop:bg-black/85">
      <button type="button" className="absolute right-2 top-2 rounded-full bg-black/80 p-2" aria-label="Cerrar evidencia" onClick={()=>ref.current?.close()}><X/></button>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Evidencia completa" className="max-h-[85dvh] max-w-[92vw] object-contain"/>
    </dialog>
  </>;
}
export function PrivateEvidence({path}:{path:string}) {
  const [src,set]=useState("");
  useEffect(()=>{
    let alive=true,url="";
    void createClient().storage.from(bucket).download(path).then(({data})=>{
      if(!alive) return;
      if(data) url=URL.createObjectURL(data);
      set(url || "error");
    });
    return ()=>{alive=false;if(url) URL.revokeObjectURL(url);};
  },[path]);
  if(!src || src==="error") return <p>{src?"No se pudo cargar la evidencia.":"Cargando evidencia…"}</p>;
  return <Evidence src={src}/>;
}
export function RefreshTraining() {
  const router=useRouter();
  useEffect(()=>{
    function refresh(){if(!document.hidden)router.refresh();}
    window.addEventListener("focus",refresh);
    const interval=window.setInterval(refresh,60000);
    return ()=>{window.removeEventListener("focus",refresh);window.clearInterval(interval);};
  },[router]);
  return null;
}

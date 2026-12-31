"use client";

import {useEffect,useRef,type ReactNode} from "react";
import {TIERS,getPlayerRarity} from "@/src/lib/player/rating";

type Promotion={id:string;previous_ovr:number;earned_ovr:number};
const tier=(n:number)=>TIERS.find(t=>t.code===getPlayerRarity(n))!;
export default function Evolution({promotion,overall,children}:{promotion:Promotion|null;overall:number;children:ReactNode}){
  const dialog=useRef<HTMLDialogElement>(null);
  const key=promotion?"datafut:ascenso:"+promotion.id:"";
  const active=promotion&&tier(overall)===tier(promotion.earned_ovr);
  useEffect(()=>{
    const node=dialog.current;
    if(!node||!active)return;
    try{if(localStorage.getItem(key))return;}catch{}
    if(!node.open)node.showModal();
    if(!window.matchMedia("(prefers-reduced-motion: reduce)").matches){
      node.animate([{opacity:0,transform:"translateY(18px) scale(.9)"},{opacity:1,transform:"none"}],{duration:550,easing:"ease-out"});
    }
  },[active,key]);
  if(!active)return children;
  const next=tier(overall);
  const color={BRONZE:"#96522a",SILVER:"#667688",GOLD:"#997029",ELITE:"#7724a7",DIAMOND:"#057ea2",LEGEND:"#ab4229"}[next.code];
  return <>
    {children}
    <dialog ref={dialog} aria-labelledby="promotion-title" onClose={()=>{try{localStorage.setItem(key,"1");}catch{}}}
      className="m-auto max-h-[96dvh] w-[min(94vw,420px)] overflow-auto rounded-3xl border border-white/15 p-5 text-center text-white backdrop:bg-black/85"
      style={{background:"radial-gradient(ellipse at center,"+color+",#080c09 73%)"}}>
      <h2 id="promotion-title" className="text-3xl font-black">¡Subiste a {next.label}!</h2>
      <p className="mt-2 text-sm">{promotion.previous_ovr} OVR · {tier(promotion.previous_ovr).label} → {promotion.earned_ovr} OVR · {next.label}</p>
      <div className="mx-auto max-w-[min(300px,36dvh)]">{children}</div>
      <button type="button" className="mt-4 min-h-12 w-full rounded-xl bg-[#8af276] font-bold text-black" onClick={()=>dialog.current?.close()}>Volver a mi carta</button>
    </dialog>
  </>;
}

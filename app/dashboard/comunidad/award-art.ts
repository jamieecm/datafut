import { useEffect, useState } from "react";
import type { Award } from "./model";

const looks = {
  mvp: ["MVP SEMANAL", "#ffd36b", "#00604c", "🏆"],
  streak: ["EN RACHA", "#ffad54", "#92340a", "🔥"],
  machine: ["MÁQUINA", "#c7f4ff", "#126494", "💪"],
  growth: ["EVOLUCIÓN", "#70ffcc", "#006352", "🚀"],
  tier: ["NUEVA CATEGORÍA", "#eccaff", "#6717ac", "💎"],
  team: ["OBJETIVO CUMPLIDO", "#a8f979", "#116738", "⚽"],
};

async function image(src: string | null) {
  if (!src) return null;
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.referrerPolicy = "no-referrer";
  img.src = src;
  try { await img.decode(); return img; } catch { return null; }
}

export async function poster(award: Award, team: string) {
  const [title,accent,field,icon] = looks[award.kind];
  const avatar = award.avatar;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const [portrait,crest] = await Promise.all([
    image(base && avatar?.startsWith(base + "/storage/v1/object/public/player-avatars/") ? avatar : null),
    image(team === "ACADEMIA SR" ? "/escudo-academia.png" : null),
  ]);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 1080;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw Error("canvas");
  const glow = ctx.createRadialGradient(540,520,40,540,520,650);
  glow.addColorStop(0,field); glow.addColorStop(1,"#030b0b");
  ctx.fillStyle=glow; ctx.fillRect(0,0,1080,1080);
  ctx.strokeStyle=accent; ctx.lineWidth=4; ctx.strokeRect(22,22,1036,1036);
  // Stadium beams and floodlights.
  for(const side of [0,1080]){
    ctx.save(); ctx.translate(side,0); if(side)ctx.scale(-1,1);
    const beam=ctx.createLinearGradient(30,320,680,850);
    beam.addColorStop(0,"#ffffff38");beam.addColorStop(1,"#ffffff00");
    ctx.fillStyle=beam;ctx.beginPath();ctx.moveTo(25,300);ctx.lineTo(970,760);
    ctx.lineTo(530,960);ctx.lineTo(25,360);ctx.fill();
    ctx.fillStyle="#fff";ctx.shadowBlur=18;ctx.shadowColor="white";
    for(let i=0;i<10;i++)ctx.fillRect(35+i*19,310+i*9,12,17);
    ctx.restore();
  }
  const line = (text:string,y:number,size:number,color:string,italic=false) => {
    ctx.save();ctx.textAlign="center";ctx.fillStyle=color;
    ctx.font=(italic?"italic ":"")+"900 "+size+"px Arial, sans-serif";
    ctx.shadowColor="#001209";ctx.shadowBlur=12;
    ctx.fillText(text,540,y,940);ctx.restore();
  };
  line(team.toUpperCase(),89,38,"white");
  line(title,220,106,accent,true);
  if(portrait){
    ctx.save();ctx.beginPath();ctx.arc(540,515,246,0,2*Math.PI);
    ctx.strokeStyle=accent;ctx.lineWidth=11;ctx.stroke();ctx.clip();
    const size=Math.min(portrait.width,portrait.height);
    ctx.drawImage(portrait,(portrait.width-size)/2,0,size,size,294,269,492,492);
    ctx.restore();
    if(crest)ctx.drawImage(crest,91,484,140,140);
    ctx.font="124px sans-serif";ctx.fillText(icon,834,604);
  }else if(crest){
    ctx.drawImage(crest,326,304,428,428);
  }else line(icon,610,260,accent);
  line(award.name.toUpperCase(),863,104,"white",true);
  line(award.detail.toUpperCase(),952,56,accent);
  const foot=award.week?"SEMANA DEL "+award.week.split("-").reverse().join("/"): "DATAFUT";
  line(foot,1020,31,"#d3e8de");
  return canvas.toDataURL("image/jpeg",0.91);
}

export function useAwardArt(award: Award | undefined, team: string) {
  const key=JSON.stringify(award);
  const [result,set]=useState<{key:string;url:string}>();
  useEffect(()=>{
    if(!key)return;
    let active=true;
    poster(JSON.parse(key),team).then(url=>{if(active)set({key,url});})
      .catch(()=>{if(active)set({key,url:"error"});});
    return ()=>{active=false;};
  },[key,team]);
  return result?.key===key?result?.url:undefined;
}

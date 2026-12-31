"use client";

import { Missions, Switcher, type Competition } from "./competition";
import { useRef, useState } from "react";
import { Camera, ImagePlus, LockKeyhole, Send, CheckCircle2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";
import { compress } from "@/app/dashboard/comunidad/compress";
import { type Activity, bucket, dateLabel, Evidence, field, panel, primary, secondary, RefreshTraining, Rewards } from "./training-ui";

type Item={code:string;category:string;title:string;minimum_minutes:number;rewards:number[]};
const errors:Record<string,string>={
  daily:"Ya registraste dos actividades para ese día.",
  weekly:"Esta actividad supera los 600 XP de esa semana.",
  duplicate:"Ya enviaste ese desafío para esa fecha o usaste la misma evidencia.",
  forbidden:"Necesitas una cuenta de jugador con equipo y estadísticas.",
  invalid:"Revisa la fecha y la duración de tu actividad.",
  proof:"No se pudo comprobar la foto. Inténtalo con otra imagen.",
};
const statuses={pending:"Pendiente",approved:"Aprobado",rejected:"Rechazado"};
export default function ChallengeBoard({competition,catalog,entries,today,playerId,enabled}:{
  competition:Competition|null; catalog:Item[];entries:Activity[];today:string;playerId:string;enabled:boolean;
}) {
  const [tab,setTab]=useState(1);
  const [paired,setPaired]=useState(false);
  const [official,setOfficial]=useState(false);
  const [code,pick]=useState(catalog[0].code);
  const item=catalog.find(c=>c.code===code) || catalog[0];
  const [day,setDay]=useState(today);
  const [minutes,duration]=useState("60");
  const [photo,setPhoto]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,fail]=useState("");
  const [message,notify]=useState("");
  const camera=useRef<HTMLInputElement>(null);
  const gallery=useRef<HTMLInputElement>(null);
  const router=useRouter();
  const start=new Date((day || today)+"T12:00:00Z");
  start.setUTCDate(start.getUTCDate()-(start.getUTCDay()+6)%7);
  const active=entries.filter(e=>e.status!=="rejected");
  const week=active.filter(e=>{
    const delta=Date.parse(e.activity_date+"T12:00:00Z")-start.getTime();
    return delta>=0 && delta<7*86400000;
  });
  const sum=(rows:Activity[])=>rows.reduce((n,r)=>n+r.total,0);
  const pending=sum(week.filter(e=>e.status==="pending"));
  const points=item.rewards.reduce((a,b)=>a+b,0);
  const same=active.filter(e=>e.activity_date===day);
  const blocked=same.some(e=>e.code===item.code)?errors.duplicate:same.length>=2?errors.daily:sum(week)+points>600?errors.weekly:"";
  async function select(e:React.ChangeEvent<HTMLInputElement>){
    const f=e.target.files?.[0];e.target.value="";
    if(!f)return;
    setBusy(true);fail("");notify("");setPhoto("");
    try{setPhoto(await compress(f));}
    catch{fail("Usa una fotografía o captura compatible de hasta 24 MB.");}
    finally{setBusy(false);}
  }
  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!enabled||busy||blocked||!photo)return;
    setBusy(true);fail("");notify("");
    const client=createClient();
    const storage=client.storage.from(bucket);
    try{
      const path=playerId+"/"+crypto.randomUUID()+".jpg";
      const blob=await (await fetch(photo)).blob();
      const upload=await storage.upload(path,blob,{contentType:"image/jpeg",cacheControl:"0"});
      if(upload.error){fail("No se pudo subir la evidencia. Revisa tu conexión.");return;}
      const result=await client.rpc("submit_session",{paired,official:official&&item.code==="eleven",activity:item.code,played:day,duration:Number(minutes),photo:path});
      if(result.error){
        await storage.remove([path]);
        fail(errors[result.error.message] || "No se confirmó el envío. Revisa tu historial antes de reintentar.");
        return;
      }
      setPaired(false);setOfficial(false);setPhoto("");notify(item.title+" enviada a revisión. Los XP se acreditarán cuando se apruebe.");
    }catch{fail("No se pudo confirmar el envío. Revisa tu historial.");}
    finally{setBusy(false);router.refresh();}
  }
  const approved=sum(entries.filter(e=>e.status==="approved"&&competition&&e.activity_date>=competition.monday));
  return <div className="mx-auto max-w-2xl">
    <Switcher items={["Registrar","Misiones","Historial"]} value={tab} onChange={setTab}/>
    {tab===1&&<Missions data={competition} xp={approved} enabled={enabled} register={()=>{setDay(today);setTab(0);}}/>}
    <RefreshTraining/>
    <form hidden={tab!==0} onSubmit={submit} className={panel}>
      {!enabled && <p className="mb-3 text-amber-200">Solo lectura. Se necesita un perfil de jugador o administrador con equipo.</p>}
      <fieldset disabled={!enabled||busy} className="min-w-0 space-y-4 text-sm font-semibold">
        <label className="block">Categoría
          <select className={field} value={item.category} onChange={e=>pick(catalog.find(c=>c.category===e.target.value)!.code)}>
            {[...new Set(catalog.map(c=>c.category))].map(c=><option key={c}>{c}</option>)}
          </select>
        </label>
        <label className="block">Desafío
          <select className={field+" border-lime-300/50"} value={item.code} onChange={e=>pick(e.target.value)}>
            {catalog.filter(c=>c.category===item.category).map(c=><option key={c.code} value={c.code}>{c.title}</option>)}
          </select>
        </label>
        <div className="grid grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] gap-3">
          <label className="min-w-0">Fecha<input required className={field} type="date" max={today} value={day} onChange={e=>setDay(e.target.value)}/></label>
          <label>Minutos<input required className={field} type="number" min={item.minimum_minutes} max={1440} value={minutes} onChange={e=>duration(e.target.value)}/></label>
        </div>
        <label className="flex min-h-10 items-center gap-3"><input type="checkbox" checked={paired} onChange={e=>setPaired(e.target.checked)}/>Entrené con un compañero del equipo</label>
        {item.code==="eleven"&&<label className="flex min-h-10 items-center gap-3"><input type="checkbox" checked={official} onChange={e=>setOfficial(e.target.checked)}/>Jugué el partido oficial</label>}
        <p>Evidencia</p>
        {(paired||(item.code==="eleven"&&official))&&<p className="text-xs text-gray-300">Incluye la participación en la evidencia para que la valide un administrador.</p>}
        {photo && <Evidence src={photo}/>}
        <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={select}/>
        <input hidden ref={gallery} type="file" accept="image/*" onChange={select}/>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" className={secondary} onClick={()=>camera.current?.click()}><Camera size={17}/>Cámara</button>
          <button type="button" className={secondary} onClick={()=>gallery.current?.click()}><ImagePlus size={17}/>Galería</button>
        </div>
        <p className="flex items-center gap-2 text-xs font-normal text-gray-400"><LockKeyhole size={15}/>Solo tú y los administradores de tu equipo</p>
        <p>XP por aprobar · {points} XP</p><Rewards values={item.rewards}/>
        <p className="text-xs font-normal leading-5 text-gray-300">Semana del {dateLabel(start.toISOString().slice(0,10))} · {sum(week)-pending} XP aprobados · {pending} pendientes<br/>Máximo 600 XP semanales y 2 actividades al día. Los atributos en 99 no acumulan más XP.</p>
        {blocked && <p className="text-amber-200">{blocked}</p>}
        <button className={primary} disabled={!photo||!!blocked||busy}><Send size={17}/>{busy?"Procesando…":"Enviar a revisión"}</button>
      </fieldset>
      {error && <p role="alert" className="mt-3 text-sm text-red-300">{error}</p>}
      {message && <p role="status" className="mt-3 text-sm text-green-300">{message}</p>}
    </form>
    <section hidden={tab!==2} className={panel}>
      <h2 className="text-lg font-bold">Mis actividades</h2>
      {!entries.length && <p className="mt-3 text-sm text-gray-400">Aquí verás el estado de cada envío.</p>}
      {entries.map(e=><article key={e.id} className="space-y-2 border-b border-white/10 py-4 text-sm">
        <div className="flex flex-wrap justify-between gap-2"><strong>{e.title}</strong><span className={e.status==="approved"?"text-green-300":e.status==="pending"?"text-amber-200":"text-red-300"}>{e.status==="approved"&&<CheckCircle2 size={14} className="mr-1 inline"/>}{statuses[e.status]}</span></div>
        <p className="text-xs text-gray-400">{dateLabel(e.activity_date)} · {e.minutes} min · {e.status==="rejected"?0:e.total} XP</p>
        {e.bonuses?.some(v=>v>0)&&<p className="text-xs text-lime-300">Incluye {e.bonuses.reduce((a,b)=>a+b,0)} XP de misiones</p>}
        {e.reason?<p className="break-words">{e.reason}</p>:<Rewards values={e.rewards}/>}
      </article>)}
    </section>
  </div>;
}

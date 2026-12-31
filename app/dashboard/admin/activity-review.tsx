"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, X } from "lucide-react";
import { createClient } from "@/src/lib/supabase/client";
import { type Activity, dateLabel, field, names, panel, primary, secondary, PrivateEvidence, RefreshTraining } from "@/src/components/dashboard/training-ui";

export default function ActivityReview({entries,admin}:{entries:Activity[]|null;admin:string}) {
  const [id,pick]=useState("");
  const [reason,setReason]=useState("");
  const [reject,setReject]=useState(false);
  const [busy,setBusy]=useState(false);
  const [message,notice]=useState("");
  const router=useRouter();
  function open(value:string) {
    pick(value);setReason("");setReject(false);
  }
  async function review(entry:Activity,approved:boolean) {
    if(busy||entry.player_id===admin)return;
    if(approved&&!window.confirm("¿Aprobar "+entry.title+" de "+entry.player_name+" y acreditar "+entry.total+" XP base más los bonos disponibles?"))return;
    setBusy(true);notice("");
    try {
      const {error}=await createClient().rpc("training_review",{entry:entry.id,approve:approved,note:approved?"":reason.trim()});
      if(error){
        notice(error.message==="reviewed"?"Esta solicitud ya fue revisada.":"No se pudo procesar la solicitud. Revisa los datos y tus permisos.");
        return;
      }
      notice(approved?"Actividad aprobada · "+entry.total+" XP base más los bonos aplicables":"Actividad rechazada con motivo.");
      open("");
    }catch{notice("No se pudo confirmar la revisión. Actualiza la página.");}
    finally{setBusy(false);router.refresh();}
  }
  return <section className={panel}>
    <RefreshTraining/>
    <h2 className="text-xl font-black">Actividades pendientes {entries && <span className="text-lime-200">· {entries.length}</span>}</h2>
    <p className="mt-2 text-sm text-gray-400">{!entries?"No se pudo consultar la bandeja.":entries.length?"Revisa la evidencia antes de aprobar los XP.":"No hay actividades pendientes."}</p>
    <p role="status" className="my-2 text-sm text-lime-200">{message}</p>
    {entries?.map(entry=><article key={entry.id} className="border-t border-white/10 py-3">
      <button type="button" disabled={busy} className="flex w-full cursor-pointer flex-wrap items-center justify-between gap-3 text-left" aria-expanded={id===entry.id}
        onClick={()=>open(id===entry.id?"":entry.id)}>
        <span><strong>{entry.player_name}</strong><span className="block text-sm">{entry.title}</span>
          <span className="text-xs text-gray-400">{dateLabel(entry.activity_date)} · {entry.minutes} min</span></span>
        <span className="rounded-full border border-amber-300/30 px-3 py-1 text-xs text-amber-200">{id===entry.id?"Cerrar":"Revisar"} · {entry.total} XP</span>
      </button>
      {id===entry.id && <div className="mx-auto mt-4 max-w-lg space-y-3">
        <PrivateEvidence path={entry.evidence}/>
        {entry.paired&&<p className="text-lime-200">Verifica el entrenamiento con un compañero.</p>}
        {entry.official&&<p className="text-lime-200">Verifica la participación en el partido oficial.</p>}
        {entry.rewards.map((v,i)=>v>0&&<p key={i} className="flex justify-between text-sm">{names[i]}<strong className="text-lime-200">+{v} XP</strong></p>)}
        {entry.player_id===admin?<p className="text-sm text-amber-200">Otro administrador debe revisar tu actividad.</p>:
          <fieldset disabled={busy} className="space-y-2">
            {reject?<><label>Motivo del rechazo<textarea className={field} maxLength={400} value={reason} onChange={e=>setReason(e.target.value)}/></label>
              <button className={secondary+" w-full text-red-300"} disabled={!reason.trim()} onClick={()=>review(entry,false)}>Confirmar rechazo</button>
              <button className={secondary+" w-full"} onClick={()=>setReject(false)}>Cancelar</button></>:
            <><button className={primary} onClick={()=>review(entry,true)}><Check size={18}/>Aprobar · {entry.total} XP</button>
              <button className={secondary+" w-full"} onClick={()=>setReject(true)}><X size={18}/>Rechazar</button></>}
          </fieldset>}
      </div>}
    </article>)}
  </section>;
}

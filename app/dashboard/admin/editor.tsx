"use client";
import { useActionState } from "react";
import { PLAYER_POSITIONS, getPlayerPositionName } from "@/src/lib/player/rating";
import { saveDetails } from "./actions";

type Member = {id:string;nickname:string;position:string;role:string};
type Props = { member: Member; manage:boolean } | { venue:string; opponent:string };
const field="mt-2 block w-full rounded-xl border border-white/10 bg-[#101610] p-3 text-sm text-white";
export default function Editor(props:Props) {
  const [status,action,busy] = useActionState(saveDetails,"");
  return <form action={action} className="grid gap-4 py-4 text-xs text-gray-300 sm:grid-cols-2">
    {"member" in props ? <>
      <input type="hidden" name="id" value={props.member.id}/>
      <label>Apodo<input name="nickname" className={field} required maxLength={30} defaultValue={props.member.nickname}/></label>
      <label>Posición principal<select className={field} name="position" required defaultValue={props.member.position || ""}>
        <option value="">Selecciona posición</option>
        {PLAYER_POSITIONS.map(p=><option key={p} value={p}>{getPlayerPositionName(p)}</option>)}
      </select></label>
      {props.manage && <label>Rol<select className={field} name="role" defaultValue={props.member.role}>
        <option value="player">Jugador</option><option value="coach">DT</option>
      </select></label>}
    </> : <>
      <input type="hidden" name="kind" value="team"/>
      <label>Próximo rival<input className={field} name="opponent" required maxLength={60} defaultValue={props.opponent}/></label>
      <label>Cancha<input className={field} name="venue" required maxLength={90} defaultValue={props.venue}/></label>
    </>}
    <div className="flex items-center gap-4 sm:col-span-2">
      <button disabled={busy} className="cursor-pointer rounded-xl bg-[#8af276] px-4 py-3 font-bold text-[#081405]">{busy?"Guardando…":"Guardar cambios"}</button>
      <span role="status">{status}</span>
    </div>
  </form>;
}

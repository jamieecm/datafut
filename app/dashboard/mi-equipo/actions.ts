"use server";

import { revalidatePath } from "next/cache";
import { loadAcademy } from "./academy";

export async function selectAcademy(): Promise<string> {
  const { supabase, user, membership, team, problem } = await loadAcademy();
  if (problem || !team || !membership) return problem || "Equipo no disponible.";
  if (!membership.team_id) {
    const { error } = await supabase.rpc("join_team_for_current_user", {
      p_slug: team.slug, p_role: membership.role,
    });
    if (error) return "No se pudo completar la inscripción en ACADEMIA SR. Vuelve a intentarlo.";
    const saved = await supabase.from("profiles").select("team_id").eq("id", user.id).single();
    if (saved.data?.team_id !== team.id) return "No se pudo verificar tu inscripción. Recarga la página.";
  }
  const { error } = await supabase.auth.updateUser({ data: { sr_team_selected: team.id } });
  if (error) return "Ya perteneces al equipo. Vuelve a intentarlo para guardar tu selección.";
  revalidatePath("/dashboard/mi-equipo");
  return "";
}

export async function processLink(action:"request"|"cancel"|"approve"|"reject", id:string): Promise<string> {
  const {supabase,profile,confirmed,problem}=await loadAcademy();
  const messages = {request:"Solicitud enviada.",cancel:"Solicitud cancelada.",approve:"Ficha vinculada.",reject:"Solicitud rechazada."};
  if(!confirmed||problem||!["admin","player"].includes(profile.role)||!Object.hasOwn(messages,action)||
    (["approve","reject"].includes(action)&&profile.role!=="admin"))return "Acción no permitida.";
  const {error}=await supabase.rpc("process_player_link",{p_action:action,p_id:id});
  revalidatePath("/dashboard/mi-equipo");
  if(error)return error.code==="23505"?"Ya existe una solicitud o vinculación.":"No se pudo completar la operación. Verifica que la ficha siga disponible.";
  return messages[action];
}

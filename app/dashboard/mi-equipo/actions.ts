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

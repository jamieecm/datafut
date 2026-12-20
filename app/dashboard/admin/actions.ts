"use server";

import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { access } from "@/src/lib/access";
import { isPlayerPosition } from "@/src/lib/player/rating";
import { revalidatePath } from "next/cache";

export async function saveDetails(_: string, form: FormData) {
  const { user, profile, supabase } = await getAuthenticatedPlayer();
  const rights = access(profile.role);
  const denied = "No tienes permiso para cambiar estos datos.";
  const failed = "No se pudo guardar. Actualiza la página y vuelve a intentarlo.";
  const value = (key:string) => String(form.get(key) ?? "").trim();
  if (value("kind") === "team") {
    if (!rights.admin || !profile.team_id) return denied;
    const venue = value("venue"), opponent = value("opponent");
    if (!venue || !opponent || venue.length>90 || opponent.length>60) return "Revisa la cancha y el rival.";
    const result = await supabase.from("teams").update({match_venue:venue,match_opponent:opponent})
      .eq("id",profile.team_id).select("id").single();
    if (result.error) return failed;
  } else {
    const id = value("id");
    if (!rights.profile || (!rights.admin && user.id !== id)) return denied;
    const nickname = value("nickname"), position = value("position");
    if (!nickname || nickname.length>30 || !isPlayerPosition(position)) return "Revisa el apodo y la posición.";
    const { data: target } = await supabase.from("profiles").select("role,team_id,secondary_positions")
      .eq("id",id).single();
    if (!target || (id !== user.id && (!profile.team_id || target.team_id !== profile.team_id ||
      !["player","coach"].includes(target.role)))) return denied;
    const changes: Record<string,unknown> = {nickname,position};
    if (target.secondary_positions?.includes(position)) {
      changes.secondary_positions = target.secondary_positions.filter((item:string)=>item!==position);
    }
    if (form.has("role")) {
      const role = value("role");
      if (!rights.admin || id===user.id || !["player","coach"].includes(role)) return denied;
      changes.role = role;
    }
    const result = await supabase.from("profiles").update(changes).eq("id",id)
      .eq("role",target.role).select("id").single();
    if (result.error) return failed;
  }
  revalidatePath("/dashboard","layout");
  return "Cambios guardados.";
}

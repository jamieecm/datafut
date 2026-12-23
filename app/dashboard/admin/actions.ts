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

export async function changeAdmin(id: string, expected: string, next: string) {
  const { user, profile, supabase } = await getAuthenticatedPlayer();
  const denied = "No tienes permiso para realizar este cambio.";
  const roles = ["player", "coach"];
  const valid = next === "admin" ? roles.includes(expected) :
    expected === "admin" && roles.includes(next);
  if (!valid || !profile.team_id || !access(profile.role).admin || user.id === id ||
      typeof id !== "string" || !/^[0-9a-f-]{36}$/i.test(id)) return denied;

  const { data, error } = await supabase.rpc("change_team_admin", {
    member_id: id, expected_role: expected, requested_role: next,
  });
  if (error) {
    if (error.message === "forbidden") return denied;
    if (error.message === "max_admin") return "El equipo ya tiene cuatro administradores.";
    if (error.message === "last_admin") return "Asigna otro administrador antes de retirar este permiso.";
    if (error.message === "stale") return "El rol cambió. Actualiza la página para revisar los permisos.";
    return "No se pudo cambiar el permiso. Actualiza la página y vuelve a intentarlo.";
  }
  if (data !== next) return "Actualiza la página para comprobar el rol.";
  revalidatePath("/dashboard", "layout");
  return "";
}

export async function changeDuty(member: string, expected: string, desired: string) {
  const { profile, supabase } = await getAuthenticatedPlayer();
  const duties = ["none","captain","delegate","captain_delegate"];
  if (!access(profile.role).admin || !profile.team_id || typeof member!=="string" ||
      !/^[0-9a-f-]{36}$/i.test(member) || !duties.includes(expected) || !duties.includes(desired))
    return "No se permite este cambio.";
  const {data,error} = await supabase.rpc("set_team_duty",{member,expected,desired});
  if (error?.message==="max_delegate" || error?.code==="23505") return "El equipo ya tiene delegado. Actualiza la plantilla.";
  if (error?.message==="max_captains") return "Ya hay tres capitanes. Libera un cupo primero.";
  if (error || data!==desired) return "No se pudo guardar el cargo. Actualiza la plantilla e inténtalo de nuevo.";
  revalidatePath("/dashboard/admin");
  revalidatePath("/dashboard/mi-equipo");
  return "";
}

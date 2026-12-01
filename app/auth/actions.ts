"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/src/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();

  const { error } = await supabase.auth.signOut();
  if (error) throw new Error("No fue posible cerrar la sesión. Inténtalo de nuevo.");

  redirect("/");
}

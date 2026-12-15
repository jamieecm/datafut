"use server";

import { createClient } from "@/src/lib/supabase/server";
import { sendWelcomeEmail as sendWelcomeEmailForAddress } from "@/src/lib/resend";

export async function sendWelcomeEmail() {
  const supabase = await createClient();
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user?.email) {
    throw new Error("Debes iniciar sesión para solicitar el correo de bienvenida.");
  }

  return sendWelcomeEmailForAddress(user.email, process.env.NEXT_PUBLIC_SITE_URL || "https://datafut.cl");
}

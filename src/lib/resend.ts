import "server-only";
import { Resend } from 'resend';

export async function sendWelcomeEmail(email: string, requestOrigin: string) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM_EMAIL;

  // Auth must continue to work while email credentials are being configured.
  if (!apiKey || !from) return false;

  const resend = new Resend(apiKey);
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || requestOrigin;
  const onboardingUrl = new URL("/onboarding", siteUrl).toString();
  const { error } = await resend.emails.send({
    from,
    to: [email],
    subject: "¡Bienvenido a Datafut!",
    html: `
      <div style="font-family:Arial,sans-serif;background:#090D09;color:#fff;padding:32px;border-radius:16px">
        <h1 style="color:#55E8F4">¡Bienvenido a Datafut!</h1>
        <p>Tu correo ya está confirmado. Completa tu perfil de jugador y prepara tu tarjeta.</p>
        <p style="margin:28px 0"><a href="${onboardingUrl}" style="background:#00CFE8;color:#061A2A;padding:12px 18px;border-radius:10px;text-decoration:none;font-weight:700">Completar mi perfil</a></p>
      </div>
    `,
  });

  return !error;
}

export type AuthFlow = "login" | "register" | "forgot" | "reset";

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function validateEmail(value: string): string | null {
  const email = normalizeEmail(value);

  if (!email) return "Escribe tu correo electrónico.";
  if (email.length > 254) {
    return "El correo no puede superar los 254 caracteres.";
  }

  const [localPart, domain, ...extraParts] = email.split("@");
  if (
    extraParts.length > 0 ||
    !localPart ||
    !domain ||
    localPart.length > 64 ||
    !domain.includes(".") ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain
      .split(".")
      .some((label) => !label || label.startsWith("-") || label.endsWith("-")) ||
    /\s/.test(email)
  ) {
    return "Escribe un correo válido, por ejemplo nombre@dominio.com.";
  }

  return null;
}

export function validateNewPassword(password: string): string | null {
  if (password.length < 8) {
    return "La contraseña debe tener al menos 8 caracteres.";
  }

  return null;
}

function getErrorCode(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("code" in error)) {
    return null;
  }

  return typeof error.code === "string" ? error.code : null;
}

function getErrorStatus(error: unknown): number | null {
  if (typeof error !== "object" || error === null || !("status" in error)) return null;
  return typeof error.status === "number" ? error.status : null;
}

function getErrorName(error: unknown): string | null {
  if (typeof error !== "object" || error === null || !("name" in error)) return null;
  return typeof error.name === "string" ? error.name : null;
}

function getErrorText(error: unknown): string {
  if (error instanceof Error) return error.message.toLowerCase();
  if (typeof error === "object" && error !== null && "message" in error && typeof error.message === "string") {
    return error.message.toLowerCase();
  }
  return "";
}

function getWeakPasswordMessage(error: unknown): string {
  const reasons =
    typeof error === "object" &&
    error !== null &&
    "reasons" in error &&
    Array.isArray(error.reasons)
      ? error.reasons
      : [];
  const messages: Record<string, string> = {
    length: "usa una contraseña más larga",
    characters: "incluye los tipos de caracteres exigidos",
    pwned: "elige una contraseña que no aparezca en filtraciones conocidas",
  };
  const details = reasons
    .filter((reason): reason is string => typeof reason === "string")
    .map((reason) => messages[reason])
    .filter(Boolean);

  return details.length > 0
    ? `La contraseña no cumple los requisitos de Supabase: ${details.join(", y ")}.`
    : "La contraseña no cumple los requisitos de seguridad configurados.";
}

export function getAuthErrorMessage(error: unknown, flow: AuthFlow): string {
  const code = getErrorCode(error);
  const message = getErrorText(error);
  switch (code) {
    case "invalid_credentials":
      return "Correo o contraseña incorrectos.";
    case "email_not_confirmed":
      return "Confirma tu correo desde el enlace que te enviamos antes de iniciar sesión.";
    case "email_exists":
    case "user_already_exists":
      return "Este correo ya está asociado a una cuenta. Inicia sesión o restablece tu contraseña.";
    case "email_address_invalid":
    case "validation_failed":
      return "Revisa el formato del correo y los requisitos de la contraseña.";
    case "weak_password":
      return getWeakPasswordMessage(error);
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Se hicieron demasiados intentos. Espera un momento antes de volver a probar.";
    case "signup_disabled":
    case "email_provider_disabled":
      return "El registro por correo está temporalmente deshabilitado.";
    case "captcha_failed":
    case "captcha_verification_failed":
      return "La verificación de seguridad del registro falló. Inténtalo de nuevo o revisa la configuración CAPTCHA.";
    case "email_address_not_authorized":
      return "Este proyecto no permite registrar este correo. Revisa la configuración del proveedor de correo en Supabase.";
    case "database_error":
      return "Supabase no pudo guardar la cuenta. Revisa el registro de Auth y los triggers de perfiles.";
    case "hook_timeout":
    case "hook_payload_over_size_limit":
      return "La validación del registro tardó demasiado o rechazó los datos. Revisa los hooks de Auth en Supabase.";
    default:
      if (message.includes("database error saving new user") || message.includes("error saving user")) {
        return "Supabase no pudo guardar la cuenta. Revisa el registro de Auth y los triggers de perfiles.";
      }
      if (message.includes("captcha")) {
        return "El registro requiere una verificación CAPTCHA que no se completó. Revisa la configuración CAPTCHA en Supabase.";
      }
      if (message.includes("failed to fetch") || getErrorName(error) === "AuthRetryableFetchError") {
        return "No se pudo conectar con el servicio de autenticación. Revisa la conexión e inténtalo de nuevo.";
      }
      if (message.includes("faltan las variables de entorno de supabase")) {
        return "La aplicación no tiene configurada la conexión con Supabase. Revisa las variables de entorno.";
      }
      if (flow === "register" && (code || (getErrorStatus(error) ?? 0) >= 500)) {
        const diagnostic = code ? `código: ${code}` : `HTTP ${getErrorStatus(error)}`;
        return `Supabase no pudo crear la cuenta (${diagnostic}). Revisa Auth en Supabase y comparte este dato si necesitas soporte.`;
      }
      if (flow === "login") {
        return "No se pudo iniciar sesión. Revisa tus datos e inténtalo nuevamente.";
      }
      if (flow === "forgot") {
        return "No fue posible procesar la solicitud. Inténtalo nuevamente.";
      }
      if (flow === "reset") {
        return "No fue posible actualizar la contraseña. Solicita un nuevo enlace de recuperación.";
      }
      return "No se pudo crear la cuenta. Revisa tus datos e inténtalo nuevamente.";
  }
}

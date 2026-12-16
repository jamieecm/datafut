"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";

import { createClient } from "../src/lib/supabase/client";
import {
  getAuthErrorMessage,
  normalizeEmail,
  validateEmail,
  validateNewPassword,
} from "@/src/lib/auth/validation";

type AuthMode = "login" | "register";

export default function AuthPage() {
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [teamSlug, setTeamSlug] = useState("");
  const [teamName, setTeamName] = useState("");
  const [teamLogo, setTeamLogo] = useState("");
  const [memberRole, setMemberRole] = useState<"player" | "coach">("player");

  useEffect(() => {
    const host = window.location.hostname.toLowerCase();
    const root = (process.env.NEXT_PUBLIC_ROOT_DOMAIN || "datafut.cl").toLowerCase();
    const slug = host.endsWith(`.${root}`) ? host.slice(0, -(root.length + 1))
      : host.endsWith(".localhost") ? host.slice(0, -".localhost".length) : "";
    if (!slug || slug === "www" || slug === "app") return;
    void Promise.resolve().then(async () => {
      setTeamSlug(slug);
      const { data } = await createClient().from("teams").select("name, logo_url").eq("slug", slug).maybeSingle();
      if (data?.name) setTeamName(data.name);
      if (data?.logo_url) setTeamLogo(data.logo_url);
    });
  }, []);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setError("");
    setSuccess("");

    const emailValidation = validateEmail(email);
    if (emailValidation) {
      setError(emailValidation);
      return;
    }

    if (mode === "register") {
      const passwordValidation = validateNewPassword(password);
      if (passwordValidation) {
        setError(passwordValidation);
        return;
      }
    } else if (!password) {
      setError("Escribe tu contraseña.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();

      if (mode === "register") {
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        const isRoot = !teamSlug;
        callbackUrl.searchParams.set("next", isRoot ? "/crear-equipo" : "/onboarding");
        callbackUrl.searchParams.set("welcome", "1");

        const { data, error } = await supabase.auth.signUp({
          email: normalizeEmail(email),
          password,
          options: {
            emailRedirectTo: callbackUrl.toString(),
            data: { datafut_role: memberRole },
          },
        });

        if (error) {
          setError(getAuthErrorMessage(error, "register"));
          return;
        }

        if (data.session) {
          router.replace(isRoot ? "/crear-equipo" : "/onboarding");
          router.refresh();
          return;
        }

        if (data.user?.identities?.length === 0) {
          setError(
            "Este correo ya está asociado a una cuenta. Inicia sesión o restablece tu contraseña."
          );
          return;
        }

        setSuccess(
          "¡Cuenta creada con éxito! Revisa tu correo para confirmar tu dirección y activar tu cuenta."
        );
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: normalizeEmail(email),
          password,
        });

        if (error) {
          setError(getAuthErrorMessage(error, "login"));
          return;
        }

        // Consultar el estado real del perfil.
        const {
          data: { user },
          error: userError,
        } = await supabase.auth.getUser();

        if (userError || !user) {
          throw new Error("No se pudo verificar la sesión.");
        }

        const { data: profile, error: profileError } = await supabase
          .from("profiles")
          .select("onboarding_completed, role, team_id")
          .eq("id", user.id)
          .maybeSingle();

        if (profileError) {
          throw profileError;
        }

        const destination = profile?.role === "owner" ? "/gestion-equipo"
          : profile?.onboarding_completed ? profile.role === "coach" ? "/dashboard/tecnico" : "/dashboard"
          : profile?.team_id ? "/onboarding" : teamSlug ? "/onboarding" : "/crear-equipo";
        router.replace(destination); router.refresh();
        return;
      }
    } catch (err) {
      setError(getAuthErrorMessage(err, mode));
    } finally {
      setLoading(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError("");
    setSuccess("");
    setPassword("");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090D09] px-4 py-10 text-white sm:px-6">
      {/* Destellos de luz ambiental de fondo */}
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[150px]" />

      <div className="relative z-10 w-full max-w-[440px]">

        {/* Cabecera / Identidad */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4 h-20 w-20 overflow-hidden rounded-full bg-white shadow-[0_0_30px_rgba(0, 207, 232,0.25)]">
            {teamSlug && teamLogo ? <img src={teamLogo} alt={`Escudo de ${teamName}`} className="h-full w-full object-contain"/> : <span className="grid h-full w-full place-items-center bg-[#00CFE8] text-xl font-black text-black">{teamSlug ? teamName.slice(0, 2).toUpperCase() : "DF"}</span>}
          </div>

          <h1 className="text-xl font-black uppercase tracking-tight">
            {teamName || (teamSlug ? teamSlug.replaceAll("-", " ") : "DATAFUT")}
          </h1>
          <p className="mt-1 text-xs font-bold tracking-[0.25em] text-[#00CFE8]">
            {teamSlug ? "ESPACIO OFICIAL DEL EQUIPO" : "PLATAFORMA PARA EQUIPOS DE FÚTBOL"}
          </p>
        </div>

        {/* Tarjeta de Autenticación */}
        <div className="rounded-3xl border border-white/10 bg-[#0D150D]/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8">

          {/* Título dinámico según el modo */}
          <div className="mb-6 text-center">
            <h2 className="text-xl font-black tracking-tight">
              {mode === "login" ? "¡QUÉ BUENO VERTE!" : "¡MEJOREMOS JUNTOS!"}
            </h2>
            <p className="mt-1.5 min-h-[32px] text-xs text-gray-400">
              {mode === "login"
                ? "Ingresa a tu cuenta para continuar tu historia."
                : teamSlug ? "Crea tu cuenta para unirte al equipo." : "Crea primero la cuenta administradora de tu equipo."}
            </p>
          </div>

          {mode === "register" && teamSlug && (
            <label className="mb-5 block text-xs font-bold uppercase tracking-wider text-gray-300">Me registro como
              <select value={memberRole} onChange={(event) => setMemberRole(event.target.value as "player" | "coach")} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#111711] px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-[#00CFE8]">
                <option value="player">Jugador/a</option><option value="coach">Entrenador/a</option>
              </select>
            </label>
          )}

          {/* Selector de Pestañas (UX Moderno) */}
          <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#111711] p-1">
            <button
              type="button"
              onClick={() => changeMode("login")}
              className={`rounded-lg py-2.5 text-xs font-bold transition-all duration-200 ${mode === "login"
                ? "bg-[#00CFE8] text-black shadow-md"
                : "text-gray-400 hover:text-white"
                }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => changeMode("register")}
              className={`rounded-lg py-2.5 text-xs font-bold transition-all duration-200 ${mode === "register"
                ? "bg-[#00CFE8] text-black shadow-md"
                : "text-gray-400 hover:text-white"
                }`}
            >
              Crear cuenta
            </button>
          </div>

          {/* Formulario */}
          <form onSubmit={handleSubmit} className="space-y-4">

            {/* Correo electrónico */}
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-300"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="acadademia@correo.com"
                  required
                  maxLength={254}
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-[#00CFE8] focus:ring-2 focus:ring-[#00CFE8]/10"
                />
              </div>
            </div>

            {/* Contraseña */}
            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gray-300"
              >
                Contraseña
              </label>
              <div className="relative">
                <LockKeyhole
                  size={18}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
                />
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  minLength={1}
                  autoComplete={
                    mode === "login" ? "current-password" : "new-password"
                  }
                  className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-11 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-[#00CFE8] focus:ring-2 focus:ring-[#00CFE8]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-[#00CFE8]"
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>

              {/* Espacio fijo compartido entre ambos modos */}
              <div className="mt-1.5 flex min-h-[20px] items-center justify-between">
                {mode === "register" ? (
                  <p className="text-[11px] text-gray-500">
                    Mínimo 8 caracteres.
                  </p>
                ) : (
                  <a
                    href="/forgot-password"
                    className="ml-auto text-xs font-semibold text-[#00CFE8] hover:text-[#28D9EC]"
                  >
                    ¿Olvidaste tu contraseña?
                  </a>
                )}
              </div>
            </div>

            {/* Alerta de Error */}
            {error && (
              <div
                role="alert"
                className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-xs text-red-300 text-center"
              >
                {error}
              </div>
            )}

            {/* Alerta de Éxito */}
            {success && (
              <div
                role="status"
                className="rounded-xl border border-[#00CFE8]/20 bg-[#00CFE8]/10 p-3 text-xs leading-relaxed text-[#8AF2F8] text-center"
              >
                {success}
              </div>
            )}

            {/* Botón de Acción Principal */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00CFE8] text-sm font-black uppercase tracking-wide text-black shadow-[0_5px_20px_rgba(0, 207, 232,0.2)] transition-all hover:-translate-y-0.5 hover:bg-[#28D9EC] hover:shadow-[0_8px_25px_rgba(0, 207, 232,0.3)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {loading
                ? "Procesando..."
                : mode === "login"
                  ? "Ingresar"
                  : teamSlug ? "Unirme al equipo" : "Crear cuenta de equipo"}
              {!loading && <ArrowRight size={18} />}
            </button>
          </form>

          {/* Enlace alternativo pie de tarjeta */}
          <div className="mt-6 text-center">
            <button
              type="button"
              onClick={() => changeMode(mode === "login" ? "register" : "login")}
              className="text-xs text-gray-400 transition hover:text-white"
            >
              {mode === "login" ? (
                <>
                  ¿No tienes cuenta?{" "}
                  <span className="font-bold text-[#00CFE8]">
                    Regístrate aquí.
                  </span>
                </>
              ) : (
                <>
                  ¿Ya tienes cuenta?{" "}
                  <span className="font-bold text-[#00CFE8]">
                    Inicia sesión.
                  </span>
                </>
              )}
            </button>
          </div>

          {!teamSlug && <p className="mt-5 text-center text-xs text-gray-500">¿Eres jugador o entrenador? Pide el enlace de acceso a tu equipo para registrarte.</p>}

        </div>

        {/* Seguridad y Copyright */}
        <div className="flex items-center justify-center gap-2 text-[11px] text-gray-500">
          <p className="mt-4 text-center text-[11px] text-gray-600">
            © Datafut. Todos los derechos reservados.
          </p>
        </div>

      </div>
    </main>
  );
}

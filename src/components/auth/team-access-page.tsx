"use client";

import { useState, type CSSProperties, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
  LockKeyhole,
  Mail,
} from "lucide-react";

import { createClient } from "@/src/lib/supabase/client";
import { getReadableTextColor } from "@/src/lib/team/colors";
import {
  getAuthErrorMessage,
  normalizeEmail,
  validateEmail,
  validateNewPassword,
} from "@/src/lib/auth/validation";

type AuthMode = "login" | "register";

export type TeamInfo = {
  id: string;
  name: string;
  logoUrl: string;
  colors: string[];
};

export default function TeamAccessPage({ teamSlug, team }: { teamSlug: string; team: TeamInfo | null }) {
  const router = useRouter();

  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const teamName = team?.name ?? "";
  const teamLogo = team?.logoUrl ?? "";
  const teamColors = team?.colors ?? [];
  const [memberRole, setMemberRole] = useState<"player" | "coach">("player");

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
        callbackUrl.searchParams.set("next", "/onboarding");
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
          router.replace("/onboarding");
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

        if (!team || (profile?.team_id && profile.team_id !== team.id) || (profile?.role === "owner" && profile.team_id !== team.id)) {
          await supabase.auth.signOut();
          setError("Esta cuenta no pertenece a este equipo. Usa el enlace de tu equipo para iniciar sesión.");
          return;
        }

        const destination = profile?.role === "owner" ? "/gestion-equipo"
          : profile?.onboarding_completed ? profile.role === "coach" ? "/dashboard/tecnico" : "/dashboard"
          : "/onboarding";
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

  const teamAccent = teamColors[0] || "#00CFE8";
  const teamSecondary = teamColors[1] || teamAccent;
  const teamAccentText = getReadableTextColor(teamAccent);

  if (!team) {
    return <main className="flex min-h-screen items-center justify-center bg-[#090D09] px-5 text-white"><section className="max-w-md rounded-3xl border border-white/10 bg-[#0D150D] p-8 text-center"><h1 className="text-xl font-black">No encontramos este equipo</h1><p className="mt-3 text-sm leading-6 text-gray-400">Revisa que el enlace sea correcto o solicita a tu entrenador el acceso actualizado.</p></section></main>;
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090D09] px-4 py-10 text-white sm:px-6" style={{ "--team-accent": teamAccent } as CSSProperties}>
      {/* Destellos de luz ambiental de fondo */}
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[400px] w-[400px] rounded-full blur-[130px]" style={{ backgroundColor: `color-mix(in srgb, ${teamAccent} 10%, transparent)` }} />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[400px] rounded-full blur-[150px]" style={{ backgroundColor: `color-mix(in srgb, ${teamSecondary} 12%, transparent)` }} />

      <div className="relative z-10 w-full max-w-[440px]">

        {/* Cabecera / Identidad */}
        <div className="mb-8 flex flex-col items-center text-center">
          <div className="relative mb-4 h-20 w-20 overflow-hidden rounded-full bg-white" style={{ boxShadow: `0 0 30px color-mix(in srgb, ${teamAccent} 25%, transparent)` }}>
            {teamLogo ? <img src={teamLogo} alt={`Escudo de ${teamName}`} className="h-full w-full object-contain"/> : <span className="grid h-full w-full place-items-center text-xl font-black" style={{ backgroundColor: teamAccent, color: teamAccentText }}>{teamName.slice(0, 2).toUpperCase()}</span>}
          </div>

          <h1 className="text-xl font-black uppercase tracking-tight">
            {teamName || teamSlug.replaceAll("-", " ")}
          </h1>
          <p className="mt-1 text-xs font-bold tracking-[0.25em]" style={{ color: teamAccent }}>
            ACCESO DE JUGADORES Y ENTRENADORES
          </p>
        </div>

        {/* Tarjeta de Autenticación */}
        <div className="rounded-3xl border bg-[#0D150D]/80 p-6 shadow-2xl backdrop-blur-xl sm:p-8" style={{ borderColor: `color-mix(in srgb, ${teamSecondary} 25%, transparent)` }}>

          {/* Título dinámico según el modo */}
          <div className="mb-6 text-center">
            <h2 className="text-xl font-black tracking-tight">
              {mode === "login" ? "¡QUÉ BUENO VERTE!" : "¡MEJOREMOS JUNTOS!"}
            </h2>
            <p className="mt-1.5 min-h-[32px] text-xs text-gray-400">
              {mode === "login"
                ? "Inicia sesión para entrar al espacio de tu equipo."
                : "Crea tu cuenta para unirte al equipo."}
            </p>
          </div>

          {mode === "register" && (
            <label className="mb-5 block text-xs font-bold uppercase tracking-wider text-gray-300">Me registro como
              <select value={memberRole} onChange={(event) => setMemberRole(event.target.value as "player" | "coach")} className="mt-2 h-11 w-full rounded-xl border border-white/10 bg-[#111711] px-3 text-sm normal-case tracking-normal text-white outline-none focus:border-[var(--team-accent)]">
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
              ? "shadow-md"
                : "text-gray-400 hover:text-white"
                }`}
              style={mode === "login" ? { backgroundColor: teamAccent, color: teamAccentText } : undefined}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => changeMode("register")}
              className={`rounded-lg py-2.5 text-xs font-bold transition-all duration-200 ${mode === "register"
                ? "shadow-md"
                : "text-gray-400 hover:text-white"
                }`}
              style={mode === "register" ? { backgroundColor: teamAccent, color: teamAccentText } : undefined}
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
                  placeholder="academia@correo.com"
                  required
                  maxLength={254}
                  autoComplete="email"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-4 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-[var(--team-accent)] focus:ring-2 focus:ring-[var(--team-accent)]"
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
                  className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-11 text-sm text-white outline-none transition placeholder:text-gray-600 focus:border-[var(--team-accent)] focus:ring-2 focus:ring-[var(--team-accent)]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 transition"
                  style={{ color: showPassword ? teamAccent : undefined }}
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
                    className="ml-auto text-xs font-semibold"
                    style={{ color: teamAccent }}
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
                className="rounded-xl border p-3 text-center text-xs leading-relaxed"
                style={{ borderColor: `color-mix(in srgb, ${teamAccent} 20%, transparent)`, backgroundColor: `color-mix(in srgb, ${teamAccent} 10%, transparent)`, color: teamAccent }}
              >
                {success}
              </div>
            )}

            {/* Botón de Acción Principal */}
            <button
              type="submit"
              disabled={loading}
              className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-sm font-black uppercase tracking-wide shadow-[0_5px_20px_rgba(0, 207, 232,0.2)] transition-all hover:-translate-y-0.5 disabled:cursor-not-allowed disabled:opacity-50"
              style={{ backgroundColor: teamAccent, color: teamAccentText }}
            >
              {loading
                ? "Procesando..."
                : mode === "login"
                  ? "Ingresar"
              : "Unirme al equipo"}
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
                  <span className="font-bold" style={{ color: teamAccent }}>
                    Regístrate aquí.
                  </span>
                </>
              ) : (
                <>
                  ¿Ya tienes cuenta?{" "}
                  <span className="font-bold" style={{ color: teamAccent }}>
                    Inicia sesión.
                  </span>
                </>
              )}
            </button>
          </div>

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

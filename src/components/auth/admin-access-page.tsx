"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { ArrowRight, Eye, EyeOff, LockKeyhole, Mail, ShieldCheck } from "lucide-react";
import { createClient } from "@/src/lib/supabase/client";
import { getAuthErrorMessage, normalizeEmail, validateEmail, validateNewPassword } from "@/src/lib/auth/validation";

type AuthMode = "login" | "register";

export default function AdminAccessPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setSuccess("");

    const emailError = validateEmail(email);
    if (emailError) return setError(emailError);
    if (mode === "register") {
      const passwordError = validateNewPassword(password);
      if (passwordError) return setError(passwordError);
    } else if (!password) {
      return setError("Escribe tu contraseña.");
    }

    setLoading(true);
    try {
      const supabase = createClient();
      if (mode === "register") {
        const callbackUrl = new URL("/auth/callback", window.location.origin);
        callbackUrl.searchParams.set("next", "/crear-equipo");
        callbackUrl.searchParams.set("welcome", "1");
        const { data, error: signupError } = await supabase.auth.signUp({
          email: normalizeEmail(email),
          password,
          options: { emailRedirectTo: callbackUrl.toString() },
        });
        if (signupError) {
          setError(getAuthErrorMessage(signupError, "register"));
          return;
        }
        if (data.session) {
          router.replace("/crear-equipo");
          router.refresh();
          return;
        }
        if (data.user?.identities?.length === 0) {
          setError("Este correo ya está asociado a una cuenta. Inicia sesión o restablece tu contraseña.");
          return;
        }
        setSuccess("Cuenta creada. Revisa tu correo para confirmar la dirección y continuar con tu equipo.");
        return;
      }

      const { error: loginError } = await supabase.auth.signInWithPassword({ email: normalizeEmail(email), password });
      if (loginError) {
        setError(getAuthErrorMessage(loginError, "login"));
        return;
      }
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw new Error("No se pudo verificar la sesión.");
      const { data: profile, error: profileError } = await supabase
        .from("profiles")
        .select("role, team_id")
        .eq("id", user.id)
        .maybeSingle();
      if (profileError) throw profileError;
      if (profile?.role && profile.role !== "owner") {
        await supabase.auth.signOut();
        setError("Este acceso es para administradores. Jugadores y DT deben entrar desde la URL de su equipo.");
        return;
      }
      router.replace(profile?.team_id ? "/gestion-equipo" : "/crear-equipo");
      router.refresh();
    } catch (cause) {
      setError(getAuthErrorMessage(cause, mode));
    } finally {
      setLoading(false);
    }
  }

  function changeMode(nextMode: AuthMode) {
    setMode(nextMode);
    setPassword("");
    setError("");
    setSuccess("");
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#090D09] px-4 py-10 text-white sm:px-6">
      <div className="pointer-events-none absolute -left-40 top-1/4 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[130px]" />
      <div className="pointer-events-none absolute -bottom-40 right-0 h-[400px] w-[400px] rounded-full bg-[#00CFE8]/10 blur-[150px]" />
      <div className="relative z-10 w-full max-w-[440px]">
        <header className="mb-8 flex flex-col items-center text-center">
          <Image src="/datafut-logo.png" alt="Datafut" width={80} height={80} className="mb-4 h-20 w-20 scale-[1.331] object-contain drop-shadow-[0_0_20px_rgba(0,207,232,0.25)]" priority />
          <p className="text-xl font-black">DATAFUT</p>
          <p className="mt-1 text-xs font-bold tracking-[0.25em] text-[#00CFE8]">PORTAL DE ADMINISTRACIÓN</p>
        </header>

        <section className="rounded-3xl border border-white/10 bg-[#0D150D]/90 p-6 shadow-2xl backdrop-blur-xl sm:p-8">
          <div className="mb-6 text-center">
            <h1 className="text-xl font-black">{mode === "login" ? "Acceso administrador" : "Crea tu equipo de fútbol"}</h1>
            <p className="mt-2 text-xs leading-5 text-gray-400">
              {mode === "login" ? "Inicia sesión para crear o administrar el espacio de tu club." : "Registra la cuenta administradora. Después podrás subir el escudo y configurar el equipo."}
            </p>
          </div>

          <div className="mb-6 grid grid-cols-2 rounded-xl border border-white/10 bg-[#111711] p-1">
            {(["login", "register"] as const).map((item) => (
              <button key={item} type="button" onClick={() => changeMode(item)} className={`rounded-lg py-2.5 text-xs font-bold transition ${mode === item ? "bg-[#00CFE8] text-black shadow-md" : "text-gray-400 hover:text-white"}`}>
                {item === "login" ? "Iniciar sesión" : "Crear cuenta"}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            <label htmlFor="admin-email" className="block text-xs font-semibold uppercase tracking-wider text-gray-300">
              Correo electrónico
              <span className="relative mt-1.5 block">
                <Mail size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                <input id="admin-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="admin@correo.com" required maxLength={254} autoComplete="email" autoCapitalize="none" autoCorrect="off" spellCheck={false} className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-4 text-sm normal-case tracking-normal text-white outline-none transition placeholder:text-gray-600 focus:border-[#00CFE8] focus:ring-2 focus:ring-[#00CFE8]/10" />
              </span>
            </label>

            <label htmlFor="admin-password" className="block text-xs font-semibold uppercase tracking-wider text-gray-300">
              Contraseña
              <span className="relative mt-1.5 block">
                <LockKeyhole size={18} className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500" />
                <input id="admin-password" type={showPassword ? "text" : "password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder="••••••••" required minLength={mode === "register" ? 8 : 1} autoComplete={mode === "login" ? "current-password" : "new-password"} className="h-12 w-full rounded-xl border border-white/10 bg-[#111711] pl-11 pr-12 text-sm normal-case tracking-normal text-white outline-none transition placeholder:text-gray-600 focus:border-[#00CFE8] focus:ring-2 focus:ring-[#00CFE8]/10" />
                <button type="button" onClick={() => setShowPassword((current) => !current)} aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} className="absolute right-3.5 top-1/2 -translate-y-1/2 text-gray-500 transition hover:text-[#00CFE8]">
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </span>
              <span className="mt-1.5 flex min-h-5 justify-end normal-case tracking-normal">
                {mode === "login" ? <a href="/forgot-password" className="font-semibold text-[#00CFE8] hover:text-[#28D9EC]">¿Olvidaste tu contraseña?</a> : <span className="text-gray-500">Mínimo 8 caracteres.</span>}
              </span>
            </label>

            {error && <p role="alert" className="rounded-xl border border-red-500/20 bg-red-500/10 p-3 text-center text-xs text-red-300">{error}</p>}
            {success && <p role="status" className="rounded-xl border border-[#00CFE8]/20 bg-[#00CFE8]/10 p-3 text-center text-xs leading-relaxed text-[#8AF2F8]">{success}</p>}

            <button type="submit" disabled={loading} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00CFE8] text-sm font-black uppercase tracking-wide text-black transition hover:-translate-y-0.5 hover:bg-[#28D9EC] disabled:cursor-not-allowed disabled:opacity-50">
              {loading ? "Procesando…" : mode === "login" ? "Ingresar al portal" : "Crear mi equipo"}<ArrowRight size={18} />
            </button>
          </form>

          <p className="mt-6 flex items-center justify-center gap-2 text-center text-[11px] text-gray-500"><ShieldCheck size={14} />Este acceso administra equipos; los jugadores ingresan desde el enlace de su club.</p>
        </section>
        <p className="mt-5 text-center text-[11px] text-gray-600">© Datafut. Todos los derechos reservados.</p>
      </div>
    </main>
  );
}

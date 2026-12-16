"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/src/lib/supabase/client";
import { ArrowRight, ClipboardList } from "lucide-react";

export default function CoachOnboardingForm({ initialNickname }: { initialNickname: string }) {
  const router = useRouter();
  const [nickname, setNickname] = useState(initialNickname);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); setBusy(true); setError("");
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setError("Tu sesión expiró."); setBusy(false); return; }
    const { error: saveError } = await supabase.from("profiles").upsert({
      id: user.id, nickname: nickname.trim(), onboarding_completed: true,
    }, { onConflict: "id" });
    if (saveError) { setError(saveError.message); setBusy(false); return; }
    router.replace("/dashboard/tecnico"); router.refresh();
  }
  return <main className="flex min-h-screen items-center justify-center bg-[#090D09] px-4 py-10 text-white"><form onSubmit={submit} className="w-full max-w-md rounded-3xl border border-white/10 bg-[#0D150D] p-7"><span className="grid h-12 w-12 place-items-center rounded-2xl bg-[#00CFE8]/10 text-[#55E8F4]"><ClipboardList/></span><h1 className="mt-5 text-2xl font-black">Tu perfil de entrenador</h1><p className="mt-2 text-sm text-gray-400">Completa tu nombre para entrar al espacio técnico de tu equipo.</p><label className="mt-6 block text-sm font-semibold">Nombre<input required maxLength={60} value={nickname} onChange={(e) => setNickname(e.target.value)} className="mt-2 h-12 w-full rounded-xl border border-white/10 bg-black/20 px-4 outline-none focus:border-[#55E8F4]" placeholder="Nombre del entrenador"/></label>{error && <p role="alert" className="mt-4 text-sm text-red-300">{error}</p>}<button disabled={busy} className="mt-6 flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#00CFE8] font-black text-black disabled:opacity-50">{busy ? "Guardando…" : "Entrar al espacio técnico"}<ArrowRight size={17}/></button></form></main>;
}

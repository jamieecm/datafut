"use client";

import { useActionState } from "react";
import { ArrowRight, CheckCircle2, Shield } from "lucide-react";
import { selectAcademy } from "./actions";

export default function TeamPicker({ nickname }: { nickname: string }) {
  const [error, submit, pending] = useActionState(selectAcademy, "");
  return <form action={submit} className="mx-auto mt-10 max-w-lg rounded-3xl border border-white/10 bg-[#101914] p-6 sm:p-9">
    <p className="text-xs font-bold uppercase tracking-widest text-[#8af276]">Liga Metropolitana</p>
    <h2 className="mt-3 text-2xl font-black">Elige tu equipo</h2>
    <p className="mt-2 break-words text-sm leading-6 text-gray-300">{nickname}, guardaremos tu elección para que la próxima vez entres directamente.</p>
    <label className="my-6 flex items-center gap-4 rounded-2xl border border-[#8af276]/50 bg-[#173b21] p-5">
      <input type="radio" className="sr-only" name="team" value="academia" defaultChecked required />
      <Shield size={36} className="text-[#8af276]" />
      <strong className="flex-1 text-lg">ACADEMIA SR</strong>
      <CheckCircle2 className="text-[#8af276]" size={21}/>
    </label>
    {error && <p role="alert" className="mb-4 text-sm text-amber-200">{error}</p>}
    <button disabled={pending} className="flex w-full cursor-pointer items-center justify-center gap-3 rounded-xl bg-[#8af276] p-4 text-sm font-black text-[#0a190b] hover:bg-green-300 disabled:opacity-60">
      {pending ? "Guardando…" : "Entrar a mi equipo"}<ArrowRight size={18}/>
    </button>
  </form>;
}

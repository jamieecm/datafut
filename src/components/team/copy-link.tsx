"use client";
import { useState } from "react";
import { Copy, Check } from "lucide-react";

export function CopyLink({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);
  return <button type="button" onClick={async () => { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1800); }} className="mt-4 inline-flex h-10 items-center gap-2 rounded-xl bg-[#00CFE8] px-4 text-sm font-bold text-black">{copied ? <Check size={16}/> : <Copy size={16}/>} {copied ? "Enlace copiado" : "Copiar enlace"}</button>;
}

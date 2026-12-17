"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Activity, ChartNoAxesColumn, ClipboardList, CreditCard, Target, Trophy, Users } from "lucide-react";

const items = [
  { href: "/dashboard", label: "Mi carta", icon: CreditCard },
  { href: "/dashboard/progreso", label: "Stats", icon: ChartNoAxesColumn },
  { href: "/dashboard/comunidad", label: "Social", icon: Users },
  { href: "/dashboard/desafios", label: "Desafíos", icon: Target },
  { href: "/dashboard/ranking", label: "Ranking", icon: Trophy },
  { href: "/dashboard/tecnico", label: "Modo DT", icon: ClipboardList },
];

export default function BottomNavigation({ role = "player" }: { role?: string }) {
  const pathname = usePathname();
  const navigationItems = role === "coach"
    ? [{ href: "/dashboard/tecnico", label: "Modo DT", icon: ClipboardList }]
    : items;

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r border-white/[0.07] bg-[#0b100c] px-4 py-5 xl:flex">
        <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Image src="/datafut-logo.png" alt="Datafut" width={42} height={42} className="h-[42px] w-[42px] shrink-0 scale-[1.331] object-contain" />
          <span><span className="block text-xs font-black uppercase tracking-wide text-white">Datafut</span><span className="mt-1 block text-[9px] font-bold tracking-[0.2em] text-[#29D7E9]">PLAYER PLATFORM</span></span>
        </Link>
        <p className="mb-2 mt-9 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-gray-600">Tu espacio</p>
        <nav aria-label="Navegación principal" className="space-y-1">
          {navigationItems.map(({ href, label, icon: Icon }) => {
            const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-xs transition ${active ? "bg-[#00CFE8]/10 font-bold text-[#55E8F4]" : "font-medium text-gray-400 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={17} strokeWidth={active ? 2.5 : 2}/>{label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#79e967]"/>}</Link>;
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-white/[.06] bg-white/[.02] p-3"><div className="flex items-center gap-2 text-[#80e96e]"><Activity size={14}/><span className="text-[10px] font-bold">Sigue mejorando</span></div><p className="mt-1.5 text-[10px] leading-4 text-gray-500">Entrena, revisa tus stats y alcanza tu próxima categoría.</p></div>
      </aside>
      <nav aria-label="Navegación principal" className="fixed inset-x-0 bottom-0 z-40 flex justify-center xl:hidden">
        <div className="w-full border-t border-white/10 bg-[#0c120e]/95 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-12px_36px_rgba(0,0,0,.42)] backdrop-blur-xl sm:px-3">
          <div className="mx-auto grid max-w-2xl grid-flow-col auto-cols-fr gap-0.5 overflow-x-auto">
            {navigationItems.map(({ href, label, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-[9px] transition active:scale-95 sm:min-h-14 sm:text-[10px] ${active ? "bg-[#00CFE8]/10 text-[#55E8F4]" : "text-gray-500 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={18} strokeWidth={active ? 2.5 : 2}/><span className={`max-w-full truncate ${active ? "font-bold" : "font-medium"}`}>{label}</span></Link>;
            })}
          </div>
        </div>
      </nav>
    </>
  );
}

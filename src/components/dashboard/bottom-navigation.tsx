"use client";

import { access } from "@/src/lib/access";
import { signOut } from "@/app/auth/actions";
import { Settings, Pencil, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import Image from "next/image";
import { Activity, ChartNoAxesColumn, ClipboardList, CreditCard, Shield, Target, Trophy, Users } from "lucide-react";

const baseItems = [
  { href: "/dashboard", label: "Mi carta", icon: CreditCard },
  { href: "/dashboard/progreso", label: "Stats", icon: ChartNoAxesColumn },
  { href: "/dashboard/comunidad", label: "Social", icon: Users },
  { href: "/dashboard/desafios", label: "Desafíos", icon: Target },
  { href: "/dashboard/ranking", label: "Ranking", icon: Trophy },
  { href: "/dashboard/tecnico", label: "Modo DT", icon: ClipboardList },
];

export default function BottomNavigation({ role }: { role: string }) {
  const rights = access(role);
  const items = baseItems.filter(item => rights.technical || item.href !== "/dashboard/tecnico");
  items.splice(1, 0, { href: "/dashboard/mi-equipo", label: "Mi Equipo", icon: Shield });
  if (rights.profile) items.push({ href: "/dashboard/perfil", label: "Mi perfil", icon: Pencil });
  if (rights.admin) items.push({ href: "/dashboard/admin", label: "Administración", icon: Settings });
  const sidebarItems = items;
  const pathname = usePathname();

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto border-r border-white/[0.07] bg-[#0b100c] px-4 py-5 xl:flex">
        <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Image src="/escudo-academia.png" alt="Academia Fútbol" width={42} height={42} className="rounded-full bg-white p-0.5" />
          <span><span className="block text-xs font-black uppercase tracking-wide text-white">Academia Fútbol</span><span className="mt-1 block text-[9px] font-bold tracking-[0.2em] text-[#70e65c]">PLAYER PLATFORM</span></span>
        </Link>
        <p className="mb-2 mt-9 px-3 text-[9px] font-bold uppercase tracking-[0.2em] text-gray-600">Tu espacio</p>
        <nav aria-label="Navegación principal" className="space-y-1">
          {sidebarItems.map(({ href, label, icon: Icon }) => {
            const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-xs transition ${active ? "bg-[#36D414]/10 font-bold text-[#83ed71]" : "font-medium text-gray-400 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={17} strokeWidth={active ? 2.5 : 2}/>{label}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#79e967]"/>}</Link>;
          })}
        </nav>
        <div className="mt-auto rounded-xl border border-white/[.06] bg-white/[.02] p-3"><div className="flex items-center gap-2 text-[#80e96e]"><Activity size={14}/><span className="text-[10px] font-bold">Sigue mejorando</span></div><p className="mt-1.5 text-[10px] leading-4 text-gray-500">Entrena, revisa tus stats y alcanza tu próxima categoría.</p></div>
        <form action={signOut} className="mt-3">
          <button type="submit" className="inline-flex h-10 w-full items-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-semibold text-gray-300 transition hover:border-white/25 hover:bg-white/5 hover:text-white">
            <LogOut size={15} /><span>Salir</span>
          </button>
        </form>
      </aside>
      <nav aria-label="Navegación principal" className="fixed inset-x-0 bottom-0 z-40 flex justify-center xl:hidden">
        <div className="w-full border-t border-white/10 bg-[#0c120e]/95 px-1 pt-1.5 pb-[max(0.45rem,env(safe-area-inset-bottom))] shadow-[0_-12px_36px_rgba(0,0,0,.42)] backdrop-blur-xl sm:px-3">
          <div className="mx-auto grid max-w-2xl grid-flow-col auto-cols-[minmax(64px,1fr)] gap-0.5 overflow-x-auto">
            {items.map(({ href, label, icon: Icon }) => {
              const active = href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
              return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-12 min-w-0 flex-col items-center justify-center gap-1 rounded-lg px-0.5 text-[9px] transition active:scale-95 sm:min-h-14 sm:text-[10px] ${active ? "bg-[#36D414]/10 text-[#75e964]" : "text-gray-500 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={18} strokeWidth={active ? 2.5 : 2}/><span className={`max-w-full truncate ${active ? "font-bold" : "font-medium"}`}>{label}</span></Link>;
            })}
          </div>
        </div>
      </nav>
    </>
  );
}

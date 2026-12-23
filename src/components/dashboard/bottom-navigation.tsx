"use client";

import { usePathname } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import Unread from "@/app/dashboard/comunidad/unread";
import { ChartNoAxesColumn, ClipboardList, CreditCard, LogOut, Menu, Pencil, Settings, Shield, Target, Shirt } from "lucide-react";

import { signOut } from "@/app/auth/actions";
import { access } from "@/src/lib/access";

const baseItems = [
  { href: "/dashboard", label: "Mi carta", icon: CreditCard },
  { href: "/dashboard/mi-equipo", label: "Mi equipo", icon: Shield },
  { href: "/dashboard/progreso", label: "Estadísticas", icon: ChartNoAxesColumn },
  { href: "/dashboard/comunidad", label: "Vestuario", icon: Shirt },
  { href: "/dashboard/desafios", label: "Desafíos", icon: Target },
  { href: "/dashboard/tecnico", label: "Modo DT", icon: ClipboardList },
];

export default function BottomNavigation({ role }: { role: string }) {
  const rights = access(role);
  const items = baseItems.filter(item => rights.technical || item.href !== "/dashboard/tecnico");
  if (rights.profile) items.push({ href: "/dashboard/perfil", label: "Mi perfil", icon: Pencil });
  if (rights.admin) items.push({ href: "/dashboard/admin", label: "Administración", icon: Settings });
  const pathname = usePathname();
  const isActive = (href: string) => href === "/dashboard" ? pathname === href : pathname === href || pathname.startsWith(`${href}/`);
  const mobileItems = items.slice(0, 4);
  const moreItems = items.slice(4);
  const moreActive = moreItems.some(item => isActive(item.href));

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col overflow-y-auto border-r border-white/[0.07] bg-[#0b100c] px-4 py-5 xl:flex">
        <Link href="/dashboard" className="flex items-center gap-3 rounded-xl px-2 py-2">
          <Image src="/escudo-academia.png" alt="Academia Fútbol" width={42} height={42} className="rounded-full bg-white p-0.5" />
          <span><span className="block text-xs font-black uppercase tracking-wide text-white">Academia Fútbol</span><span className="mt-1 block text-[9px] font-bold tracking-[0.2em] text-[#70e65c]">PLAYER PLATFORM</span></span>
        </Link>
        <nav aria-label="Navegación principal" className="mt-7 space-y-1">
          {items.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-xs transition ${active ? "bg-[#36D414]/10 font-bold text-[#83ed71]" : "font-medium text-gray-400 hover:bg-white/[0.04] hover:text-white"}`}><Icon size={17} strokeWidth={active ? 2.5 : 2}/>{label}{href === "/dashboard/comunidad" && <Unread />}{active && <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#79e967]"/>}</Link>;
          })}
        </nav>
        <form action={signOut} className="mt-auto border-t border-white/10 pt-4">
          <button type="submit" className="group flex min-h-14 w-full items-center gap-3 rounded-xl border border-rose-400/20 bg-rose-400/[0.06] px-3 text-left text-rose-200 transition hover:border-rose-400/40 hover:bg-rose-400/15 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-rose-300">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-rose-400/10"><LogOut size={18}/></span>
            <span><span className="block text-sm font-bold">Salir</span><span className="block text-[10px] text-rose-200/70">Cerrar sesión</span></span>
          </button>
        </form>
      </aside>
      <nav aria-label="Navegación móvil" className="fixed inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] z-40 mx-auto max-w-lg rounded-[2rem] border border-white/10 bg-[#142019]/95 px-2 shadow-[0_6px_0_rgba(0,0,0,.25),0_12px_30px_rgba(0,0,0,.45)] backdrop-blur-xl xl:hidden">
        <div className="grid grid-cols-5 items-center">
          {mobileItems.map(({ href, label, icon: Icon }) => {
            const active = isActive(href);
            return <Link key={href} href={href} aria-current={active ? "page" : undefined} className={`relative flex min-h-16 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl text-[11px] transition focus-visible:outline-2 focus-visible:outline-[#83ed71] ${active ? "font-bold text-[#83ed71]" : "font-medium text-gray-400 hover:text-white"}`}>
              <Icon size={22} strokeWidth={active ? 2.4 : 1.8}/><span>{label}</span>
              {active && <span aria-hidden="true" className="absolute bottom-0 h-1 w-8 rounded-t-full bg-[#83ed71]"/>}
            </Link>;
          })}
          <details key={pathname} className="group">
            <summary className={`relative flex min-h-16 cursor-pointer list-none flex-col items-center justify-center gap-1 rounded-2xl text-[11px] [&::-webkit-details-marker]:hidden ${moreActive ? "font-bold text-[#83ed71]" : "font-medium text-gray-400"}`}>
              <Menu size={22} strokeWidth={1.8}/> Más
              {moreActive && <span aria-hidden="true" className="absolute bottom-0 h-1 w-8 rounded-t-full bg-[#83ed71]"/>}
            </summary>
            <div className="dashboard-more-panel absolute right-0 bottom-full left-0 mx-auto mb-3 max-w-sm rounded-3xl border border-white/10 bg-[#142019] p-2 shadow-xl">
              {moreItems.map(({ href, label, icon: Icon }) => <Link key={href} href={href} aria-current={isActive(href) ? "page" : undefined} onClick={event => event.currentTarget.closest("details")?.removeAttribute("open")} className={`flex min-h-11 items-center gap-3 rounded-xl px-3 text-sm ${isActive(href) ? "bg-[#36D414]/10 font-bold text-[#83ed71]" : "text-gray-300 hover:bg-white/5"}`}><Icon size={19}/>{label}{href === "/dashboard/comunidad" && <Unread />}</Link>)}
              <form action={signOut} className="mt-1 border-t border-white/10 pt-1">
                <button type="submit" className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 text-sm font-semibold text-rose-300 hover:bg-rose-400/10"><LogOut size={19}/> Cerrar sesión</button>
              </form>
            </div>
          </details>
        </div>
      </nav>
    </>
  );
}

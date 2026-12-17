import Link from "next/link";
import Image from "next/image";
import { LogOut } from "lucide-react";

import { signOut } from "@/app/auth/actions";

export default function DashboardSubpageHeader({ nickname }: { nickname: string }) {
  return (
    <header className="mx-auto mb-8 flex max-w-7xl items-center justify-between rounded-2xl border border-white/[0.07] bg-white/[0.025] px-4 py-3 backdrop-blur sm:px-5">
      <Link href="/dashboard" className="flex min-w-0 items-center gap-3">
        <Image src="/datafut-logo.png" alt="Datafut" width={42} height={42} className="h-10 w-10 shrink-0 scale-[1.331] object-contain sm:h-[42px] sm:w-[42px]" />
        <span className="min-w-0"><span className="block truncate text-xs font-black uppercase tracking-wide sm:text-sm">Datafut</span><span className="mt-0.5 block truncate text-[9px] font-bold tracking-[0.18em] text-[#29D7E9] sm:tracking-[0.24em]">{nickname}</span></span>
      </Link>
      <form action={signOut}>
        <button type="submit" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl border border-white/10 px-3 text-xs font-semibold text-gray-300 transition hover:border-white/25 hover:bg-white/5 hover:text-white sm:px-4 sm:text-sm">
          <LogOut size={15} /><span>Salir</span>
        </button>
      </form>
    </header>
  );
}

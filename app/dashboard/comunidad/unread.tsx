"use client";
import { useEffect, useState } from "react";
export default function Unread() {
  const [count, set] = useState(0);
  useEffect(() => {
    let active = true;
    const update = (e: Event) => set((e as CustomEvent<number>).detail);
    const check = async () => {
      if (document.hidden) return;
      try {
        const response = await fetch("/dashboard/comunidad/mural?unread=1", {
          cache: "no-store",
        });
        const n = response.ok ? await response.json() : 0;
        if (active) set(n);
      } catch {
        /* Navigation remains available offline. */
      }
    };
    void check();
    const timer = setInterval(check, 60000);
    window.addEventListener("vestuario:unread", update);
    return () => {
      active = false;
      clearInterval(timer);
      window.removeEventListener("vestuario:unread", update);
    };
  }, []);
  return count > 0 ? (
    <span
      aria-label={count + " sin leer"}
      className="rounded-full bg-[#8af276] px-2 py-0.5 text-[10px] font-bold text-black"
    >
      {count}
    </span>
  ) : null;
}

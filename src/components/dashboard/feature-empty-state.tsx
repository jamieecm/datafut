import type { LucideIcon } from "lucide-react";

export default function FeatureEmptyState({
  icon: Icon,
  eyebrow,
  title,
  description,
  footer,
}: {
  icon: LucideIcon;
  eyebrow: string;
  title: string;
  description: string;
  footer: string;
}) {
  return (
    <section className="relative overflow-hidden rounded-3xl border border-white/[0.08] bg-[#101610] p-6 sm:p-9">
      <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-[#36D414]/[0.06] blur-3xl" />
      <div className="relative mx-auto flex max-w-xl flex-col items-center text-center">
        <div className="grid h-16 w-16 place-items-center rounded-2xl border border-[#36D414]/20 bg-[#36D414]/[0.07] text-[#78eb68]">
          <Icon size={28} strokeWidth={1.8} />
        </div>
        <p className="mt-5 text-[10px] font-black uppercase tracking-[0.2em] text-[#78eb68]">{eyebrow}</p>
        <h2 className="mt-2 text-2xl font-black tracking-tight text-white">{title}</h2>
        <p className="mt-3 max-w-lg text-sm leading-6 text-gray-400">{description}</p>
        <div className="mt-6 rounded-xl border border-white/[0.06] bg-black/20 px-4 py-3 text-xs leading-5 text-gray-500">
          {footer}
        </div>
      </div>
    </section>
  );
}

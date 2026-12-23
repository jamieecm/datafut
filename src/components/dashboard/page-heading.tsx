import { Sparkles } from "lucide-react";
import type { ReactNode } from "react";

export default function PageHeading({
  label,
  title,
  description,
  children,
}: {
  label: string;
  title: string;
  description?: string;
  children?: ReactNode;
}) {
  return (
    <header className="dashboard-page-heading mb-6 flex flex-wrap items-center justify-between gap-3">
      <div>
        <span className="inline-flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.2em] text-[#8af276]">
          <Sparkles size={13} aria-hidden="true" /> {label}
        </span>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
        {description && <p className="mt-2 max-w-2xl text-sm leading-6 text-gray-400">{description}</p>}
      </div>
      {children}
    </header>
  );
}

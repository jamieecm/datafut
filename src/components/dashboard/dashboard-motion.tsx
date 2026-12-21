"use client";

import { ViewTransition, type ReactNode } from "react";
import { usePathname } from "next/navigation";

export default function DashboardMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <ViewTransition key={pathname} name="dashboard-content" share="dashboard-fade" enter="dashboard-fade" default="none">
      {children}
    </ViewTransition>
  );
}

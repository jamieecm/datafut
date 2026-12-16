import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedProfile } from "@/src/lib/auth/get-authenticated-profile";
import BottomNavigation from "@/src/components/dashboard/bottom-navigation";

export default function DashboardLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <Suspense fallback={<div className="min-h-screen bg-[#090D09]"/>}><DashboardShell>{children}</DashboardShell></Suspense>;
}

async function DashboardShell({ children }: Readonly<{ children: React.ReactNode }>) {
  const { profile } = await getAuthenticatedProfile();
  if (profile?.role === "owner") redirect("/gestion-equipo");
  return <><div className="min-h-screen xl:pl-60">{children}</div><BottomNavigation role={profile?.role || "player"}/></>;
}

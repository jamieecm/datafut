import { Suspense } from "react";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import DashboardMotion from "@/src/components/dashboard/dashboard-motion";
import BottomNavigation from "@/src/components/dashboard/bottom-navigation";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <div className="min-h-screen bg-[#080c09] xl:pl-60">
        <div className="dashboard-content-gutter"><DashboardMotion>{children}</DashboardMotion></div>
      </div>
      <Suspense fallback={null}><Navigation /></Suspense>
    </>
  );
}

async function Navigation() {
  const { profile } = await getAuthenticatedPlayer();
  return <BottomNavigation role={profile.role} />;
}

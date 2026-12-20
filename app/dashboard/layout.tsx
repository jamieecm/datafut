import { Suspense } from "react";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import BottomNavigation from "@/src/components/dashboard/bottom-navigation";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <div className="min-h-screen xl:pl-60">{children}</div>
      <Suspense fallback={null}><Navigation /></Suspense>
    </>
  );
}

async function Navigation() {
  const { profile } = await getAuthenticatedPlayer();
  return <BottomNavigation role={profile.role} />;
}

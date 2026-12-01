import BottomNavigation from "@/src/components/dashboard/bottom-navigation";

export default function DashboardLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <>
      <div className="min-h-screen xl:pl-60">{children}</div>
      <BottomNavigation />
    </>
  );
}

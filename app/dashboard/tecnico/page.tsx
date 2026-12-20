import { access } from "@/src/lib/access";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import CoachWorkspace from "@/src/components/coach/coach-workspace";

export default function CoachPage() {
  return <Suspense fallback={<RouteLoadingSkeleton message="" />}><CoachContent /></Suspense>;
}

async function CoachContent() {
  const { profile } = await getAuthenticatedPlayer();
  const rights = access(profile.role);
  if (!rights.technical) redirect("/dashboard");
  return (
    <main className="min-h-screen bg-[#080c09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={profile.nickname?.trim() || "Cuerpo técnico"} />
      <CoachWorkspace editable={rights.admin} />
    </main>
  );
}

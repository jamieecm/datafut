import { Suspense } from "react";
import { getAuthenticatedCoach } from "@/src/lib/auth/get-authenticated-profile";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import CoachWorkspace from "@/src/components/coach/coach-workspace";

export default function CoachPage() {
  return <Suspense fallback={<RouteLoadingSkeleton message="" />}><CoachContent /></Suspense>;
}

async function CoachContent() {
  const { profile } = await getAuthenticatedCoach();
  return (
    <main className="min-h-screen bg-[#090D09] px-4 py-5 pb-28 text-white sm:px-6 sm:py-8 xl:pb-10">
      <DashboardSubpageHeader nickname={profile.nickname?.trim() || "Cuerpo técnico"} />
      <CoachWorkspace />
    </main>
  );
}

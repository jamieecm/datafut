import { roster } from "./roster";
import { Suspense } from "react";
import Link from "next/link";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import Wall from "./wall";
import PageHeading from "@/src/components/dashboard/page-heading";

export default function CommunityPage() {
  return (
    <Suspense fallback={<RouteLoadingSkeleton message="" />}>
      <Content />
    </Suspense>
  );
}
async function Content() {
  const { supabase, profile, user } = await getAuthenticatedPlayer();
  if (!profile.team_id)
    return (
      <main className="min-h-screen bg-[#080c09] px-4 pt-5 pb-28 text-white sm:px-6 sm:pt-8 xl:pb-10">
        <div className="dashboard-page-container">
        <PageHeading label="Comunidad del equipo" title="Vestuario" />
        <p className="mt-4">Selecciona tu equipo para ver el mural.</p>
        <Link className="text-[#8af276]" href="/dashboard/mi-equipo">
          Ir a Mi Equipo →
        </Link>
        </div>
      </main>
    );
  const { data: team } = await supabase
    .from("teams")
    .select("name,slug")
    .eq("id", profile.team_id)
    .single();
  return (
    <Wall
      key={user.id + profile.team_id}
      viewer={{
        roster:
          profile.role === "admin"
            ? await roster(supabase, profile.team_id)
            : [],
        id: user.id,
        name: profile.nickname,
        role: profile.role,
        team:
          team?.slug === "academia" ? "ACADEMIA SR" : team?.name || "Mi equipo",
      }}
    />
  );
}

import { roster } from "./roster";
import { Suspense } from "react";
import Link from "next/link";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import Wall from "./wall";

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
      <main className="p-8 text-white">
        <h1 className="text-3xl font-black">Vestuario</h1>
        <p className="mt-4">Selecciona tu equipo para ver el mural.</p>
        <Link className="text-[#8af276]" href="/dashboard/mi-equipo">
          Ir a Mi Equipo →
        </Link>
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

import { Suspense } from "react";
import { connection } from "next/server";
import { headers } from "next/headers";
import { createClient } from "@/src/lib/supabase/server";
import AdminAccessPage from "@/src/components/auth/admin-access-page";
import TeamAccessPage from "@/src/components/auth/team-access-page";
import { getTeamColors } from "@/src/lib/team/colors";

export default function AccessPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#090D09]" />}><AccessPageContent /></Suspense>;
}

async function AccessPageContent() {
  await connection();
  const requestHeaders = await headers();
  const teamSlug = requestHeaders.get("x-datafut-team") || "";

  if (!teamSlug) return <AdminAccessPage />;

  const supabase = await createClient();
  const { data } = await supabase
    .from("teams")
    .select("id, name, logo_url, colors")
    .eq("slug", teamSlug)
    .maybeSingle();

  const team = data ? {
    id: data.id,
    name: data.name,
    logoUrl: data.logo_url || "",
    colors: getTeamColors(data.colors),
  } : null;

  return <TeamAccessPage teamSlug={teamSlug} team={team} />;
}

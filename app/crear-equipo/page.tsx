import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createClient } from "@/src/lib/supabase/server";
import CreateTeamForm from "@/src/components/team/create-team-form";

export default function CreateTeamPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#090D09]"/>}><CreateTeamContent /></Suspense>;
}

async function CreateTeamContent() {
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims.sub) redirect("/");
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/");
  const { data: profile } = await supabase.from("profiles").select("team_id").eq("id", data.claims.sub).maybeSingle();
  if (profile?.team_id) redirect("/gestion-equipo");
  return <CreateTeamForm email={user.email ?? ""} />;
}

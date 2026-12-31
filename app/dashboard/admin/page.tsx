import ActivityReview from "./activity-review";
import TeamDuties from "./team-duties";
import RoleHistory from "./role-history";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { access } from "@/src/lib/access";
import Editor from "./editor";
import MemberList from "./member-list";
import PageHeading from "@/src/components/dashboard/page-heading";

export default function Page() {
  return <Suspense fallback={null}><Administration /></Suspense>;
}
const panel="rounded-2xl border border-white/10 bg-white/[.03] p-5";
const labels:Record<string,string>={owner:"Propietario",admin:"Administrador",coach:"DT",player:"Jugador"};
async function Administration() {
  const {user,profile,supabase}=await getAuthenticatedPlayer();
  if (!access(profile.role).admin) redirect("/dashboard");
  const [members, team, squad, history, pending] = await Promise.all([
    supabase.from("profiles").select("id,nickname,role,position,admin_previous_role,onboarding_completed").eq("team_id",profile.team_id).order("nickname"),
    supabase.from("teams").select("name,slug,match_venue,match_opponent").eq("id",profile.team_id).single(),
    supabase.from("team_players").select("id,profile_id,full_name,team_duty").eq("team_id",profile.team_id).eq("is_active",true).order("full_name"),
    supabase.from("training_entries").select("*").eq("team_id",profile.team_id).eq("status","pending").order("submitted_at"),
    supabase.rpc("team_role_history").order("event_id",{ascending:false})
  ]);
  return <main className="min-h-screen bg-[#080c09] px-4 pt-5 pb-28 text-white sm:px-6 sm:pt-8 xl:pb-10">
    <div className="dashboard-page-container space-y-5">
      <PageHeading label="Gestión del equipo" title="Administración" description={`${labels[profile.role]} · ${profile.nickname}`} />
      {profile.role==="admin" && <ActivityReview entries={pending.data} admin={user.id}/>}
      {team.data ? <section className={panel}>
        <h2 className="font-bold">{team.data.slug==="academia"?"ACADEMIA SR":team.data.name} · Próximo partido</h2>
        <Editor venue={team.data.match_venue} opponent={team.data.match_opponent}/>
      </section> : <p>No se pudo consultar el equipo.</p>}
      <section className={panel}>
        {squad.error ? <p role="alert">No se pudieron cargar los cargos.</p> : <TeamDuties players={squad.data || []}/>}
      </section>
      <section className={panel}><RoleHistory events={history.data}/></section>
      <section className={panel}>
        <h2 className="mb-1 text-xl font-black">Integrantes del equipo</h2>
        <p className="mb-5 text-sm text-gray-400">Gestiona los permisos de las cuentas de tu equipo. El propietario y tu propio rol están protegidos.</p>
        {members.error && <p>No se pudo consultar la plantilla.</p>}
        <MemberList members={(members.data || []).map(m=>({
          id:m.id, nickname:m.nickname, role:m.role, position:m.position,
          fullName:squad.data?.find(p=>p.profile_id===m.id)?.full_name || "",
          previousRole:m.admin_previous_role, active:m.onboarding_completed,
          self:m.id===user.id, editable:m.id===user.id || ["coach","player"].includes(m.role)
        }))}/>
      </section>
    </div>
  </main>;
}

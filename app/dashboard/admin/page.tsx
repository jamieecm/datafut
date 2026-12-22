import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { access } from "@/src/lib/access";
import Editor from "./editor";
import MemberList from "./member-list";

export default function Page() {
  return <Suspense fallback={null}><Administration /></Suspense>;
}
const panel="rounded-2xl border border-white/10 bg-white/[.03] p-5";
const labels:Record<string,string>={owner:"Propietario",admin:"Administrador",coach:"DT",player:"Jugador"};
async function Administration() {
  const {user,profile,supabase}=await getAuthenticatedPlayer();
  if (!access(profile.role).admin) redirect("/dashboard");
  const [members, team] = await Promise.all([
    supabase.from("profiles").select("id,nickname,role,position").eq("team_id",profile.team_id).order("nickname"),
    supabase.from("teams").select("name,slug,match_venue,match_opponent").eq("id",profile.team_id).single()
  ]);
  return <main className="min-h-screen bg-[#080c09] px-4 pt-6 pb-28 text-white">
    <div className="mx-auto max-w-4xl space-y-5">
      <p className="text-xs font-bold uppercase tracking-widest text-[#8af276]">{labels[profile.role]} · {profile.nickname}</p>
      <h1 className="text-3xl font-black">Administración</h1>
      {team.data ? <section className={panel}>
        <h2 className="font-bold">{team.data.slug==="academia"?"ACADEMIA SR":team.data.name} · Próximo partido</h2>
        <Editor venue={team.data.match_venue} opponent={team.data.match_opponent}/>
      </section> : <p>No se pudo consultar el equipo.</p>}
      <section className={panel}>
        <h2 className="mb-1 text-xl font-black">Integrantes del equipo</h2>
        <p className="mb-5 text-sm text-gray-400">Consulta los perfiles y roles del equipo.</p>
        {members.error && <p>No se pudo consultar la plantilla.</p>}
        <MemberList members={(members.data || []).map(m=>({
          id:m.id, nickname:m.nickname, role:m.role, position:m.position,
          self:m.id===user.id, editable:m.id===user.id || ["coach","player"].includes(m.role)
        }))}/>
      </section>
    </div>
  </main>;
}

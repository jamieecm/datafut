import {loadLinks} from "./links";
import PhotoBank from "./photo-bank";
import TeamSections from "./team-sections";
import { Goal, Ranking } from "@/src/components/dashboard/competition";
import { calculatePlayerRating, isPlayerPosition } from "@/src/lib/player/rating";
import { Suspense } from "react";
import RouteLoadingSkeleton from "@/src/components/ui/route-loading-skeleton";
import PageHeading from "@/src/components/dashboard/page-heading";
import { Shield, Trophy } from "lucide-react";
import { loadAcademy } from './academy';
import TeamPicker from './team-picker';

const club = "ACADEMIA SR";
const standings = [
  ["Unión Central", 6, 1, 1],
  [club, 5, 2, 1],
  ["Deportivo Sur", 4, 2, 2],
  ["Estrella Norte", 2, 3, 3],
  ["Los Robles", 1, 2, 5],
  ["Atlético Valle", 0, 2, 6],
] as const;
const panel = "rounded-2xl border border-white/[.08] bg-white/[.03] p-5 sm:p-6";
const title = "mb-5 flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-[#8af276]";

export default function Page() {
  return <Suspense fallback={<RouteLoadingSkeleton message="" />}><Team /></Suspense>;
}

async function Team() {
  const context=await loadAcademy();
  const { supabase, user, profile, team: academy, confirmed: assigned, problem } = context;
  const competition=assigned&&!problem?(await supabase.rpc("training_competition")).data:null;
  const links=assigned&&!problem?await loadLinks(context):null;
  const nickname = profile.nickname?.trim() || "Jugador";
  const stats = assigned ? await supabase.from("player_stats")
    .select("pace, shooting, passing, dribbling, defending, physical")
    .eq("player_id", user.id).maybeSingle() : null;
  const player = stats?.data && isPlayerPosition(profile.position) ? {
    name: nickname, position: profile.position, avatar: profile.avatar_url || "",
    attributes: stats.data
  } : null;
  return <main className="min-h-screen bg-[#080c09] px-4 pt-5 pb-28 text-white sm:px-6 sm:pt-8 xl:pb-10">
    <div className="dashboard-page-container space-y-5">
      <PageHeading label="Tu equipo" title="Mi Equipo" description="Consulta tu plantilla, partidos y clasificación.">
        {assigned && <span className="text-xs text-amber-200">Datos deportivos simulados</span>}
      </PageHeading>
      {problem ? <p role="alert" className={panel}>{problem}</p> : !assigned ? <TeamPicker nickname={nickname} /> : <>
        <section className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-lime-200/15 bg-gradient-to-r from-[#173b21] to-[#102217] p-6">
          <div className="flex items-center gap-4"><Shield className="text-[#8af276]" size={42}/>
            <div><h2 className="text-2xl font-black">{club}</h2><p className="mt-1 text-sm text-green-100/75">Liga Metropolitana · Fecha 8 de 10</p></div>
          </div>
          <div className="flex gap-6 text-center">
            <div><strong className="text-4xl text-[#8af276]">2.º</strong><p className="text-xs">Posición</p></div>
            <div className="border-l border-white/15 pl-6"><strong className="text-4xl">17</strong><p className="text-xs">Puntos</p></div>
          </div>
        </section>
        {links?.panel}
        <TeamSections
          goal={<Goal data={competition} admin={profile.role==="admin"} nickname={nickname} team={club}/>}
          training={<Ranking data={competition} card={player?player.position+" · "+calculatePlayerRating(player.position,player.attributes).overall+" OVR":""}/>}
          duties={links?.duties} photoBank={profile.role === "admin" && links?.photoMembers ? <PhotoBank members={links.photoMembers}/> : null}
          linkedName={links?.own} squadNames={links?.names} cards={links?.cards} venue={academy?.match_venue} opponent={academy?.match_opponent}
          readOnly={profile.role === "coach"} player={player} nickname={nickname} account={user.id}>
          <section className={panel}>
            <h2 className={title}><Trophy size={17}/>Tabla de posiciones</h2>
            <table className="w-full text-center text-xs tabular-nums sm:text-sm">
              <thead className="text-gray-400"><tr>{["#","Equipo","PJ","G","E","P","Pts."].map(h=><th key={h} className="pb-3 text-center first:w-7 nth-2:text-left">{h}</th>)}</tr></thead>
              <tbody>{standings.map(([team,w,d,l],i)=><tr key={team} className={team===club?"bg-lime-400/10 font-bold text-lime-300":"border-t border-white/10"}>
                <td className="py-3">{i+1}</td><th scope="row" className="text-left">{team}</th>
                <td>{w+d+l}</td><td>{w}</td><td>{d}</td><td>{l}</td><td className="font-black">{w*3+d}</td>
              </tr>)}</tbody>
            </table>
          </section>
        </TeamSections>
      </>}
    </div>
  </main>;
}

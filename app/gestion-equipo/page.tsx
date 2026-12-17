import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { headers } from "next/headers";
import { createClient } from "@/src/lib/supabase/server";
import { CopyLink } from "@/src/components/team/copy-link";
import { getTeamColors } from "@/src/lib/team/colors";

export default function TeamManagementPage() {
  return <Suspense fallback={<main className="min-h-screen bg-[#090D09]"/>}><TeamManagementContent /></Suspense>;
}

async function TeamManagementContent() {
  await connection();
  const supabase = await createClient();
  const { data: authData, error: claimsError } = await supabase.auth.getClaims();
  if (claimsError || !authData?.claims.sub) redirect("/");
  const { data: profile } = await supabase.from("profiles").select("team_id, role").eq("id", authData.claims.sub).maybeSingle();
  if (!profile?.team_id) redirect("/crear-equipo");
  if (profile.role !== "owner") redirect(profile.role === "coach" ? "/dashboard/tecnico" : "/dashboard");
  const { data: team, error } = await supabase.from("teams").select("name, slug, logo_url, colors").eq("id", profile.team_id).single();
  if (error || !team) throw new Error("No fue posible cargar los datos del equipo.");
  const host = (await headers()).get("host")?.split(":")[0];
  const rootDomain = process.env.NEXT_PUBLIC_ROOT_DOMAIN || "datafut.cl";
  const url = `https://${team.slug}.${rootDomain}`;
  const colors = getTeamColors(team.colors);
  const teamAccent = colors[0] ?? "#00CFE8";
  return <main className="min-h-screen bg-[#090D09] px-4 py-10 text-white"><section className="mx-auto max-w-2xl rounded-3xl border border-white/10 bg-[#0D150D] p-6 sm:p-9">
    <div className="flex items-center gap-4">{team.logo_url ? <img src={team.logo_url} alt={`Escudo de ${team.name}`} className="h-16 w-16 rounded-2xl bg-white p-2 object-contain"/> : <div className="h-16 w-16 rounded-2xl bg-white/5"/>}<div><p className="text-xs font-bold tracking-[.2em]" style={{ color: teamAccent }}>ADMINISTRACIÓN DEL EQUIPO</p><h1 className="mt-1 text-3xl font-black">{team.name}</h1></div></div>
    <div className="mt-7 rounded-2xl border border-white/10 p-5"><p className="text-sm font-bold">Tu espacio Datafut</p><p className="mt-1 break-all text-lg font-black" style={{ color: teamAccent }}>{url}</p><CopyLink url={url}/>{host?.includes("localhost") && <p className="mt-3 text-xs text-amber-200">En desarrollo, el DNS del subdominio estará disponible después de configurarlo.</p>}</div>
    <div className="mt-5 rounded-2xl border border-white/10 p-5"><p className="text-sm font-bold">Identidad visual</p><p className="mt-1 text-xs text-gray-400">Colores principales extraídos del escudo de tu equipo.</p><div className="mt-3 flex flex-wrap gap-3">{colors.map((color) => <span key={color} className="flex items-center gap-2 text-xs text-gray-300"><i className="h-7 w-7 rounded-lg border border-white/15" style={{ backgroundColor: color }}/>{color}</span>)}</div></div>
    <p className="mt-6 text-sm leading-6 text-gray-400">Comparte el enlace con jugadores y entrenadores para que creen su cuenta y se unan a tu equipo.</p>
  </section></main>;
}

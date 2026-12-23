import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { access } from "@/src/lib/access";
import Editor from "../admin/editor";
import PageHeading from "@/src/components/dashboard/page-heading";

export default function Page() {
  return <Suspense fallback={null}><Profile /></Suspense>;
}
async function Profile() {
  const {user,profile}=await getAuthenticatedPlayer();
  if(!access(profile.role).profile) redirect("/dashboard");
  return <main className="min-h-screen bg-[#080c09] px-4 pt-5 pb-28 text-white sm:px-6 sm:pt-8 xl:pb-10">
    <div className="dashboard-page-container space-y-5">
    <PageHeading label="Tu identidad" title="Mi perfil" description="Consulta y actualiza los datos de tu perfil." />
    <section className="rounded-2xl border border-white/10 bg-white/[.03] p-6">
      <Editor manage={false} member={{id:user.id,nickname:profile.nickname,position:profile.position,role:profile.role}}/>
    </section>
    </div>
  </main>;
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getAuthenticatedPlayer } from "@/src/lib/player/get-authenticated-player";
import { access } from "@/src/lib/access";
import DashboardSubpageHeader from "@/src/components/dashboard/subpage-header";
import Editor from "../admin/editor";

export default function Page() {
  return <Suspense fallback={null}><Profile /></Suspense>;
}
async function Profile() {
  const {user,profile}=await getAuthenticatedPlayer();
  if(!access(profile.role).profile) redirect("/dashboard");
  return <main className="min-h-screen bg-[#080c09] px-4 pt-6 pb-28 text-white">
    <DashboardSubpageHeader nickname={profile.nickname}/>
    <section className="mx-auto max-w-2xl rounded-2xl border border-white/10 bg-white/[.03] p-6">
      <h1 className="text-2xl font-black">Mi perfil</h1>
      <Editor manage={false} member={{id:user.id,nickname:profile.nickname,position:profile.position,role:profile.role}}/>
    </section>
  </main>;
}

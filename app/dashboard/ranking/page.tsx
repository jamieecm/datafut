import { redirect } from "next/navigation";

export default function RankingPage() {
  redirect("/dashboard/mi-equipo?seccion=ranking");
}

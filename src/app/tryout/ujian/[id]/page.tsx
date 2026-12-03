import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type HalamanCat, type StatusCat } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import Cat from "./Cat";

async function Isi({ params }: PageProps<"/tryout/ujian/[id]">) {
  const { id } = await params;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const status = await rpc<StatusCat>("status_attempt", { uid: user.id, p_attempt: id }).catch(() => null);
  if (!status) redirect("/tryout");
  if (status.status !== "berjalan") redirect(`/tryout/hasil/${id}`);
  const h1 = await rpc<HalamanCat>("soal_attempt", { uid: user.id, p_attempt: id, p_hal: 1 });
  if (h1.status !== "ok") redirect(`/tryout/hasil/${id}`);
  return <Cat attemptId={id} status={status} halaman1={h1.soal ?? []} />;
}

export default function Ujian(props: PageProps<"/tryout/ujian/[id]">) {
  return <Suspense fallback={<main><p className="muted">Memuat tryout…</p></main>}><Isi {...props} /></Suspense>;
}

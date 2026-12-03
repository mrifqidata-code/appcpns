import { Suspense } from "react";
import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import FormProfil from "./FormProfil";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const db = admin();
  const [{ data: p }, { data: jenis }] = await Promise.all([
    db.from("profil").select("formasi_incaran, jenis_formasi, jenjang, tanggal_ujian_target").eq("user_id", user.id).maybeSingle(),
    db.from("jenis_formasi").select("kode, nama").order("kode"),
  ]);
  return (
    <main>
      <h1>Target kamu</h1>
      <FormProfil
        awal={{ formasi_incaran: p?.formasi_incaran ?? "", jenis_formasi: p?.jenis_formasi ?? "umum", jenjang: p?.jenjang ?? "", tanggal_ujian_target: p?.tanggal_ujian_target ?? "" }}
        jenis={jenis ?? []}
      />
    </main>
  );
}

export default function Profil() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi  /></Suspense>;
}

import { Suspense } from "react";
import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import FormProfil from "./FormProfil";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const db = admin();
  const [{ data: p }, { data: awalJenis, error }] = await Promise.all([
    db.from("profil").select("formasi_incaran, jenis_formasi, jenjang, tanggal_ujian_target").eq("user_id", user.id).maybeSingle(),
    db.from("jenis_formasi").select("kode, nama").order("kode"),
  ]);
  let jenis = awalJenis;
  if (error || !jenis?.length) {
    // Memulihkan sendiri bila data acuan 'umum' hilang dari database; galat asli masuk log.
    if (error) console.error("jenis_formasi gagal dibaca:", error.message);
    const { error: e2 } = await db.from("jenis_formasi").upsert({ kode: "umum", nama: "Formasi umum" }, { onConflict: "kode", ignoreDuplicates: true });
    if (e2) console.error("jenis_formasi gagal diisi:", e2.message);
    jenis = (await db.from("jenis_formasi").select("kode, nama").order("kode")).data;
  }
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

import { Suspense } from "react";
import Link from "next/link";
import { hitungHariKe } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) {
    return (
      <main>
        <h1 style={{ color: "var(--brand)" }}>KisiCPNS</h1>
        <p className="muted">Tahu persis berapa poin lagi ke ambang batas SKD, dan latihan apa yang menutupnya.</p>
        <Link className="tombol utama" href="/masuk">Masuk atau daftar</Link>
      </main>
    );
  }
  const { data: p } = await admin().from("profil").select("nama, formasi_incaran, tanggal_ujian_target").eq("user_id", user.id).maybeSingle();
  const hari = p?.tanggal_ujian_target ? hitungHariKe(p.tanggal_ujian_target) : null;
  return (
    <main>
      <h1>Hai, {p?.nama ?? "peserta"}</h1>
      {p?.formasi_incaran ? (
        <p className="muted">
          {hari === null ? "" : hari >= 0 ? `SKD target: ${hari} hari lagi · ` : "Tanggal target sudah lewat · "}
          {p.formasi_incaran}
        </p>
      ) : null}
      <Link className="tombol utama" href="/latihan">Mulai latihan</Link>
      <Link className="tombol" href="/profil" style={{ marginTop: 10 }}>Ubah target</Link>
    </main>
  );
}

export default function Home() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi  /></Suspense>;
}

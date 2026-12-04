import Link from "next/link";
import { Suspense } from "react";
import { aktor } from "@/lib/cms";

async function Isi() {
  const { peran, superAdmin } = await aktor();
  const bisa = (p: string) => superAdmin || peran.includes(p);
  return (
    <main className="admin">
      <h1>Admin</h1>
      <p className="muted">Peran: {peran.length ? peran.join(", ") : "belum ada"}</p>
      <div className="kolom">
        {bisa("editor_konten") && <Link className="baris" href="/admin/soal">Bank soal</Link>}
        {bisa("editor_konten") && <Link className="baris" href="/admin/paket">Paket tryout</Link>}
        {bisa("reviewer") && <Link className="baris" href="/admin/review">Antrean review</Link>}
        {superAdmin && <Link className="baris" href="/admin/konfigurasi">Konfigurasi ujian</Link>}
        {peran.length === 0 && <p className="muted">Akunmu belum punya peran admin. Minta super admin menambahkannya.</p>}
      </div>
    </main>
  );
}
export default function Admin() { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>; }

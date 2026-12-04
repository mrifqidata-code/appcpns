import Link from "next/link";
import { Suspense } from "react";
import { aktor, type RingkasPaket } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { buatPaketAksi } from "../actions";

async function Isi({ searchParams }: PageProps<"/admin/paket">) {
  const { uid } = await aktor("editor_konten");
  const { galat } = await searchParams;
  const daftar = await rpc<RingkasPaket[]>("cms_daftar_paket", { uid });
  return (
    <main className="admin">
      <h1>Paket tryout</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      <form action={buatPaketAksi} className="kartu">
        <strong>Buat paket baru</strong>
        <span className="muted">Diisi otomatis dengan soal terbit sesuai jumlah per subtes di konfigurasi yang berlaku. Soal yang belum dipakai paket lain didahulukan.</span>
        <label htmlFor="nama">Nama paket</label>
        <input id="nama" name="nama" required placeholder="Tryout SKD 2" />
        <label htmlFor="min_tier">Bisa diakses mulai tier</label>
        <select id="min_tier" name="min_tier" defaultValue="premium">
          <option value="gratis">Gratis</option>
          <option value="premium">Premium</option>
          <option value="pro">Pro</option>
        </select>
        <button className="tombol utama">Buat paket</button>
      </form>
      <div className="kolom">
        {daftar.length === 0 && <p className="muted">Belum ada paket.</p>}
        {daftar.map((p) => (
          <Link key={p.id} href={`/admin/paket/${p.id}`} className="kartu" style={{ textDecoration: "none", color: "inherit" }}>
            <strong>{p.nama}</strong>
            <span className="muted">{p.status} · tier {p.min_tier} · {p.jumlah_soal} soal</span>
            {!p.sesuai && <span className="galat">Jumlah soal belum sesuai konfigurasi</span>}
          </Link>
        ))}
      </div>
      <Link href="/admin">Kembali</Link>
    </main>
  );
}
export default function Paket(props: PageProps<"/admin/paket">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

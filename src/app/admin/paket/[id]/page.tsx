import Link from "next/link";
import { Suspense } from "react";
import { aktor, type DetailPaket } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { simpanPaketAksi } from "../../actions";

// Nilai input datetime-local dalam WIB
const wibInput = (t: string | null) => (t ? new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 16).replace(" ", "T") : "");

async function Isi({ params, searchParams }: PageProps<"/admin/paket/[id]">) {
  const { id } = await params;
  const { galat, ok } = await searchParams;
  const { uid } = await aktor("editor_konten");
  const p = await rpc<DetailPaket>("cms_detail_paket", { uid, p_id: id });
  return (
    <main className="admin">
      <h1>{p.nama} · {p.status}</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {ok && <p className="info" role="status">Tersimpan.</p>}
      <div className="kartu">
        <strong>Komposisi soal</strong>
        {p.komposisi.map((k) => <span key={k.subtes} className={k.ada === k.target ? "muted" : "galat"}>{k.subtes}: {k.ada} dari {k.target} soal</span>)}
        {!p.sesuai && <span className="galat">Belum sesuai konfigurasi, jadi belum bisa diterbitkan.</span>}
      </div>
      <form action={simpanPaketAksi} className="kolom">
        <input type="hidden" name="id" value={p.id} />
        <label htmlFor="nama">Nama paket</label>
        <input id="nama" name="nama" defaultValue={p.nama} required />
        <label htmlFor="min_tier">Bisa diakses mulai tier</label>
        <select id="min_tier" name="min_tier" defaultValue={p.min_tier}>
          <option value="gratis">Gratis</option>
          <option value="premium">Premium</option>
          <option value="pro">Pro</option>
        </select>
        <div className="grid2">
          <div className="kolom"><label htmlFor="jadwal_buka">Dibuka (WIB, boleh kosong)</label><input id="jadwal_buka" name="jadwal_buka" type="datetime-local" defaultValue={wibInput(p.jadwal_buka)} /></div>
          <div className="kolom"><label htmlFor="jadwal_tutup">Ditutup (WIB, boleh kosong)</label><input id="jadwal_tutup" name="jadwal_tutup" type="datetime-local" defaultValue={wibInput(p.jadwal_tutup)} /></div>
        </div>
        <button className="tombol utama" name="aksi" value="terbit">Simpan dan terbitkan</button>
        <button className="tombol" name="aksi" value="draf">Simpan sebagai draf</button>
        <button className="tombol bahaya" name="aksi" value="arsip">Arsipkan</button>
      </form>
      <Link href="/admin/paket">Kembali</Link>
    </main>
  );
}
export default function DetailPaketHalaman(props: PageProps<"/admin/paket/[id]">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

import Link from "next/link";
import { Suspense } from "react";
import { aktor } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { buatKonfigurasiAksi, tambahJenisFormasiAksi } from "../actions";

type Ringkas = { id: string; versi: number; status: string; berlaku_mulai: string | null; durasi_menit: number; perlu_verifikasi: boolean; berlaku_sekarang: boolean; jumlah_soal: number };
const wib = (t: string | null) => (t ? new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" }) : "belum diatur");

async function Isi({ searchParams }: PageProps<"/admin/konfigurasi">) {
  const { uid, superAdmin } = await aktor();
  const { galat, ok } = await searchParams;
  const daftar = await rpc<Ringkas[]>("cms_daftar_konfigurasi", { uid });
  return (
    <main className="admin">
      <h1>Konfigurasi ujian</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {ok && <p className="info" role="status">{String(ok) === "aktif" ? "Konfigurasi diaktifkan." : String(ok)}</p>}
      <form action={buatKonfigurasiAksi}><button className="tombol utama">Buat versi baru dari yang berlaku</button></form>
      <div className="kolom">
        {daftar.map((k) => (
          <Link key={k.id} href={`/admin/konfigurasi/${k.id}`} className="kartu" style={{ textDecoration: "none", color: "inherit" }}>
            <strong>Versi {k.versi} · {k.status}{k.berlaku_sekarang ? " · berlaku sekarang" : ""}</strong>
            <span className="muted">{k.jumlah_soal} soal · {k.durasi_menit} menit · mulai {wib(k.berlaku_mulai)}</span>
            {k.perlu_verifikasi && <span className="galat">Perlu verifikasi dengan aturan resmi</span>}
          </Link>
        ))}
      </div>
      {superAdmin && (
        <form action={tambahJenisFormasiAksi} className="kolom">
          <h2>Tambah jenis formasi</h2>
          <label htmlFor="kode">Kode (contoh: disabilitas)</label>
          <input id="kode" name="kode" required pattern="[a-z][a-z0-9_]{1,30}" autoCapitalize="none" />
          <label htmlFor="nama">Nama tampilan</label>
          <input id="nama" name="nama" required minLength={3} maxLength={60} />
          <button className="tombol">Tambah jenis formasi</button>
        </form>
      )}
      <Link href="/admin">Kembali</Link>
    </main>
  );
}
export default function Konfigurasi(props: PageProps<"/admin/konfigurasi">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

import Link from "next/link";
import { Suspense } from "react";
import { aktor, type DetailKonfigurasi } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { buatKonfigurasiAksi, simpanKonfigurasiAksi } from "../../actions";

// Nilai input datetime-local dalam WIB
const wibInput = (t: string | null) => (t ? new Date(t).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 16).replace(" ", "T") : "");

async function Isi({ params, searchParams }: PageProps<"/admin/konfigurasi/[id]">) {
  const { id } = await params;
  const { galat, ok } = await searchParams;
  const { uid } = await aktor();
  const k = await rpc<DetailKonfigurasi>("cms_detail_konfigurasi", { uid, p_id: id });
  const draf = k.status === "draf";
  const nilai = (f: string, s: string) => k.ambang.find((a) => a.jenis_formasi === f && a.subtes_kode === s)?.nilai ?? "";
  return (
    <main className="admin">
      <h1>Konfigurasi versi {k.versi} · {k.status}</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {ok && <p className="info" role="status">Tersimpan.</p>}
      {!draf && <p className="muted">Versi ini sudah dipakai dan terkunci. Untuk mengubah aturan, buat versi baru.</p>}
      <form action={simpanKonfigurasiAksi} className="kolom">
        <fieldset disabled={!draf} style={{ border: 0, padding: 0, margin: 0 }} className="kolom">
          <input type="hidden" name="id" value={k.id} />
          <input type="hidden" name="subtes" value={k.subtes.map((s) => s.subtes_kode).join(",")} />
          <input type="hidden" name="formasi" value={k.formasi.map((f) => f.kode).join(",")} />
          <div className="grid2">
            <div className="kolom"><label htmlFor="durasi_menit">Durasi (menit)</label><input id="durasi_menit" name="durasi_menit" type="number" min={1} defaultValue={k.durasi_menit} required /></div>
            <div className="kolom"><label htmlFor="durasi_menit_akses">Durasi mode aksesibilitas</label><input id="durasi_menit_akses" name="durasi_menit_akses" type="number" min={1} defaultValue={k.durasi_menit_akses ?? ""} /></div>
          </div>
          <label htmlFor="berlaku_mulai">Berlaku mulai (WIB)</label>
          <input id="berlaku_mulai" name="berlaku_mulai" type="datetime-local" defaultValue={wibInput(k.berlaku_mulai)} />
          <h2>Subtes</h2>
          {k.subtes.map((s) => (
            <div key={s.subtes_kode} className="kartu">
              <strong>{s.subtes_kode}</strong>
              <div className="grid2">
                <div className="kolom"><label htmlFor={`jumlah_${s.subtes_kode}`}>Jumlah soal</label><input id={`jumlah_${s.subtes_kode}`} name={`jumlah_${s.subtes_kode}`} type="number" min={0} defaultValue={s.jumlah_soal} required /></div>
                <div className="kolom"><label htmlFor={`mode_${s.subtes_kode}`}>Mode skor</label>
                  <select id={`mode_${s.subtes_kode}`} name={`mode_${s.subtes_kode}`} defaultValue={s.mode_skor}><option value="benar_salah">Benar/salah</option><option value="skor_opsi">Skor per opsi</option></select></div>
                <div className="kolom"><label htmlFor={`benar_${s.subtes_kode}`}>Bobot benar</label><input id={`benar_${s.subtes_kode}`} name={`benar_${s.subtes_kode}`} type="number" defaultValue={s.bobot_benar} /></div>
                <div className="kolom"><label htmlFor={`salah_${s.subtes_kode}`}>Bobot salah</label><input id={`salah_${s.subtes_kode}`} name={`salah_${s.subtes_kode}`} type="number" defaultValue={s.bobot_salah} /></div>
                <div className="kolom"><label htmlFor={`kosong_${s.subtes_kode}`}>Bobot kosong</label><input id={`kosong_${s.subtes_kode}`} name={`kosong_${s.subtes_kode}`} type="number" defaultValue={s.bobot_kosong} /></div>
              </div>
            </div>
          ))}
          <h2>Ambang batas per jenis formasi</h2>
          {k.formasi.map((f) => (
            <div key={f.kode} className="kartu">
              <strong>{f.nama}</strong>
              <div className="grid2">
                {k.subtes.map((s) => (
                  <div key={s.subtes_kode} className="kolom"><label htmlFor={`amb_${f.kode}_${s.subtes_kode}`}>{s.subtes_kode}</label>
                    <input id={`amb_${f.kode}_${s.subtes_kode}`} name={`amb_${f.kode}_${s.subtes_kode}`} type="number" min={0} defaultValue={nilai(f.kode, s.subtes_kode)} /></div>
                ))}
              </div>
            </div>
          ))}
          <label htmlFor="sumber">Sumber aturan</label>
          <input id="sumber" name="sumber" defaultValue={k.sumber ?? ""} placeholder="Nomor dan tahun peraturan" />
          <label htmlFor="catatan">Catatan</label>
          <textarea id="catatan" name="catatan" defaultValue={k.catatan ?? ""} />
          <label><input type="checkbox" name="perlu_verifikasi" defaultChecked={k.perlu_verifikasi} /> Perlu verifikasi dengan aturan resmi</label>
          <button className="tombol" name="aksi" value="simpan">Simpan draf</button>
          <button className="tombol utama" name="aksi" value="aktifkan">Simpan dan aktifkan</button>
          <button className="tombol bahaya" name="aksi" value="hapus">Hapus draf</button>
        </fieldset>
      </form>
      {!draf && <form action={buatKonfigurasiAksi}><input type="hidden" name="dari" value={k.id} /><button className="tombol utama">Buat versi baru dari versi ini</button></form>}
      <Link href="/admin/konfigurasi">Kembali</Link>
    </main>
  );
}
export default function DetailKonfigurasi(props: PageProps<"/admin/konfigurasi/[id]">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

import Link from "next/link";
import { Suspense } from "react";
import { admin } from "@/lib/supabase/admin";
import { aktor, type DetailSoal } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { hapusGambarAksi, reviewAksi, simpanSoalAksi, tinjauLaporanAksi, unggahGambarAksi } from "../../actions";
import TeksOpsi from "@/app/TeksOpsi";

const L = ["A", "B", "C", "D", "E"];

async function Isi({ params, searchParams }: PageProps<"/admin/soal/[id]">) {
  const { id } = await params;
  const { galat, ok } = await searchParams;
  const { uid, peran, superAdmin } = await aktor("editor_konten", "reviewer");
  const bisa = (p: string) => superAdmin || peran.includes(p);
  const baru = id === "baru";
  const d = baru ? null : await rpc<DetailSoal>("cms_detail_soal", { uid, p_soal: id });
  const topik = (await admin().from("sub_topik").select("id, nama, subtes_kode").order("subtes_kode").order("nama")).data ?? [];
  const bisaEdit = bisa("editor_konten") && (baru || d?.status === "draf" || d?.status === "ditolak");
  const opsi = (l: string) => d?.opsi.find((o) => o.label === l);
  const tahap = d?.status === "review_1" ? 1 : d?.status === "review_2" ? 2 : 0;
  const sudahReview = d?.review.some((r) => r.saya && r.versi === d.versi);
  const bisaReview = bisa("reviewer") && tahap > 0 && !d?.milikku && !sudahReview;
  return (
    <main className="admin">
      <h1>{baru ? "Soal baru" : `Soal · ${d?.status} · v${d?.versi}`}</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {ok && <p className="info" role="status">Tersimpan.</p>}
      {d?.status === "ditolak" && <p className="galat">Ditolak: {d.review.filter((r) => r.keputusan === "tolak").at(-1)?.catatan}</p>}
      {bisaEdit ? (
        <form action={simpanSoalAksi} className="kolom">
          <input type="hidden" name="id" value={d?.id ?? ""} />
          <label htmlFor="sub_topik">Sub-topik</label>
          <select id="sub_topik" name="sub_topik" defaultValue={d?.sub_topik_id} required>
            {topik.map((t) => <option key={t.id} value={t.id}>{t.subtes_kode} · {t.nama}</option>)}
          </select>
          <label htmlFor="kesulitan">Kesulitan</label>
          <select id="kesulitan" name="kesulitan" defaultValue={d?.kesulitan ?? 2}><option value="1">Mudah</option><option value="2">Sedang</option><option value="3">Sulit</option></select>
          <label htmlFor="teks">Soal</label>
          <textarea id="teks" name="teks" defaultValue={d?.teks} required />
          <p className="muted">TWK/TIU: pilih satu kunci. TKP: isi skor 1-5 yang berbeda di tiap opsi. Kolom yang tidak dipakai subtesnya diabaikan.</p>
          {L.map((l) => (
            <div key={l} className="grid2">
              <input name={`opsi_${l}`} aria-label={`Opsi ${l}`} placeholder={`Opsi ${l}`} defaultValue={opsi(l)?.teks} />
              <label><input type="radio" name="kunci" value={l} defaultChecked={opsi(l)?.benar} /> Kunci</label>
              <select name={`skor_${l}`} aria-label={`Skor ${l}`} defaultValue={opsi(l)?.skor ?? ""}><option value="">Skor</option>{[1, 2, 3, 4, 5].map((n) => <option key={n}>{n}</option>)}</select>
            </div>
          ))}
          <label htmlFor="pembahasan">Pembahasan</label>
          <textarea id="pembahasan" name="pembahasan" defaultValue={d?.pembahasan?.teks} />
          <label htmlFor="rujukan">Rujukan pembahasan</label>
          <input id="rujukan" name="rujukan" defaultValue={d?.pembahasan?.rujukan ?? ""} />
          <label htmlFor="sumber">Sumber soal</label>
          <input id="sumber" name="sumber" defaultValue={d?.sumber ?? ""} />
          <button className="tombol" name="aksi" value="simpan">Simpan draf</button>
          <button className="tombol utama" name="aksi" value="ajukan">Simpan dan ajukan review</button>
        </form>
      ) : d && (
        <div className="kartu">
          <span className="muted">{d.subtes} · {d.sub_topik}</span>
          <div className="soal">{d.teks.split("\n").map((b, i) => <p key={i}>{b}</p>)}</div>
          {d.gambar_url && <img src={d.gambar_url} alt="Gambar soal" className="gambar-soal" />}
          {d.opsi.map((o) => <div key={o.label} className={o.benar ? "opsi benar" : "opsi"}><b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />{o.skor !== null && ` · skor ${o.skor}`}</div>)}
          <strong>Pembahasan</strong>
          <p>{d.pembahasan?.teks}</p>
          {d.pembahasan?.rujukan && <p className="muted">Rujukan: {d.pembahasan.rujukan}</p>}
          {d.review.length > 0 && <><strong>Riwayat review</strong>{d.review.map((r, i) => <p key={i} className="muted">v{r.versi} tahap {r.tahap}: {r.keputusan}{r.catatan ? `, ${r.catatan}` : ""}</p>)}</>}
        </div>
      )}
      {d && bisaEdit && (
        <section className="kartu">
          <strong>Gambar soal</strong>
          {d.gambar_url ? <img src={d.gambar_url} alt="Gambar soal" className="gambar-soal" /> : <span className="muted">Belum ada gambar.</span>}
          <form action={unggahGambarAksi} className="kolom">
            <input type="hidden" name="id" value={d.id} />
            <label htmlFor="gambar">Unggah gambar (PNG, JPG, atau WebP, maks 2 MB)</label>
            <input id="gambar" name="gambar" type="file" accept="image/png,image/jpeg,image/webp" required />
            <button className="tombol">Unggah</button>
          </form>
          {d.gambar_url && <form action={hapusGambarAksi}><input type="hidden" name="id" value={d.id} /><button className="tombol bahaya">Hapus gambar</button></form>}
        </section>
      )}
      {bisaReview && (
        <form action={reviewAksi} className="kolom">
          <h2>Review tahap {tahap}</h2>
          <input type="hidden" name="id" value={d!.id} /><input type="hidden" name="tahap" value={tahap} />
          <label><input type="radio" name="keputusan" value="setuju" defaultChecked /> Setuju: kunci, pembahasan, dan kisi-kisi sudah benar</label>
          <label><input type="radio" name="keputusan" value="tolak" /> Tolak (catatan wajib)</label>
          <textarea name="catatan" aria-label="Catatan review" placeholder="Catatan untuk penulis" />
          <button className="tombol utama">Kirim review</button>
        </form>
      )}
      {d?.status === "disembunyikan" && bisa("reviewer") && (
        <form action={tinjauLaporanAksi} className="kolom">
          <h2>Soal dilaporkan pengguna</h2>
          <input type="hidden" name="id" value={d.id} />
          <button className="tombol" name="valid" value="ya">Laporan valid: kembalikan ke perbaikan</button>
          <button className="tombol" name="valid" value="tidak">Laporan tidak valid: terbitkan lagi</button>
        </form>
      )}
      <Link href="/admin/soal">Kembali</Link>
    </main>
  );
}
export default function DetailSoalHalaman(props: PageProps<"/admin/soal/[id]">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

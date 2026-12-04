import Link from "next/link";
import { Suspense } from "react";
import { aktor } from "@/lib/cms";
import { imporSoalAksi } from "../../actions";

async function Isi({ searchParams }: PageProps<"/admin/soal/impor">) {
  await aktor("editor_konten");
  const { galat, masuk, gagal, rinci } = await searchParams;
  return (
    <main className="admin">
      <h1>Impor soal dari CSV</h1>
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {masuk !== undefined && (
        <div role="status" className="kartu">
          <strong>{String(masuk)} soal masuk sebagai draf{Number(gagal) > 0 ? `, ${String(gagal)} dilewati` : ""}.</strong>
          {rinci && <span className="galat">{String(rinci)}</span>}
          <Link href="/admin/soal?status=draf">Lihat draf</Link>
        </div>
      )}
      <form action={imporSoalAksi} className="kartu">
        <label htmlFor="csv">File CSV (maks 2 MB, maks 300 baris)</label>
        <input id="csv" name="csv" type="file" accept=".csv,text/csv" required />
        <button className="tombol utama">Impor</button>
      </form>
      <div className="kartu">
        <strong>Format file</strong>
        <span className="muted">Baris pertama berisi nama kolom. Pemisah koma atau titik koma, keduanya dikenali.</span>
        <ul>
          <li><b>Wajib:</b> sub_topik (slug, misalnya pilar-negara atau pelayanan-publik), teks, opsi_a, opsi_b, opsi_c, opsi_d, opsi_e</li>
          <li><b>TWK dan TIU:</b> kunci (isi A sampai E)</li>
          <li><b>TKP:</b> skor_a sampai skor_e (angka 1 sampai 5, berbeda tiap opsi)</li>
          <li><b>Opsional:</b> kesulitan (1 sampai 3), pembahasan, rujukan, sumber, gambar_url (alamat gambar soal yang diawali /soal/ atau https://)</li>
        </ul>
        <span className="muted">Soal masuk sebagai draf, lalu lewat alur biasa: ajukan, review dua orang. Soal yang teksnya sama dengan soal yang sudah ada dilewati. Gambar diunggah satu per satu di halaman soal setelah diimpor.</span>
      </div>
      <Link href="/admin/soal">Kembali</Link>
    </main>
  );
}
export default function Impor(props: PageProps<"/admin/soal/impor">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

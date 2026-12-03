import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { daftarSubTopik, kuotaPengguna } from "@/lib/latihan";
import { penggunaSaatIni } from "@/lib/supabase/server";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [topik, kuota] = await Promise.all([daftarSubTopik(), kuotaPengguna(user.id)]);
  const subtes = [...new Set(topik.map((t) => t.subtes_kode))];
  return (
    <main>
      <h1>Latihan</h1>
      <p className="muted">{kuota.sisa === null ? "Latihan tanpa batas." : `Sisa kuota hari ini: ${kuota.sisa} dari ${kuota.batas} soal.`}</p>
      {subtes.map((s) => (
        <section key={s} className="kolom">
          <h2>{s}</h2>
          {topik.filter((t) => t.subtes_kode === s).map((t) => t.jumlah > 0 ? (
            <Link key={t.id} href={`/latihan/${t.slug}`} className="baris">
              <span>{t.nama}</span><span className="muted">{t.jumlah} soal</span>
            </Link>
          ) : (
            <div key={t.id} className="baris mati"><span>{t.nama}</span><span className="muted">Segera hadir</span></div>
          ))}
        </section>
      ))}
    </main>
  );
}

export default function Latihan() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

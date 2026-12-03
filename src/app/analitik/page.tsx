import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Analitik } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const a = await rpc<Analitik>("analitik_pro", { uid: user.id });
  if (a.status === "terkunci") {
    return (
      <main>
        <h1>Analitik</h1>
        <div className="kartu">
          <p>Analitik tren skor dan sub-topik terlemah tersedia untuk paket Pro.</p>
          <Link className="tombol utama" href="/langganan">Lihat paket Pro</Link>
        </div>
      </main>
    );
  }
  return (
    <main>
      <h1>Analitik</h1>
      <section className="kolom">
        <h2>Tren tryout</h2>
        {a.tren.length === 0 && <p className="muted">Belum ada tryout selesai.</p>}
        {a.tren.map((t) => (
          <Link key={t.attempt_id} href={`/tryout/hasil/${t.attempt_id}`} className="baris">
            <span>{t.paket} #{t.ke}</span><span>TWK {t.twk} · TIU {t.tiu} · TKP {t.tkp} = {t.total}</span>
          </Link>
        ))}
      </section>
      <section className="kolom">
        <h2>Sub-topik, terlemah dulu</h2>
        {a.sub_topik.length === 0 && <p className="muted">Belum ada soal yang dijawab.</p>}
        {a.sub_topik.map((s) => (
          <div key={s.nama} className="baris"><span>{s.subtes} · {s.nama} ({s.jumlah} soal)</span><b>{s.persen}%</b></div>
        ))}
      </section>
      <Link className="tombol" href="/tryout">Kembali</Link>
    </main>
  );
}

export default function Analitik() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

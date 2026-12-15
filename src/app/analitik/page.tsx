import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Analitik } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const a = await rpc<Analitik>("analitik_pro", { uid: user.id });
  if (a.status === "terkunci") {
    return (
      <main>
        <HeaderHalaman judul="Analitik" />
        <div className="kartu">
          <p>Analitik tren skor dan sub-topik terlemah tersedia untuk paket Pro.</p>
          <Link className="tombol utama" href="/langganan">Lihat paket Pro</Link>
        </div>
      </main>
    );
  }
  return (
    <main>
      <HeaderHalaman judul="Analitik" />
      <section className="kolom">
        <h2>Tren tryout</h2>
        {a.tren.length === 0 && <p className="muted">Belum ada tryout selesai.</p>}
        {a.tren.map((t) => (
          <Link key={t.attempt_id} href={`/tryout/hasil/${t.attempt_id}`} className="baris">
            <span>{t.paket} #{t.ke}</span>
            <span className="muted">TWK {t.twk} · TIU {t.tiu} · TKP {t.tkp} = <b style={{ color: "var(--fg)" }}>{t.total}</b></span>
          </Link>
        ))}
      </section>
      <section className="kolom">
        <h2>Sub-topik, terlemah dulu</h2>
        {a.sub_topik.length === 0 && <p className="muted">Belum ada soal yang dijawab.</p>}
        {a.sub_topik.map((s) => {
          const warna = s.persen < 50 ? "bahaya" : s.persen < 75 ? "peringatan" : "sukses";
          return (
            <div key={s.nama} className="baris baris-tumpuk">
              <div className="baris-aksi">
                <span>{s.subtes} · {s.nama} <span className="muted">({s.jumlah} soal)</span></span>
                <span className={`lencana ${warna}`}>{s.persen}%</span>
              </div>
              <div className="progress-wrap" aria-hidden="true">
                <div className={`progress-bar ${warna}`} style={{ width: `${Math.min(100, Math.max(0, s.persen))}%` }} />
              </div>
            </div>
          );
        })}
      </section>
    </main>
  );
}

export default function Analitik() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

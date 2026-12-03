import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type PaketTryout, type Riwayat } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { mulaiAksi } from "./actions";

const INFO: Record<string, string> = {
  terkunci: "Paket ini belum terbuka untuk akunmu.",
  belum_buka: "Paket ini belum dibuka.",
  sudah_tutup: "Paket ini sudah ditutup.",
  tidak_tersedia: "Paket tidak tersedia.",
};

async function Isi({ searchParams }: PageProps<"/tryout">) {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const { info } = await searchParams;
  const [paket, riwayat] = await Promise.all([
    rpc<PaketTryout[]>("daftar_paket", { uid: user.id }),
    rpc<Riwayat[]>("riwayat_tryout", { uid: user.id, n: 10 }),
  ]);
  return (
    <main>
      <h1>Tryout</h1>
      <nav style={{ display: "flex", gap: 16 }}><Link href="/langganan">Paket</Link><Link href="/analitik">Analitik</Link></nav>
      {typeof info === "string" && INFO[info] && <p role="alert" className="galat">{INFO[info]}</p>}
      <div className="kolom">
        {paket.length === 0 && <p className="muted">Belum ada paket tryout.</p>}
        {paket.map((p) => (
          <div key={p.id} className="kartu">
            <strong>{p.nama}</strong>
            <span className="muted">{p.jumlah_soal} soal{p.durasi_menit ? ` · ${p.durasi_menit} menit` : ""}</span>
            {p.berjalan ? (
              <Link className="tombol utama" href={`/tryout/ujian/${p.berjalan}`}>Lanjutkan tryout</Link>
            ) : p.status === "ok" ? (
              <form action={mulaiAksi.bind(null, p.id, false)}><button className="tombol utama">{p.percobaan ? "Kerjakan lagi" : "Mulai tryout"}</button></form>
            ) : (
              <div className="tombol mati" role="note">{p.status === "terkunci" ? "Terkunci" : INFO[p.status]}</div>
            )}
          </div>
        ))}
      </div>
      {riwayat.length > 0 && (
        <section className="kolom">
          <h2>Riwayat</h2>
          {riwayat.map((r) => (
            <Link key={r.attempt_id} href={`/tryout/hasil/${r.attempt_id}`} className="baris">
              <span>{r.paket} #{r.attempt_ke}</span><span>{r.total} · {r.lulus ? "lolos" : "belum lolos"}</span>
            </Link>
          ))}
        </section>
      )}
    </main>
  );
}

export default function Tryout(props: PageProps<"/tryout">) {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type PaketTryout, type Riwayat } from "@/lib/tryout";
import { skorTerbaikPerPaket } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import TombolMulai from "./TombolMulai";

const INFO: Record<string, string> = {
  terkunci: "Paket ini belum terbuka untuk akunmu.",
  belum_buka: "Paket ini belum dibuka.",
  sudah_tutup: "Paket ini sudah ditutup.",
  tidak_tersedia: "Paket tidak tersedia.",
};

const LABEL_TIER: Record<string, { teks: string; kelas: string }> = {
  gratis: { teks: "Gratis", kelas: "sukses" },
  premium: { teks: "Premium", kelas: "brand" },
  pro: { teks: "Pro", kelas: "peringatan" },
};

async function Isi({ searchParams }: PageProps<"/tryout">) {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const { info } = await searchParams;
  const [paket, riwayat, terbaik] = await Promise.all([
    rpc<PaketTryout[]>("daftar_paket", { uid: user.id }),
    rpc<Riwayat[]>("riwayat_tryout", { uid: user.id, n: 10 }),
    skorTerbaikPerPaket(user.id),
  ]);
  return (
    <main>
      <HeaderHalaman judul="Tryout SKD" />
      <nav className="nav-ringkas" aria-label="Tautan terkait">
        <Link href="/langganan">Langganan</Link>
        <Link href="/analitik">Analitik</Link>
      </nav>
      {typeof info === "string" && INFO[info] && <p role="alert" className="galat" style={{ marginBottom: 12 }}>{INFO[info]}</p>}
      <div className="kolom">
        {paket.length === 0 && <p className="muted">Belum ada paket tryout.</p>}
        {paket.map((p) => {
          const tier = LABEL_TIER[p.min_tier] ?? { teks: p.min_tier, kelas: "netral" };
          const best = terbaik[p.id];
          return (
            <div key={p.id} className={`kartu ${p.berjalan ? "aktif" : ""}`}>
              <div className="baris-aksi">
                <strong>{p.nama}</strong>
                <div className="baris-aksi" style={{ gap: 6 }}>
                  <span className={`lencana ${tier.kelas}`}>{tier.teks}</span>
                  {p.berjalan && <span className="lencana peringatan">Berjalan</span>}
                </div>
              </div>
              <div className="baris-aksi">
                <span className="muted">{p.jumlah_soal} soal{p.durasi_menit ? ` · ${p.durasi_menit} menit` : ""}</span>
                {best && (
                  <span className={`lencana ${best.lulus ? "sukses" : "bahaya"}`}>
                    Terbaik {best.total} · {best.lulus ? "Lolos" : "Belum lolos"}
                  </span>
                )}
              </div>
              {p.berjalan ? (
                <Link className="tombol utama" href={`/tryout/ujian/${p.berjalan}`}>Lanjutkan tryout</Link>
              ) : p.status === "ok" ? (
                <TombolMulai
                  paketId={p.id}
                  nama={p.nama}
                  jumlahSoal={p.jumlah_soal}
                  durasiMenit={p.durasi_menit}
                  label={p.percobaan ? "Kerjakan lagi" : "Mulai tryout"}
                />
              ) : p.status === "terkunci" ? (
                <Link className="tombol" href="/langganan">Terkunci · Buka dengan {tier.teks}</Link>
              ) : (
                <div className="tombol mati" role="note">{INFO[p.status]}</div>
              )}
            </div>
          );
        })}
      </div>
      {riwayat.length > 0 && (
        <section className="kolom">
          <h2>Riwayat</h2>
          {riwayat.map((r) => (
            <Link key={r.attempt_id} href={`/tryout/hasil/${r.attempt_id}`} className="baris">
              <span>{r.paket} #{r.attempt_ke}</span>
              <span className="baris-aksi" style={{ gap: 8 }}>
                <strong>{r.total}</strong>
                <span className={`lencana ${r.lulus ? "sukses" : "bahaya"}`}>{r.lulus ? "Lolos" : "Belum lolos"}</span>
              </span>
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

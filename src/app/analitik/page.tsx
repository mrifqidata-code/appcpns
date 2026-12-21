import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Analitik } from "@/lib/tryout";
import { progresSemuaSubTopik, ringkasanBeranda } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import GrafikTren from "./GrafikTren";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [a, semuaTopik, ringkas] = await Promise.all([
    rpc<Analitik>("analitik_pro", { uid: user.id }),
    progresSemuaSubTopik(user.id),
    ringkasanBeranda(user.id),
  ]);

  const slugByNama = new Map(semuaTopik.map((t) => [t.nama.toLowerCase(), t.slug]));

  if (a.status === "terkunci") {
    return (
      <>
        <HeaderHalaman judul="Analitik" />

        {/* Freemium Teaser: tetap beri nilai dasar ke user */}
        <section className="kartu" style={{ marginBottom: 14 }}>
          <div className="baris-aksi">
            <strong>Ringkasan saat ini</strong>
            <span className="lencana netral">Gratis</span>
          </div>
          {ringkas.tryoutTerakhir ? (
            <p className="muted" style={{ margin: 0 }}>
              Tryout terakhir ({ringkas.tryoutTerakhir.paket}): <b style={{ color: "var(--fg)" }}>{ringkas.tryoutTerakhir.total} poin</b> (TWK {ringkas.tryoutTerakhir.skor_twk} · TIU {ringkas.tryoutTerakhir.skor_tiu} · TKP {ringkas.tryoutTerakhir.skor_tkp}).
            </p>
          ) : (
            <div style={{ textAlign: "center", display: "flex", flexDirection: "column", gap: 6 }}>
              <img src="/ilustrasi/empty-analitik.jpg" alt="" aria-hidden="true" className="ilustrasi-kosong" width={148} height={148} />
              <p className="muted" style={{ margin: 0 }}>Belum ada tryout selesai. Mulai Tryout SKD 1 untuk melihat skor awalmu.</p>
            </div>
          )}
          {ringkas.rekomendasi && (
            <Link href={`/latihan/${ringkas.rekomendasi.slug}`} className="baris">
              <span>
                Prioritas latihan: <strong>{ringkas.rekomendasi.nama}</strong>
              </span>
              <span className="lencana brand">Latih →</span>
            </Link>
          )}
        </section>

        {/* Preview buram fitur Pro */}
        <section className="kartu aktif">
          <div className="baris-aksi">
            <strong>Grafik tren & peta 20 sub-topik</strong>
            <span className="lencana peringatan">Pro</span>
          </div>
          <div className="buram" aria-hidden="true" style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <div className="baris"><span>Tryout SKD 1 #1</span><span>TWK 85 · TIU 90 · TKP 178 = 353</span></div>
            <div className="baris"><span>TIU · Deret Angka</span><span>48%</span></div>
            <div className="baris"><span>TWK · Pilar Negara</span><span>62%</span></div>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Buka paket Pro untuk melihat grafik perkembangan tiap tryout dan daftar lengkap sub-topik terlemah.
          </p>
          <Link className="tombol utama" href="/langganan">Lihat paket Pro</Link>
        </section>
      </>
    );
  }

  const titikGrafik = [...a.tren]
    .reverse()
    .slice(-8)
    .map((t, idx) => ({ label: `#${idx + 1}`, total: t.total, lulus: t.lulus }));

  return (
    <>
      <HeaderHalaman judul="Analitik" />
      {titikGrafik.length > 0 && (
        <section className="kolom">
          <GrafikTren data={titikGrafik} />
        </section>
      )}
      <section className="kolom">
        <h2>Tren tryout</h2>
        {a.tren.length === 0 && (
          <div className="kartu" style={{ textAlign: "center" }}>
            <img src="/ilustrasi/empty-analitik.jpg" alt="" aria-hidden="true" className="ilustrasi-kosong" width={148} height={148} />
            <p className="muted" style={{ margin: 0 }}>Belum ada tryout selesai. Selesaikan satu paket untuk melihat tren skor.</p>
          </div>
        )}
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
          const slug = slugByNama.get(s.nama.toLowerCase());
          const isi = (
            <>
              <div className="baris-aksi">
                <span>{s.subtes} · <strong>{s.nama}</strong> <span className="muted">({s.jumlah} soal)</span></span>
                <span className="baris-aksi" style={{ gap: 6 }}>
                  <span className={`lencana ${warna}`}>{s.persen}%</span>
                  {slug && <span className="muted" style={{ fontSize: 12 }}>Latih →</span>}
                </span>
              </div>
              <div className="progress-wrap" aria-hidden="true">
                <div className={`progress-bar ${warna}`} style={{ width: `${Math.min(100, Math.max(0, s.persen))}%` }} />
              </div>
            </>
          );
          return slug ? (
            <Link key={s.nama} href={`/latihan/${slug}`} className="baris baris-tumpuk">
              {isi}
            </Link>
          ) : (
            <div key={s.nama} className="baris baris-tumpuk">{isi}</div>
          );
        })}
      </section>
    </>
  );
}

export default function Analitik() {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat analitik…" />}>
        <Isi />
      </Suspense>
    </main>
  );
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { kuotaPengguna } from "@/lib/latihan";
import { progresSemuaSubTopik, ringkasanBeranda } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";

const NAMA_SUBTES: Record<string, string> = {
  TWK: "TWK — Tes Wawasan Kebangsaan",
  TIU: "TIU — Tes Intelegensi Umum",
  TKP: "TKP — Tes Karakteristik Pribadi",
};

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [topik, kuota, ringkas] = await Promise.all([
    progresSemuaSubTopik(user.id),
    kuotaPengguna(user.id),
    ringkasanBeranda(user.id),
  ]);
  const subtes = [...new Set(topik.map((t) => t.subtes_kode))];
  const persenHarian = Math.min(100, Math.round((ringkas.soalHariIni / Math.max(1, ringkas.targetHarian)) * 100));

  return (
    <main>
      <HeaderHalaman judul="Latihan" />

      {/* Ringkasan Target & Kuota */}
      <section className="kartu" style={{ marginBottom: 14 }}>
        <div className="baris-aksi">
          <strong>Progres hari ini: {ringkas.soalHariIni}/{ringkas.targetHarian} soal</strong>
          <span className={`lencana ${ringkas.streak > 0 ? "peringatan" : "netral"}`}>
            {ringkas.streak > 0 ? `🔥 ${ringkas.streak} hari` : "0 hari"}
          </span>
        </div>
        <div className="progress-wrap" aria-hidden="true">
          <div className={`progress-bar ${persenHarian >= 100 ? "sukses" : ""}`} style={{ width: `${persenHarian}%` }} />
        </div>
        <div className="baris-aksi">
          <span className="muted">
            {kuota.sisa === null ? "Latihan tanpa batas." : `Sisa kuota gratis hari ini: ${kuota.sisa} dari ${kuota.batas} soal.`}
          </span>
          {kuota.sisa !== null && kuota.sisa <= 5 && (
            <Link className="tautan" href="/langganan" style={{ minHeight: 0 }}>Buka tanpa batas</Link>
          )}
        </div>
      </section>

      {/* Mode Latihan Khusus */}
      <section className="kolom">
        <h2>Mode cepat</h2>
        <div className="grid-mode">
          <Link href="/latihan/harian" className="kartu-menu">
            <span className="lencana brand" style={{ alignSelf: "flex-start" }}>5 soal</span>
            <strong>Tantangan Harian</strong>
            <span className="muted">Campuran TWK, TIU, TKP</span>
          </Link>
          <Link href="/latihan/salah" className="kartu-menu">
            <span className={`lencana ${ringkas.jumlahSoalSalah > 0 ? "bahaya" : "sukses"}`} style={{ alignSelf: "flex-start" }}>
              {ringkas.jumlahSoalSalah} soal
            </span>
            <strong>Ulangi Salah</strong>
            <span className="muted">Perbaiki jawaban keliru</span>
          </Link>
          <Link href="/latihan/tersimpan" className="kartu-menu">
            <span className="lencana peringatan" style={{ alignSelf: "flex-start" }}>
              ★ {ringkas.jumlahBookmark}
            </span>
            <strong>Tersimpan</strong>
            <span className="muted">Soal yang kamu tandai</span>
          </Link>
        </div>
      </section>

      {/* Daftar Sub-Topik dengan Progres */}
      {subtes.map((s) => (
        <section key={s} className="kolom">
          <h2>{NAMA_SUBTES[s] ?? s}</h2>
          {topik.filter((t) => t.subtes_kode === s).map((t) => {
            if (t.jumlah === 0) {
              return (
                <div key={t.id} className="baris mati">
                  <span>{t.nama}</span>
                  <span className="muted">Segera hadir</span>
                </div>
              );
            }
            const warna = t.persen === null ? "netral" : t.persen < 55 ? "bahaya" : t.persen < 80 ? "peringatan" : "sukses";
            return (
              <Link key={t.id} href={`/latihan/${t.slug}`} className="baris baris-tumpuk">
                <div className="baris-aksi">
                  <span>
                    <strong>{t.nama}</strong>{" "}
                    <span className="muted">({t.jumlah} soal)</span>
                  </span>
                  <span className={`lencana ${warna}`}>
                    {t.persen !== null ? `${t.persen}%` : "Belum dicoba"}
                  </span>
                </div>
                {t.dijawab > 0 && t.persen !== null && (
                  <div className="progress-wrap" aria-hidden="true">
                    <div className={`progress-bar ${warna}`} style={{ width: `${t.persen}%` }} />
                  </div>
                )}
              </Link>
            );
          })}
        </section>
      ))}
    </main>
  );
}

export default function Latihan() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { kuotaPengguna } from "@/lib/latihan";
import { progresSemuaSubTopik, ringkasanBeranda } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import { IkonApi, IkonBookmark, IkonPetir, IkonUlang } from "@/app/Ikon";
import DaftarTopik from "./DaftarTopik";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [topik, kuota, ringkas] = await Promise.all([
    progresSemuaSubTopik(user.id),
    kuotaPengguna(user.id),
    ringkasanBeranda(user.id),
  ]);
  const persenHarian = Math.min(100, Math.round((ringkas.soalHariIni / Math.max(1, ringkas.targetHarian)) * 100));

  return (
    <>
      <HeaderHalaman judul="Latihan" />

      {/* Ringkasan Target & Kuota */}
      <section className="kartu" style={{ marginBottom: 14 }}>
        <div className="baris-aksi">
          <strong>Progres hari ini: {ringkas.soalHariIni}/{ringkas.targetHarian} soal</strong>
          <span className={`lencana ikon-teks ${ringkas.streak > 0 ? "peringatan" : "netral"}`}>
            <IkonApi ukuran={14} />
            <span>{ringkas.streak > 0 ? `${ringkas.streak} hari` : "0 hari"}</span>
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
            <span className="lencana brand ikon-teks" style={{ alignSelf: "flex-start" }}>
              <IkonPetir ukuran={13} />
              <span>5 soal</span>
            </span>
            <strong>Tantangan Harian</strong>
            <span className="muted">Campuran TWK, TIU, TKP</span>
          </Link>
          <Link href="/latihan/salah" className="kartu-menu">
            <span className={`lencana ikon-teks ${ringkas.jumlahSoalSalah > 0 ? "bahaya" : "sukses"}`} style={{ alignSelf: "flex-start" }}>
              <IkonUlang ukuran={13} />
              <span>{ringkas.jumlahSoalSalah} soal</span>
            </span>
            <strong>Ulangi Salah</strong>
            <span className="muted">Perbaiki jawaban keliru</span>
          </Link>
          <Link href="/latihan/tersimpan" className="kartu-menu">
            <span className="lencana peringatan ikon-teks" style={{ alignSelf: "flex-start" }}>
              <IkonBookmark ukuran={13} terisi />
              <span>{ringkas.jumlahBookmark}</span>
            </span>
            <strong>Tersimpan</strong>
            <span className="muted">Soal yang kamu tandai</span>
          </Link>
        </div>
      </section>

      <DaftarTopik topik={topik} />
    </>
  );
}

export default function Latihan() {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat daftar latihan…" />}>
        <Isi />
      </Suspense>
    </main>
  );
}

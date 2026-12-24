"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import type { RingkasanBeranda } from "@/lib/engagement";
import { hitungAmbang } from "@/lib/engagement-hitung";
import { keluarAksi } from "./masuk/actions";
import OnboardingSingkat from "./OnboardingSingkat";
import {
  IkonAnalitik,
  IkonApi,
  IkonBookmark,
  IkonGrid,
  IkonKeluar,
  IkonLatihan,
  IkonMahkota,
  IkonMata,
  IkonPetir,
  IkonProfil,
  IkonRiwayat,
  IkonTryout,
  IkonUlang,
} from "./Ikon";

type Props = {
  nama: string;
  formasi: string | null;
  hari: number | null;
  identitas: string;
  isAdmin: boolean;
  ringkas: RingkasanBeranda;
};

type TabBeranda = "insight" | "belajar" | "progres";

export default function DashboardWondr({
  nama,
  formasi,
  hari,
  identitas,
  isAdmin,
  ringkas,
}: Props) {
  const [tab, setTab] = useState<TabBeranda>("belajar");
  const [sembunyiSkor, setSembunyiSkor] = useState(false);
  const [slideAktif, setSlideAktif] = useState(0);
  const carouselRef = useRef<HTMLDivElement>(null);

  const persenHarian = Math.min(100, Math.round((ringkas.soalHariIni / Math.max(1, ringkas.targetHarian)) * 100));
  const targetTercapai = ringkas.soalHariIni >= ringkas.targetHarian;

  const onCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el) return;
    const idx = el.scrollLeft > 140 ? 1 : 0;
    if (idx !== slideAktif) setSlideAktif(idx);
  };

  const geserKe = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    setSlideAktif(idx);
    el.scrollTo({ left: idx === 0 ? 0 : el.scrollWidth, behavior: "smooth" });
  };

  const fiturUtama = [
    { href: "/latihan", label: "Latihan", nada: "cobalt", Ikon: IkonLatihan },
    { href: "/tryout", label: "Tryout CAT", nada: "amber", Ikon: IkonTryout },
    { href: "/latihan/harian", label: "Tantangan", nada: "indigo", Ikon: IkonPetir },
    { href: "/latihan/salah", label: "Ulangi Salah", nada: "rose", Ikon: IkonUlang },
    { href: "/latihan/tersimpan", label: "Tersimpan", nada: "emerald", Ikon: IkonBookmark },
    { href: "/analitik", label: "Analitik", nada: "sky", Ikon: IkonAnalitik },
    { href: "/langganan", label: "Langganan", nada: "violet", Ikon: IkonMahkota },
    isAdmin
      ? { href: "/admin", label: "Admin", nada: "slate", Ikon: IkonGrid }
      : { href: "/profil", label: "Profil", nada: "slate", Ikon: IkonProfil },
  ];

  return (
    <div className="w-beranda">
      {/* 1. Top Utility Bar (Logo + Streak Pill + Keluar) */}
      <header className="w-top">
        <div className="w-brand">
          <img
            src="/icons/icon-192.png"
            alt=""
            aria-hidden="true"
            width={34}
            height={34}
            style={{ borderRadius: 10 }}
          />
          <span className="w-wordmark">
            Kisi<span>CPNS</span>
          </span>
        </div>

        <div className="w-top-kanan">
          <button
            type="button"
            className="w-poin-pill"
            onClick={() => setTab("progres")}
            title={ringkas.aktifHariIni ? "Streak hari ini terjaga" : "Kerjakan 1 soal hari ini untuk jaga streak"}
          >
            <IkonApi ukuran={15} />
            <span>{ringkas.streak > 0 ? `${ringkas.streak} Hari` : "Streak"}</span>
          </button>

          <form action={keluarAksi}>
            <button
              type="submit"
              className="w-ikon-bulat"
              aria-label="Keluar dari akun"
              title="Keluar"
            >
              <IkonKeluar ukuran={18} />
            </button>
          </form>
        </div>
      </header>

      {/* 2. Greeting + Aksi Cepat (Riwayat & Langganan) */}
      <div className="w-sapa">
        <div className="w-sapa-kiri">
          <div className="w-avatar" aria-hidden="true">
            <IkonProfil ukuran={20} />
          </div>
          <div style={{ minWidth: 0 }}>
            <h1 className="w-nama">Hai, {nama}!</h1>
            {formasi ? (
              <p className="w-sub-target">
                {hari !== null && (
                  <span className="w-chip-hari">{hari >= 0 ? `H-${hari} SKD` : "Target lewat"}</span>
                )}
                <span>{formasi}</span>
              </p>
            ) : (
              <Link href="/profil" className="w-sub-link">
                Atur target formasi →
              </Link>
            )}
          </div>
        </div>

        <div className="w-sapa-aksi">
          <Link href="/tryout" className="w-aksi-mini">
            <span className="w-aksi-ikon">
              <IkonRiwayat ukuran={19} />
              {ringkas.tryoutBerjalan && <span className="w-titik-notif" aria-hidden="true" />}
            </span>
            <span>Tryout</span>
          </Link>
          <Link href="/langganan" className="w-aksi-mini">
            <span className="w-aksi-ikon">
              <IkonMahkota ukuran={19} />
            </span>
            <span>Paket</span>
          </Link>
        </div>
      </div>

      {/* 3. Segmented Pill Switcher (Insight | Belajar | Progres) */}
      <div className="w-segmen" role="tablist" aria-label="Tampilan beranda">
        {(
          [
            { id: "insight", label: "Insight" },
            { id: "belajar", label: "Belajar" },
            { id: "progres", label: "Progres" },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            className={`w-segmen-btn ${tab === item.id ? "aktif" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* Onboarding singkat bila user belum mengatur formasi */}
      {!formasi && <OnboardingSingkat />}

      {/* ==================== TAB BELAJAR (DEFAULT) ==================== */}
      {tab === "belajar" && (
        <div className="w-panel-tab">
          {/* Carousel Fokus SKD (mirip kartu rekening wondr) */}
          <section className="w-seksi">
            <div className="w-seksi-head">
              <h2>Fokus SKD kamu</h2>
              <Link href="/tryout" className="w-lihat-semua">
                Lihat Semua
              </Link>
            </div>

            <div className="w-carousel" ref={carouselRef} onScroll={onCarouselScroll}>
              {/* Strip mini kiri: Lihat Analitik */}
              <Link href="/analitik" className="w-mini-strip">
                <span className="w-mini-bulat">
                  <IkonAnalitik ukuran={18} />
                </span>
                <span>Lihat Analitik</span>
              </Link>

              {/* Kartu Utama Royal Cobalt */}
              {ringkas.tryoutBerjalan ? (
                <div className="w-kartu-hero utama">
                  <div className="w-hero-atas">
                    <span className="w-hero-label">TRYOUT BERJALAN</span>
                    <span className="w-hero-badge">Aktif</span>
                  </div>
                  <div className="w-hero-judul">{ringkas.tryoutBerjalan.paket}</div>
                  <div className="w-hero-bawah">
                    <span className="w-hero-sub">Masih ada soal yang belum selesai</span>
                    <Link
                      href={`/tryout/ujian/${ringkas.tryoutBerjalan.attempt_id}`}
                      className="w-hero-cta"
                    >
                      Lanjutkan →
                    </Link>
                  </div>
                </div>
              ) : ringkas.tryoutTerakhir ? (
                <div className="w-kartu-hero utama">
                  <div className="w-hero-atas">
                    <span className="w-hero-label">{ringkas.tryoutTerakhir.paket.toUpperCase()}</span>
                    <span className="w-hero-badge">
                      {ringkas.tryoutTerakhir.lulus ? "Lolos" : "Utama"}
                    </span>
                  </div>
                  <div className="w-hero-sub-label">Skor SKD terakhir</div>
                  <div className="w-hero-angka-row">
                    <strong className="w-hero-angka">
                      {sembunyiSkor ? "•••" : `${ringkas.tryoutTerakhir.total}`}
                      <span> poin</span>
                    </strong>
                    <button
                      type="button"
                      className="w-mata-btn"
                      onClick={() => setSembunyiSkor((v) => !v)}
                      aria-label={sembunyiSkor ? "Tampilkan skor" : "Sembunyikan skor"}
                    >
                      <IkonMata ukuran={17} terisi={sembunyiSkor} />
                    </button>
                  </div>
                  <div className="w-hero-bawah">
                    <span className="w-hero-sub">
                      {sembunyiSkor
                        ? "TWK •• · TIU •• · TKP •••"
                        : `TWK ${ringkas.tryoutTerakhir.skor_twk} · TIU ${ringkas.tryoutTerakhir.skor_tiu} · TKP ${ringkas.tryoutTerakhir.skor_tkp}`}
                    </span>
                    <Link
                      href={`/tryout/hasil/${ringkas.tryoutTerakhir.attempt_id}`}
                      className="w-hero-cta"
                    >
                      Ulasan →
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="w-kartu-hero utama">
                  <div className="w-hero-atas">
                    <span className="w-hero-label">TRYOUT SKD 1</span>
                    <span className="w-hero-badge">Gratis</span>
                  </div>
                  <div className="w-hero-judul">110 Soal · 100 Menit</div>
                  <div className="w-hero-bawah">
                    <span className="w-hero-sub">Petakan skor TWK, TIU, TKP kamu</span>
                    <Link href="/tryout" className="w-hero-cta">
                      Mulai →
                    </Link>
                  </div>
                </div>
              )}

              {/* Kartu Slide 2: Target Harian Amber */}
              <div className="w-kartu-hero amber">
                <div className="w-hero-atas">
                  <span className="w-hero-label">TARGET HARIAN</span>
                  <span className="w-hero-badge">{targetTercapai ? "Tercapai" : `${persenHarian}%`}</span>
                </div>
                <div className="w-hero-angka-row">
                  <strong className="w-hero-angka">
                    {ringkas.soalHariIni} / {ringkas.targetHarian}
                    <span> soal</span>
                  </strong>
                </div>
                <div className="w-hero-bar" aria-hidden="true">
                  <div className="w-hero-bar-isi" style={{ width: `${persenHarian}%` }} />
                </div>
                <div className="w-hero-bawah">
                  <span className="w-hero-sub">
                    {targetTercapai ? "Konsistensi hari ini mantap!" : "Kejar 5 soal cepat dulu"}
                  </span>
                  <Link href="/latihan/harian" className="w-hero-cta">
                    Latih →
                  </Link>
                </div>
              </div>
            </div>

            {/* Titik indikator carousel */}
            <div className="w-dots" aria-label="Slide kartu fokus">
              {[0, 1].map((idx) => (
                <button
                  key={idx}
                  type="button"
                  aria-label={`Kartu ${idx + 1}`}
                  className={`w-dot ${slideAktif === idx ? "aktif" : ""}`}
                  onClick={() => geserKe(idx)}
                />
              ))}
            </div>
          </section>

          {/* Grid Fitur Pilihan 4x2 */}
          <section className="w-seksi">
            <div className="w-seksi-head">
              <h2>Fitur pilihan kamu</h2>
              <Link href="/latihan" className="w-lihat-semua">
                Semua
              </Link>
            </div>

            <nav className="w-grid-fitur" aria-label="Fitur pilihan">
              {fiturUtama.map(({ href, label, nada, Ikon }) => (
                <Link key={href} href={href} prefetch={true} className="w-fitur-item">
                  <span className={`w-fitur-kotak nada-${nada}`}>
                    <Ikon ukuran={22} />
                  </span>
                  <span className="w-fitur-label">{label}</span>
                </Link>
              ))}
            </nav>
          </section>

          {/* Rekomendasi / Highlight buat kamu */}
          <section className="w-seksi">
            <div className="w-seksi-head">
              <h2>Rekomendasi buat kamu</h2>
              <Link href="/latihan" className="w-lihat-semua">
                Lihat Semua
              </Link>
            </div>

            <div className="w-promo-row">
              {ringkas.rekomendasi && (
                <Link href={`/latihan/${ringkas.rekomendasi.slug}`} className="w-promo-card cobalt">
                  <span className="w-promo-pill">{ringkas.rekomendasi.subtes_kode} · Fokus Utama</span>
                  <strong>{ringkas.rekomendasi.nama}</strong>
                  <span className="w-promo-desc">
                    {ringkas.rekomendasi.dijawab > 0 && ringkas.rekomendasi.persen !== null
                      ? `Akurasi ${ringkas.rekomendasi.persen}%, latih lagi untuk dongkrak skor.`
                      : `${ringkas.rekomendasi.jumlah} soal siap dikerjakan.`}
                  </span>
                </Link>
              )}

              <Link href="/latihan/harian" className="w-promo-card bergambar promo-harian">
                <span className="w-promo-pill">5 Soal · 5 Menit</span>
                <strong>Tantangan Harian</strong>
                <span className="w-promo-desc">
                  Campuran TWK, TIU, TKP untuk jaga ritme & streak harianmu.
                </span>
              </Link>

              <Link href="/langganan" className="w-promo-card bergambar promo-premium">
                <span className="w-promo-pill">Premium & Pro</span>
                <strong>Buka 7 Paket Tryout CAT</strong>
                <span className="w-promo-desc">
                  Akses 780+ soal terbit, pembahasan penuh, dan analitik 20 sub-topik.
                </span>
              </Link>
            </div>
          </section>
        </div>
      )}

      {/* ==================== TAB INSIGHT ==================== */}
      {tab === "insight" && (
        <div className="w-panel-tab">
          <section className="kartu" style={{ marginBottom: 14 }}>
            <div className="baris-aksi">
              <strong>Kesiapan Ambang Batas SKD</strong>
              {ringkas.tryoutTerakhir ? (
                <span className={`lencana ${ringkas.tryoutTerakhir.lulus ? "sukses" : "bahaya"}`}>
                  {ringkas.tryoutTerakhir.lulus ? "Lolos" : "Belum lolos"} · {ringkas.tryoutTerakhir.total}
                </span>
              ) : (
                <span className="lencana netral">Belum ada tryout</span>
              )}
            </div>
            {ringkas.tryoutTerakhir ? (
              <>
                <p className="muted" style={{ margin: 0 }}>
                  Berdasarkan {ringkas.tryoutTerakhir.paket} #{ringkas.tryoutTerakhir.attempt_ke}
                </p>
                <div className="kolom" style={{ gap: 10, marginBottom: 0 }}>
                  {(
                    [
                      ["TWK", ringkas.tryoutTerakhir.skor_twk, ringkas.tryoutTerakhir.ambang.TWK],
                      ["TIU", ringkas.tryoutTerakhir.skor_tiu, ringkas.tryoutTerakhir.ambang.TIU],
                      ["TKP", ringkas.tryoutTerakhir.skor_tkp, ringkas.tryoutTerakhir.ambang.TKP],
                    ] as const
                  ).map(([kode, skor, ambang]) => {
                    const info = hitungAmbang(skor, ambang);
                    return (
                      <div key={kode} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <div className="baris-aksi" style={{ fontSize: 13 }}>
                          <strong>{kode}</strong>
                          <span style={{ color: info.lulus ? "var(--sukses)" : "var(--bahaya)", fontWeight: 600 }}>
                            {skor} / {ambang} {info.lulus ? "✓" : `(kurang ${info.kurang})`}
                          </span>
                        </div>
                        <div className="progress-wrap" aria-hidden="true">
                          <div className={`progress-bar ${info.lulus ? "sukses" : "bahaya"}`} style={{ width: `${info.persen}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
                <div className="baris-tombol">
                  <Link className="tombol utama" href={`/tryout/hasil/${ringkas.tryoutTerakhir.attempt_id}`}>
                    Lihat pembahasan
                  </Link>
                  <Link className="tombol" href="/analitik">
                    Analitik lengkap
                  </Link>
                </div>
              </>
            ) : (
              <>
                <p className="muted" style={{ margin: 0 }}>
                  Kerjakan Tryout SKD 1 gratis (110 soal) untuk memetakan posisimu terhadap ambang batas TWK 65, TIU 80, dan TKP 166.
                </p>
                <Link className="tombol utama" href="/tryout">Mulai Tryout SKD 1 gratis</Link>
              </>
            )}
          </section>

          {ringkas.rekomendasi && (
            <section className="kartu aktif">
              <div className="baris-aksi">
                <strong>Prioritas perbaikan tercepat</strong>
                <span className="lencana brand">{ringkas.rekomendasi.subtes_kode}</span>
              </div>
              <p className="muted" style={{ margin: 0 }}>
                {ringkas.rekomendasi.dijawab > 0 && ringkas.rekomendasi.persen !== null
                  ? `${ringkas.rekomendasi.nama} baru ${ringkas.rekomendasi.persen}% (${ringkas.rekomendasi.dijawab} soal).`
                  : `Mulai dari ${ringkas.rekomendasi.nama} (${ringkas.rekomendasi.jumlah} soal tersedia).`}
              </p>
              <Link className="tombol utama" href={`/latihan/${ringkas.rekomendasi.slug}`}>
                Latih {ringkas.rekomendasi.nama}
              </Link>
            </section>
          )}
        </div>
      )}

      {/* ==================== TAB PROGRES ==================== */}
      {tab === "progres" && (
        <div className="w-panel-tab">
          <section className="kartu aktif" style={{ marginBottom: 14 }}>
            <div className="baris-aksi">
              <strong>Target belajar hari ini</strong>
              <span className={`lencana ${targetTercapai ? "sukses" : "brand"}`}>
                {ringkas.soalHariIni} / {ringkas.targetHarian} soal
              </span>
            </div>
            <div
              className="progress-wrap"
              role="progressbar"
              aria-label="Progres target belajar harian"
              aria-valuenow={ringkas.soalHariIni}
              aria-valuemin={0}
              aria-valuemax={ringkas.targetHarian}
            >
              <div className={`progress-bar ${targetTercapai ? "sukses" : ""}`} style={{ width: `${persenHarian}%` }} />
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {targetTercapai
                ? "Target harian tercapai! Konsistensi ini bikin skor SKD makin stabil."
                : ringkas.soalHariIni === 0
                  ? "Coba 5 soal cepat hari ini agar ritme belajarmu tetap terjaga."
                  : `Tinggal ${ringkas.targetHarian - ringkas.soalHariIni} soal lagi untuk menuntaskan target hari ini.`}
            </p>
            <Link className="tombol utama" href="/latihan/harian">
              Kerjakan Tantangan 5 Soal
            </Link>
          </section>

          <div className="grid-menu">
            <Link className="kartu-menu" href="/latihan/salah">
              <span className="ikon-teks" style={{ color: "var(--bahaya)" }}>
                <IkonUlang ukuran={16} />
                <strong style={{ color: "var(--fg)" }}>Perlu Diulang</strong>
              </span>
              <span className="muted">{ringkas.jumlahSoalSalah} soal salah</span>
            </Link>
            <Link className="kartu-menu" href="/latihan/tersimpan">
              <span className="ikon-teks" style={{ color: "var(--peringatan)" }}>
                <IkonBookmark ukuran={16} terisi />
                <strong style={{ color: "var(--fg)" }}>Tersimpan</strong>
              </span>
              <span className="muted">{ringkas.jumlahBookmark} bookmark</span>
            </Link>
          </div>
        </div>
      )}

      {identitas && (
        <p className="muted" style={{ marginTop: 18, fontSize: 12, textAlign: "center" }}>
          Masuk sebagai {identitas}
        </p>
      )}
    </div>
  );
}

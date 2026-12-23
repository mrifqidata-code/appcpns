import { Suspense } from "react";
import Link from "next/link";
import { hitungHariKe } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";
import { ringkasanBeranda } from "@/lib/engagement";
import { hitungAmbang } from "@/lib/engagement-hitung";
import { keluarAksi } from "./masuk/actions";
import PratinjauSoal from "./PratinjauSoal";
import OnboardingSingkat from "./OnboardingSingkat";
import BottomNav, { SideRail } from "./BottomNav";
import KerangkaMemuat from "./KerangkaMemuat";
import { IkonApi, IkonBookmark, IkonLatihan, IkonTryout, IkonUlang } from "./Ikon";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) {
    return (
      <>
        <div className="grid-tamu">
          <div className="kartu kartu-hero aktif">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h1 className="sr-only">KisiCPNS</h1>
              <img
                src="/brand/kisicpns-logo.png"
                alt="KisiCPNS"
                className="logo-lockup"
                width={220}
                height={74}
                fetchPriority="high"
              />
              <p className="muted" style={{ margin: 0 }}>Latihan dan Simulasi CAT SKD CPNS</p>
            </div>
            <img
              src="/ilustrasi/hero-cpns.jpg"
              alt="Peserta sedang berlatih simulasi CAT SKD CPNS dengan tenang"
              className="ilustrasi-hero"
              width={640}
              height={480}
              fetchPriority="high"
            />
            <p style={{ margin: 0 }}>
              Tahu persis berapa poin lagi ke ambang batas SKD, dan latihan apa yang paling cepat menutupnya.
            </p>
            <div className="grid-stat">
              <div className="stat-mini">
                <strong>780</strong>
                <span className="muted">Soal terbit</span>
              </div>
              <div className="stat-mini">
                <strong>7 Paket</strong>
                <span className="muted">CAT 110 soal</span>
              </div>
              <div className="stat-mini">
                <strong>3 Subtes</strong>
                <span className="muted">TWK · TIU · TKP</span>
              </div>
            </div>
            <Link className="tombol utama" href="/masuk">Masuk atau daftar gratis</Link>
          </div>

          <PratinjauSoal />
        </div>

        <p className="catatan-hukum">
          <Link href="/syarat">Syarat Layanan</Link> · <Link href="/privasi">Kebijakan Privasi</Link> · <Link href="/hapus-akun">Hapus Akun</Link>
        </p>
      </>
    );
  }

  const [{ data: p }, peran, ringkas] = await Promise.all([
    admin().from("profil").select("nama, formasi_incaran, tanggal_ujian_target").eq("user_id", user.id).maybeSingle(),
    rpc<string[]>("peran_saya", { uid: user.id }),
    ringkasanBeranda(user.id),
  ]);

  const hari = p?.tanggal_ujian_target ? hitungHariKe(p.tanggal_ujian_target) : null;
  const identitas = user.email ?? user.phone ?? "";
  const persenHarian = Math.min(100, Math.round((ringkas.soalHariIni / Math.max(1, ringkas.targetHarian)) * 100));
  const targetTercapai = ringkas.soalHariIni >= ringkas.targetHarian;

  return (
    <>
      <SideRail paksaTampil />
      <header className="header-halaman">
        <div className="baris-aksi">
          <div className="ikon-teks">
            <img src="/icons/icon-192.png" alt="" aria-hidden="true" width={26} height={26} style={{ borderRadius: 7 }} />
            <p className="eyebrow" style={{ margin: 0 }}>KisiCPNS</p>
          </div>
          <span
            className={`lencana ikon-teks ${ringkas.streak > 0 ? "peringatan" : "netral"}`}
            title={ringkas.aktifHariIni ? "Streak hari ini sudah terjaga" : "Kerjakan 1 soal hari ini untuk menjaga streak"}
          >
            <IkonApi ukuran={14} />
            <span>{ringkas.streak > 0 ? `Streak ${ringkas.streak} hari` : "Mulai streak"}</span>
          </span>
        </div>
        <h1 style={{ marginTop: 6 }}>Hai, {p?.nama ?? "peserta"}</h1>
        {p?.formasi_incaran ? (
          <div className="baris-aksi" style={{ justifyContent: "flex-start", gap: 8 }}>
            {hari !== null && (
              <span className={`lencana ${hari >= 0 ? "brand" : "peringatan"}`}>
                {hari >= 0 ? `H-${hari} SKD` : "Tanggal target lewat"}
              </span>
            )}
            <span className="muted">{p.formasi_incaran}</span>
          </div>
        ) : (
          <div className="baris-aksi" style={{ justifyContent: "flex-start", gap: 8 }}>
            <span className="muted">Target formasi belum diatur.</span>
            <Link className="tautan" href="/profil" style={{ minHeight: 0 }}>Atur sekarang</Link>
          </div>
        )}
      </header>

      {/* Onboarding singkat untuk user baru yang belum mengatur formasi */}
      {!p?.formasi_incaran && <OnboardingSingkat />}

      {/* Baris Utama Dashboard: Fokus Berikutnya + Target Harian */}
      <div className="grid-dashboard" style={{ marginBottom: 14 }}>
        {ringkas.tryoutBerjalan ? (
          <section className="kartu aktif">
            <div className="baris-aksi">
              <strong>Tryout sedang berjalan</strong>
              <span className="lencana peringatan">Lanjutkan</span>
            </div>
            <p className="muted" style={{ margin: 0 }}>{ringkas.tryoutBerjalan.paket} menunggu untuk diselesaikan.</p>
            <Link className="tombol utama" href={`/tryout/ujian/${ringkas.tryoutBerjalan.attempt_id}`} style={{ marginTop: "auto" }}>
              Lanjutkan tryout sekarang
            </Link>
          </section>
        ) : ringkas.rekomendasi ? (
          <section className="kartu aktif">
            <div className="baris-aksi">
              <strong>Fokus latihan berikutnya</strong>
              <span className="lencana brand">{ringkas.rekomendasi.subtes_kode}</span>
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {ringkas.rekomendasi.dijawab > 0 && ringkas.rekomendasi.persen !== null
                ? `${ringkas.rekomendasi.nama} baru ${ringkas.rekomendasi.persen}% (${ringkas.rekomendasi.dijawab} soal). Latih lagi untuk dongkrak skor.`
                : `Mulai dari ${ringkas.rekomendasi.nama} (${ringkas.rekomendasi.jumlah} soal tersedia).`}
            </p>
            <div className="baris-tombol" style={{ marginTop: "auto" }}>
              <Link className="tombol utama" href={`/latihan/${ringkas.rekomendasi.slug}`}>
                Latih {ringkas.rekomendasi.nama}
              </Link>
              <Link className="tombol" href="/latihan/harian">
                Tantangan 5 soal
              </Link>
            </div>
          </section>
        ) : null}

        <section className="kartu">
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
        </section>
      </div>

      {/* Kartu Kesiapan SKD (Passing Grade Tracker) */}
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
            <div className="kolom" style={{ gap: 8, marginBottom: 0 }}>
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
            <Link className="tautan" href={`/tryout/hasil/${ringkas.tryoutTerakhir.attempt_id}`} style={{ minHeight: 36 }}>
              Lihat ulasan dan pembahasan
            </Link>
          </>
        ) : (
          <>
            <p className="muted" style={{ margin: 0 }}>
              Kerjakan Tryout SKD 1 gratis (110 soal) untuk memetakan posisimu terhadap passing grade TWK 65, TIU 80, dan TKP 166.
            </p>
            <Link className="tombol" href="/tryout">Mulai Tryout SKD 1 gratis</Link>
          </>
        )}
      </section>

      {/* Pintasan Cepat */}
      <nav className="grid-menu" aria-label="Pintasan belajar">
        <Link className="kartu-menu" href="/latihan">
          <span className="ikon-teks" style={{ color: "var(--brand)" }}>
            <IkonLatihan ukuran={16} />
            <strong style={{ color: "var(--fg)" }}>Latihan Topik</strong>
          </span>
          <span className="muted">20 sub-topik SKD</span>
        </Link>
        <Link className="kartu-menu" href="/tryout">
          <span className="ikon-teks" style={{ color: "var(--brand)" }}>
            <IkonTryout ukuran={16} />
            <strong style={{ color: "var(--fg)" }}>Tryout SKD</strong>
          </span>
          <span className="muted">7 paket × 110 soal</span>
        </Link>
        <Link className="kartu-menu" href="/latihan/salah">
          <span className="ikon-teks" style={{ color: "var(--bahaya)" }}>
            <IkonUlang ukuran={16} />
            <strong style={{ color: "var(--fg)" }}>Ulangi Salah</strong>
          </span>
          <span className="muted">{ringkas.jumlahSoalSalah} soal perlu diulang</span>
        </Link>
        <Link className="kartu-menu" href="/latihan/tersimpan">
          <span className="ikon-teks" style={{ color: "var(--peringatan)" }}>
            <IkonBookmark ukuran={16} terisi />
            <strong style={{ color: "var(--fg)" }}>Tersimpan</strong>
          </span>
          <span className="muted">{ringkas.jumlahBookmark} bookmark</span>
        </Link>
      </nav>

      {peran.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <Link className="tombol gelap" href="/admin">Panel Admin</Link>
        </div>
      )}

      <footer className="akun-baris">
        <span className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {identitas ? `Masuk sebagai ${identitas}` : "Sedang masuk"}
        </span>
        <form action={keluarAksi}>
          <button className="tombol ringkas" type="submit">Keluar</button>
        </form>
      </footer>
      <BottomNav paksaTampil />
    </>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat beranda…" />}>
        <Isi />
      </Suspense>
    </main>
  );
}

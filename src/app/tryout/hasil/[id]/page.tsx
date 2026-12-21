import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type HasilTryout, type Ulasan as UlasanData } from "@/lib/tryout";
import { persentilAttempt, progresSemuaSubTopik } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import Ulasan from "./Ulasan";
import TombolBagikan from "./TombolBagikan";

async function Isi({ params }: PageProps<"/tryout/hasil/[id]">) {
  const { id } = await params;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const h = await rpc<HasilTryout>("hasil_attempt", { uid: user.id, p_attempt: id }).catch(() => null);
  if (!h) redirect(`/tryout/ujian/${id}`);

  const [ulasan, persentil, semuaTopik] = await Promise.all([
    rpc<UlasanData>("pembahasan_attempt", { uid: user.id, p_attempt: id }),
    persentilAttempt(id),
    progresSemuaSubTopik(user.id),
  ]);

  const subtes = Object.entries(h.detail.subtes);
  const belum = subtes.filter(([, s]) => !s.lulus).map(([k]) => k);
  const subtesTarget = belum[0] ?? subtes.sort((a, b) => a[1].skor - b[1].skor)[0]?.[0];
  const saranTopik = semuaTopik
    .filter((t) => t.subtes_kode === subtesTarget && t.jumlah > 0)
    .sort((a, b) => (a.persen ?? 0) - (b.persen ?? 0))[0];

  return (
    <main>
      <HeaderHalaman
        judul={`${h.total} poin`}
        eyebrow={`Hasil ${h.paket} #${h.attempt_ke}`}
        kembaliHref="/tryout"
        kembaliLabel="Daftar tryout"
      />
      <div className="kartu" style={{ marginBottom: 14 }}>
        <div className="baris-aksi" style={{ flexWrap: "nowrap", alignItems: "center" }}>
          <img
            src={h.lulus ? "/ilustrasi/hasil-lolos.jpg" : "/ilustrasi/hasil-hampir.jpg"}
            alt=""
            aria-hidden="true"
            className="ilustrasi-hasil"
            width={84}
            height={84}
          />
          <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 6 }}>
            <div className="baris-aksi" style={{ gap: 6, justifyContent: "flex-start" }}>
              <span className={`lencana ${h.lulus ? "sukses" : "bahaya"}`}>
                {h.lulus ? "Lolos ambang batas" : `Belum lolos ${belum.join(", ")}`}
              </span>
              {persentil !== null && (
                <span className="lencana brand">Di atas {persentil}% peserta</span>
              )}
            </div>
            <p className="muted" style={{ margin: 0 }}>
              {h.lulus
                ? "Semua subtes melewati ambang batas. Pertahankan konsistensimu!"
                : "Sedikit lagi! Fokus perbaiki subtes yang masih di bawah batas."}
            </p>
          </div>
        </div>
        <TombolBagikan
          paket={h.paket}
          total={h.total}
          twk={h.skor_twk}
          tiu={h.skor_tiu}
          tkp={h.skor_tkp}
          lulus={h.lulus}
        />
      </div>
      <div className="kartu">
        {subtes.map(([kode, s]) => {
          const persen = s.ambang && s.ambang > 0 ? Math.min(100, Math.round((s.skor / s.ambang) * 100)) : 100;
          return (
            <div key={kode} className="kolom" style={{ gap: 6, marginBottom: 6 }}>
              <div className="baris-aksi">
                <strong>{kode}</strong>
                <span style={{ color: s.lulus ? "var(--sukses)" : "var(--bahaya)", fontWeight: 600, fontSize: 14 }}>
                  {s.skor}{s.ambang !== null ? ` / batas ${s.ambang}` : ""} · {s.lulus ? "aman" : `kurang ${(s.ambang ?? 0) - s.skor}`}
                </span>
              </div>
              {s.ambang !== null && (
                <div className="progress-wrap" role="progressbar" aria-label={`Skor ${kode} terhadap ambang batas`} aria-valuenow={s.skor} aria-valuemin={0} aria-valuemax={s.ambang}>
                  <div className={`progress-bar ${s.lulus ? "sukses" : "bahaya"}`} style={{ width: `${persen}%` }} />
                </div>
              )}
              <div className="muted">
                {s.benar !== null ? `Benar ${s.benar} · Salah ${s.salah} · ` : `Dijawab ${s.dijawab} · `}Kosong {s.kosong}
              </div>
            </div>
          );
        })}
        {h.detail.rata_detik !== null && <div className="muted">Rata-rata {Math.round(h.detail.rata_detik)} detik per soal</div>}
      </div>

      {saranTopik && (
        <div className="kartu aktif" style={{ marginTop: 14 }}>
          <div className="baris-aksi">
            <strong>Langkah perbaikan tercepat</strong>
            <span className="lencana brand">{saranTopik.subtes_kode}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            {belum.length > 0
              ? `${belum[0]} masih di bawah ambang batas. Fokus latih ${saranTopik.nama} untuk menutup selisih poin.`
              : `Pertahankan keunggulanmu dengan melatih ${saranTopik.nama}.`}
          </p>
          <Link className="tombol utama" href={`/latihan/${saranTopik.slug}`}>
            Latih {saranTopik.nama} sekarang
          </Link>
        </div>
      )}

      <p className="muted" style={{ marginTop: 10 }}>Skor dihitung dengan aturan konfigurasi ujian versi {h.detail.konfigurasi_versi}.</p>
      {ulasan.status === "ok" && <Ulasan soal={ulasan.soal} gratis={ulasan.gratis} sisaJatah={ulasan.sisa_jatah} />}
      <Link className="tombol" href="/tryout" style={{ marginTop: 8 }}>Kembali ke daftar tryout</Link>
    </main>
  );
}

export default function Hasil(props: PageProps<"/tryout/hasil/[id]">) {
  return <Suspense fallback={<main><KerangkaMemuat judul="Memuat hasil tryout" /></main>}><Isi {...props} /></Suspense>;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type HasilTryout, type Ulasan as UlasanData } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import Ulasan from "./Ulasan";

async function Isi({ params }: PageProps<"/tryout/hasil/[id]">) {
  const { id } = await params;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const h = await rpc<HasilTryout>("hasil_attempt", { uid: user.id, p_attempt: id }).catch(() => null);
  if (!h) redirect(`/tryout/ujian/${id}`);
  const ulasan = await rpc<UlasanData>("pembahasan_attempt", { uid: user.id, p_attempt: id });
  const subtes = Object.entries(h.detail.subtes);
  const belum = subtes.filter(([, s]) => !s.lulus).map(([k]) => k);
  return (
    <main>
      <HeaderHalaman
        judul={`${h.total} poin`}
        eyebrow={`Hasil ${h.paket} #${h.attempt_ke}`}
        kembaliHref="/tryout"
        kembaliLabel="Daftar tryout"
      />
      <div style={{ marginBottom: 14 }}>
        <span className={`lencana ${h.lulus ? "sukses" : "bahaya"}`}>
          {h.lulus ? "Lolos ambang batas semua subtes" : `Belum lolos ${belum.join(", ")}`}
        </span>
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
      <p className="muted" style={{ marginTop: 10 }}>Skor dihitung dengan aturan konfigurasi ujian versi {h.detail.konfigurasi_versi}.</p>
      {ulasan.status === "ok" && <Ulasan soal={ulasan.soal} gratis={ulasan.gratis} sisaJatah={ulasan.sisa_jatah} />}
      <Link className="tombol" href="/tryout" style={{ marginTop: 8 }}>Kembali ke daftar tryout</Link>
    </main>
  );
}

export default function Hasil(props: PageProps<"/tryout/hasil/[id]">) {
  return <Suspense fallback={<main><p className="muted">Memuat hasil…</p></main>}><Isi {...props} /></Suspense>;
}

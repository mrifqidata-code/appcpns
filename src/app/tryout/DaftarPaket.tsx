"use client";
import Link from "next/link";
import { useState } from "react";
import type { PaketTryout } from "@/lib/tryout";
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

const PIL_TIER = [
  { kode: "semua", label: "Semua" },
  { kode: "gratis", label: "Gratis" },
  { kode: "premium", label: "Premium" },
  { kode: "pro", label: "Pro" },
];

export default function DaftarPaket({
  paket,
  terbaik,
}: {
  paket: PaketTryout[];
  terbaik: Record<string, { total: number; lulus: boolean }>;
}) {
  const [filter, setFilter] = useState("semua");
  const daftar = filter === "semua" ? paket : paket.filter((p) => p.min_tier === filter);

  return (
    <>
      {paket.length > 0 && (
        <div className="pil-grup" role="tablist" aria-label="Filter tier paket tryout" style={{ marginBottom: 8 }}>
          {PIL_TIER.map((t) => (
            <button
              key={t.kode}
              type="button"
              role="tab"
              aria-selected={filter === t.kode}
              className={`pil ${filter === t.kode ? "aktif" : ""}`}
              onClick={() => setFilter(t.kode)}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      <div className="kolom">
        {daftar.length === 0 && <p className="muted">Belum ada paket tryout di kategori ini.</p>}
        {daftar.map((p) => {
          const tier = LABEL_TIER[p.min_tier] ?? { teks: p.min_tier, kelas: "netral" };
          const best = terbaik[p.id];
          return (
            <div key={p.id} className={`kartu kartu-paket ${p.berjalan ? "aktif" : ""}`}>
              <div className="paket-info">
                <div className="paket-judul-baris">
                  <strong>{p.nama}</strong>
                  <span className={`lencana ${tier.kelas}`}>{tier.teks}</span>
                  {p.berjalan && <span className="lencana peringatan">Berjalan</span>}
                </div>
                <div className="paket-meta">
                  <span className="muted">{p.jumlah_soal} soal{p.durasi_menit ? ` · ${p.durasi_menit} mnt` : ""}</span>
                  {best && (
                    <span className={`lencana ${best.lulus ? "sukses" : "bahaya"}`}>
                      Terbaik {best.total} · {best.lulus ? "Lolos" : "Belum lolos"}
                    </span>
                  )}
                </div>
              </div>
              <div className="paket-aksi">
                {p.berjalan ? (
                  <Link className="tombol utama ringkas" href={`/tryout/ujian/${p.berjalan}`}>Lanjut</Link>
                ) : p.status === "ok" ? (
                  <TombolMulai
                    paketId={p.id}
                    nama={p.nama}
                    jumlahSoal={p.jumlah_soal}
                    durasiMenit={p.durasi_menit}
                    label={p.percobaan ? "Ulangi" : "Mulai"}
                    ringkas
                  />
                ) : p.status === "terkunci" ? (
                  <Link className="tombol ringkas" href="/langganan">
                    {p.min_tier === "gratis" ? "Upgrade" : `Buka ${tier.teks}`}
                  </Link>
                ) : (
                  <span className="lencana netral" role="note">{INFO[p.status]}</span>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}

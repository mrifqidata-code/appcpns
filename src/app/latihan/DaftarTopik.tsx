"use client";
import Link from "next/link";
import { useState } from "react";
import type { ProgresTopik } from "@/lib/engagement-hitung";

const NAMA_SUBTES: Record<string, string> = {
  TWK: "TWK — Tes Wawasan Kebangsaan",
  TIU: "TIU — Tes Intelegensi Umum",
  TKP: "TKP — Tes Karakteristik Pribadi",
};

const PIL_SUBTES = [
  { kode: "SEMUA", label: "Semua" },
  { kode: "TWK", label: "TWK" },
  { kode: "TIU", label: "TIU" },
  { kode: "TKP", label: "TKP" },
];

export default function DaftarTopik({ topik }: { topik: ProgresTopik[] }) {
  const [filter, setFilter] = useState("SEMUA");
  const [cari, setCari] = useState("");

  const q = cari.trim().toLowerCase();
  const topikTersaring = topik.filter((t) => {
    if (filter !== "SEMUA" && t.subtes_kode !== filter) return false;
    if (q && !t.nama.toLowerCase().includes(q) && !t.subtes_kode.toLowerCase().includes(q)) return false;
    return true;
  });

  const subtesList = [...new Set(topikTersaring.map((t) => t.subtes_kode))];

  return (
    <>
      <div className="kolom" style={{ gap: 10 }}>
        <div className="pil-grup" role="tablist" aria-label="Filter subtes latihan">
          {PIL_SUBTES.map((p) => (
            <button
              key={p.kode}
              type="button"
              role="tab"
              aria-selected={filter === p.kode}
              className={`pil ${filter === p.kode ? "aktif" : ""}`}
              onClick={() => setFilter(p.kode)}
            >
              {p.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          aria-label="Cari sub-topik latihan"
          placeholder="Cari sub-topik (mis. deret, pilar negara, pelayanan)…"
          value={cari}
          onChange={(e) => setCari(e.target.value)}
        />
      </div>

      {subtesList.length === 0 ? (
        <div className="kartu">
          <p className="muted" style={{ margin: 0 }}>Tidak ada sub-topik yang cocok dengan pencarianmu.</p>
        </div>
      ) : (
        subtesList.map((s) => (
          <section key={s} className="kolom">
            <h2>{NAMA_SUBTES[s] ?? s}</h2>
            {topikTersaring.filter((t) => t.subtes_kode === s).map((t) => {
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
        ))
      )}
    </>
  );
}

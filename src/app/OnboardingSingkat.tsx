"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { simpanTargetCepat } from "./profil/actions";

const SARAN_FORMASI = [
  "Analis Kebijakan",
  "Pranata Komputer",
  "Auditor",
  "Pengelola Pengadaan",
];

export default function OnboardingSingkat() {
  const [formasi, setFormasi] = useState("");
  const [status, kirim, menunggu] = useActionState(simpanTargetCepat, {});

  if (status.sukses) return null;

  return (
    <section className="kartu aktif" aria-label="Atur target belajar" style={{ marginBottom: 14 }}>
      <div className="baris-aksi">
        <div className="ikon-teks">
          <img
            src="/icons/icon-192.png"
            alt=""
            aria-hidden="true"
            width={30}
            height={30}
            style={{ borderRadius: 8 }}
          />
          <strong>Atur target SKD-mu dulu</strong>
        </div>
        <Link className="tautan" href="/profil" style={{ minHeight: 0, fontSize: 13 }}>
          Lengkap →
        </Link>
      </div>
      <p className="muted" style={{ margin: 0 }}>
        Biar hitung mundur hari ujian dan fokus latihanmu langsung sesuai formasi incaran.
      </p>
      <div className="pil-grup" aria-label="Contoh formasi populer">
        {SARAN_FORMASI.map((s) => (
          <button
            key={s}
            type="button"
            className={`pil ${formasi === s ? "aktif" : ""}`}
            onClick={() => setFormasi(s)}
          >
            {s}
          </button>
        ))}
      </div>
      <form action={kirim} className="kolom" style={{ marginBottom: 0, gap: 10 }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))", gap: 8 }}>
          <input
            name="formasi_incaran"
            type="text"
            placeholder="Formasi incaran, mis. Analis Kebijakan"
            value={formasi}
            onChange={(e) => setFormasi(e.target.value)}
            maxLength={100}
            required
            aria-label="Formasi incaran"
          />
          <input
            name="tanggal_ujian_target"
            type="date"
            aria-label="Target tanggal ujian (opsional)"
            title="Target tanggal ujian (opsional)"
          />
        </div>
        {status.galat && <p role="alert" className="galat">{status.galat}</p>}
        <button className="tombol utama" type="submit" disabled={menunggu || formasi.trim().length < 2}>
          {menunggu ? "Menyimpan…" : "Simpan target"}
        </button>
      </form>
    </section>
  );
}

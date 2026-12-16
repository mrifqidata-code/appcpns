"use client";
import { useState } from "react";
import Link from "next/link";

const OPSI = [
  { label: "A", teks: "Pasal 27 ayat (1) UUD NRI Tahun 1945" },
  { label: "B", teks: "Pasal 28D ayat (3) UUD NRI Tahun 1945" },
  { label: "C", teks: "Pasal 30 ayat (1) UUD NRI Tahun 1945" },
  { label: "D", teks: "Pasal 31 ayat (1) UUD NRI Tahun 1945" },
];

export default function PratinjauSoal() {
  const [pilih, setPilih] = useState<string | null>(null);
  const benar = pilih === "B";

  return (
    <div className="kartu">
      <div className="baris-aksi">
        <span className="lencana brand">Coba 1 soal TWK</span>
        <span className="muted">Tanpa login</span>
      </div>
      <p className="soal" style={{ fontSize: 15 }}>
        Setiap warga negara berhak memperoleh kesempatan yang sama dalam pemerintahan. Ketentuan ini tercantum dalam ...
      </p>
      <div className="kolom" style={{ gap: 8, marginBottom: 0 }}>
        {OPSI.map((o) => {
          let cls = "opsi";
          if (pilih) {
            if (o.label === "B") cls = "opsi benar";
            else if (o.label === pilih) cls = "opsi salah";
          }
          return (
            <button
              key={o.label}
              type="button"
              className={cls}
              disabled={!!pilih}
              onClick={() => setPilih(o.label)}
              style={{ minHeight: 44, padding: "8px 12px", fontSize: 14 }}
            >
              <b>{o.label}.</b> {o.teks}
            </button>
          );
        })}
      </div>
      {pilih && (
        <div className="kolom" style={{ gap: 6, marginBottom: 0, paddingTop: 4 }} aria-live="polite">
          <div className="baris-aksi">
            <strong>{benar ? "Tepat! +5 poin TWK" : "Belum tepat"}</strong>
            <span className={`lencana ${benar ? "sukses" : "bahaya"}`}>{benar ? "Benar" : "Jawaban: B"}</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Pasal 28D ayat (3) UUD NRI Tahun 1945 menjamin hak setiap warga negara untuk memperoleh kesempatan yang sama dalam pemerintahan, termasuk seleksi ASN.
          </p>
          <Link className="tombol utama" href="/masuk" style={{ marginTop: 4 }}>
            Lanjutkan latihan 780+ soal gratis
          </Link>
        </div>
      )}
    </div>
  );
}

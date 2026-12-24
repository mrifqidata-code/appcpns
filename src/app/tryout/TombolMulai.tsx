"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import { mulaiAksi } from "./actions";

type Props = {
  paketId: string;
  nama: string;
  jumlahSoal: number;
  durasiMenit: number | null;
  label: string;
  ringkas?: boolean;
};

export default function TombolMulai({ paketId, nama, jumlahSoal, durasiMenit, label, ringkas }: Props) {
  const [buka, setBuka] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  const [menunggu, mulai] = useTransition();
  const dialog = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const pembuka = document.activeElement as HTMLElement | null;
    const tombol = () => Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    tombol().at(0)?.focus();
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !menunggu) { setBuka(false); return; }
      if (e.key !== "Tab") return;
      const t = tombol();
      if (!t.length) return;
      const pertama = t[0], terakhir = t[t.length - 1];
      if (e.shiftKey && document.activeElement === pertama) { e.preventDefault(); terakhir.focus(); }
      else if (!e.shiftKey && document.activeElement === terakhir) { e.preventDefault(); pertama.focus(); }
    };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pembuka?.focus(); };
  }, [buka, menunggu]);

  const jalankan = () => {
    setGalat(null);
    mulai(async () => {
      try {
        await mulaiAksi(paketId, false);
      } catch (e) {
        if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT")) throw e;
        setGalat("Gagal memulai tryout. Periksa koneksi lalu coba lagi.");
      }
    });
  };

  return (
    <>
      <button className={`tombol utama${ringkas ? " ringkas" : ""}`} type="button" onClick={() => setBuka(true)}>{label}</button>
      {buka && (
        <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-labelledby={`mulai-${paketId}`}>
          <div className="kartu">
            <h2 id={`mulai-${paketId}`} style={{ marginTop: 0 }}>Mulai {nama}?</h2>
            <p className="muted">
              {jumlahSoal} soal{durasiMenit ? ` · waktu ${durasiMenit} menit` : ""}.
            </p>
            <p>
              Setelah dimulai, timer berjalan terus mengikuti waktu server. Pastikan koneksi stabil—jawaban tetap tersimpan otomatis di perangkat bila jaringan terputus sementara.
            </p>
            {galat && <p role="alert" className="galat">{galat}</p>}
            <button className="tombol utama" type="button" disabled={menunggu} onClick={jalankan}>
              {menunggu ? "Memulai tryout…" : "Mulai sekarang"}
            </button>
            <button className="tombol" type="button" disabled={menunggu} onClick={() => setBuka(false)}>
              Batal
            </button>
          </div>
        </div>
      )}
    </>
  );
}

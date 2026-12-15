"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Pembahasan, SoalUlasan } from "@/lib/tryout";
import { pembahasanTryout } from "../../actions";
import TeksOpsi from "@/app/TeksOpsi";

function Butir({ s, kunciAda }: { s: SoalUlasan; kunciAda: boolean }) {
  const [p, setP] = useState<Pembahasan | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [menunggu, mulai] = useTransition();
  const benarId = s.kunci.opsi_id;
  const kelas = (id: string) => (benarId ? (id === benarId ? "opsi benar" : id === s.jawaban ? "opsi salah" : "opsi") : id === s.jawaban ? "opsi dipilih" : "opsi");

  const skorTkp = !benarId && s.jawaban ? (s.kunci.skor?.[s.jawaban] ?? 0) : null;
  const badge =
    s.jawaban === null
      ? { teks: "Kosong", cls: "netral" }
      : benarId
        ? s.jawaban === benarId
          ? { teks: "Benar", cls: "sukses" }
          : { teks: "Salah", cls: "bahaya" }
        : { teks: `Skor ${skorTkp}/5`, cls: (skorTkp ?? 0) >= 4 ? "sukses" : (skorTkp ?? 0) >= 3 ? "peringatan" : "bahaya" };

  const muatPembahasan = () => {
    setGalat(null);
    mulai(async () => {
      try {
        setP(await pembahasanTryout(s.soal_id));
      } catch {
        setGalat("Gagal memuat pembahasan. Periksa koneksi lalu coba lagi.");
      }
    });
  };

  return (
    <details className="kartu details-ulasan">
      <summary>
        <span>
          <b>{s.nomor}.</b> {s.subtes} · {s.sub_topik}
        </span>
        <span className={`lencana ${badge.cls}`}>{badge.teks}</span>
      </summary>
      <div className="kolom" style={{ marginTop: 10, marginBottom: 0 }}>
        <div className="soal">{s.teks.split("\n").map((b, i) => <p key={i}>{b}</p>)}</div>
        {s.gambar_url && <img src={s.gambar_url} alt="Gambar soal" className="gambar-soal" />}
        {s.opsi.map((o) => (
          <div key={o.id} className={kelas(o.id)}>
            <b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />{s.kunci.skor && <span className="skor"> · skor {s.kunci.skor[o.id]}</span>}
            {o.id === s.jawaban && <span className="muted"> (jawabanmu)</span>}
          </div>
        ))}
        {galat && <p role="alert" className="galat">{galat}</p>}
        {!kunciAda ? null : p === null ? (
          s.ada_pembahasan && (
            <button className="tombol" disabled={menunggu} onClick={muatPembahasan}>
              {menunggu ? "Memuat pembahasan…" : "Lihat pembahasan"}
            </button>
          )
        ) : p.status === "ok" ? (
          <div>{p.teks?.split("\n").map((b, i) => <p key={i}>{b}</p>)}{p.rujukan && <p className="muted">Rujukan: {p.rujukan}</p>}</div>
        ) : p.status === "terkunci" ? (
          <div className="kolom" style={{ marginBottom: 0 }}>
            {p.cuplikan?.split("\n").map((b, i) => <p key={i}>{b}</p>)}
            <p className="muted">Jatah pembahasan gratis hari ini habis.</p>
            <Link className="tombol utama" href="/langganan">Buka semua pembahasan</Link>
          </div>
        ) : <p className="muted">Pembahasan belum tersedia.</p>}
      </div>
    </details>
  );
}

export default function Ulasan({ soal, gratis, sisaJatah }: { soal: SoalUlasan[]; gratis: boolean; sisaJatah: number | null }) {
  const [salahSaja, setSalahSaja] = useState(false);
  const tampil = salahSaja ? soal.filter((s) => s.jawaban === null || (s.kunci.opsi_id ? s.jawaban !== s.kunci.opsi_id : (s.kunci.skor?.[s.jawaban] ?? 0) < 5)) : soal;
  return (
    <section className="kolom">
      <h2>Ulasan soal</h2>
      {gratis && <p className="muted">Akun Gratis: {sisaJatah} pembahasan lengkap tersisa hari ini. <Link href="/langganan">Lihat langganan</Link></p>}
      <label><input type="checkbox" checked={salahSaja} onChange={(e) => setSalahSaja(e.target.checked)} /> Hanya yang salah atau kosong</label>
      {tampil.map((s) => <Butir key={s.soal_id} s={s} kunciAda />)}
      {tampil.length === 0 && <p className="muted">Tidak ada soal yang salah.</p>}
    </section>
  );
}

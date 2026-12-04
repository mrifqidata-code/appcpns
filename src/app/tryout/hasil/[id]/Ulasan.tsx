"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import type { Pembahasan, SoalUlasan } from "@/lib/tryout";
import { pembahasanTryout } from "../../actions";
import TeksOpsi from "@/app/TeksOpsi";

function Butir({ s, kunciAda }: { s: SoalUlasan; kunciAda: boolean }) {
  const [p, setP] = useState<Pembahasan | null>(null);
  const [menunggu, mulai] = useTransition();
  const benarId = s.kunci.opsi_id;
  const kelas = (id: string) => (benarId ? (id === benarId ? "opsi benar" : id === s.jawaban ? "opsi salah" : "opsi") : id === s.jawaban ? "opsi dipilih" : "opsi");
  return (
    <details className="kartu">
      <summary>
        <b>{s.nomor}.</b> {s.subtes} · {s.sub_topik} ·{" "}
        {s.jawaban === null ? "kosong" : benarId ? (s.jawaban === benarId ? "benar" : "salah") : `skor ${s.kunci.skor?.[s.jawaban] ?? 0}`}
      </summary>
      <div className="kolom" style={{ marginTop: 10 }}>
        <div className="soal">{s.teks.split("\n").map((b, i) => <p key={i}>{b}</p>)}</div>
        {s.gambar_url && <img src={s.gambar_url} alt="Gambar soal" className="gambar-soal" />}
        {s.opsi.map((o) => (
          <div key={o.id} className={kelas(o.id)}>
            <b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />{s.kunci.skor && <span className="skor"> · skor {s.kunci.skor[o.id]}</span>}
            {o.id === s.jawaban && <span className="muted"> (jawabanmu)</span>}
          </div>
        ))}
        {!kunciAda ? null : p === null ? (
          s.ada_pembahasan && <button className="tombol" disabled={menunggu} onClick={() => mulai(async () => setP(await pembahasanTryout(s.soal_id)))}>Lihat pembahasan</button>
        ) : p.status === "ok" ? (
          <div>{p.teks?.split("\n").map((b, i) => <p key={i}>{b}</p>)}{p.rujukan && <p className="muted">Rujukan: {p.rujukan}</p>}</div>
        ) : p.status === "terkunci" ? (
          <div>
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
      {gratis && <p className="muted">Akun Gratis: {sisaJatah} pembahasan lengkap tersisa hari ini. <Link href="/langganan">Lihat paket</Link></p>}
      <label><input type="checkbox" checked={salahSaja} onChange={(e) => setSalahSaja(e.target.checked)} /> Hanya yang salah atau kosong</label>
      {tampil.map((s) => <Butir key={s.soal_id} s={s} kunciAda />)}
      {tampil.length === 0 && <p className="muted">Tidak ada soal yang salah.</p>}
    </section>
  );
}

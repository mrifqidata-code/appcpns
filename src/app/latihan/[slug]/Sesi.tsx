"use client";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { detikKeReset, formatSisa } from "@/lib/waktu";
import {
  jawabAksi,
  laporSoal,
  muatSoal,
  pembahasanAksi,
  toggleBookmarkAksi,
  type HasilJawab,
  type HasilPembahasan,
} from "./actions";
import TeksOpsi from "@/app/TeksOpsi";
import { panahRadio, tabRadio } from "@/app/panahRadio";
import { IkonBookmark } from "@/app/Ikon";

type Opsi = { id: string; label: string; teks: string };
type Soal = { soal_id: string; teks: string; gambar_url: string | null; opsi: Opsi[] };

type RingkasanSesi = {
  total: number;
  benar: number;
  salah: number;
  tkpTotal: number;
  tkpJumlah: number;
};

export default function Sesi({
  slug,
  awal,
  sisaAwal,
  bookmarkAwal = [],
  pesanKosong,
  gambarKosong,
}: {
  slug: string;
  awal: Soal[];
  sisaAwal: number | null;
  bookmarkAwal?: string[];
  pesanKosong?: string;
  gambarKosong?: string;
}) {
  const [antre, setAntre] = useState(awal);
  const [i, setI] = useState(0);
  const [pilih, setPilih] = useState<string | null>(null);
  const [hasil, setHasil] = useState<HasilJawab | null>(null);
  const [bahas, setBahas] = useState<HasilPembahasan | null>(null);
  const [sisa, setSisa] = useState(sisaAwal);
  const [galat, setGalat] = useState<string | null>(null);
  const [habis, setHabis] = useState(sisaAwal === 0);
  const [lapor, setLapor] = useState<string | null>(null);
  const [selesaiBatch, setSelesaiBatch] = useState(false);
  const [ringkas, setRingkas] = useState<RingkasanSesi>({ total: 0, benar: 0, salah: 0, tkpTotal: 0, tkpJumlah: 0 });
  const [bookmarks, setBookmarks] = useState<Set<string>>(() => new Set(bookmarkAwal));
  const [muatBahas, setMuatBahas] = useState(false);
  const [menunggu, mulai] = useTransition();
  const t0 = useRef(0);
  useEffect(() => { t0.current = Date.now(); }, []);

  const soal = antre[i];

  // Pintasan keyboard desktop: A-E / 1-5 pilih opsi, Enter/ArrowRight lanjut, B bahas, S simpan
  const aksiRef = useRef<{
    jawab: (id: string) => void;
    lanjut: () => void;
    bukaPembahasan: () => void;
    toggleBookmark: () => void;
  } | null>(null);

  const toggleBookmark = () => {
    if (!soal) return;
    const target = !bookmarks.has(soal.soal_id);
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (target) next.add(soal.soal_id);
      else next.delete(soal.soal_id);
      return next;
    });
    mulai(async () => {
      const ok = await toggleBookmarkAksi(soal.soal_id, target).catch(() => false);
      if (!ok) {
        setBookmarks((prev) => {
          const next = new Set(prev);
          if (target) next.delete(soal.soal_id);
          else next.add(soal.soal_id);
          return next;
        });
      }
    });
  };

  const jawab = (opsiId: string) => {
    if (!soal || hasil || menunggu) return;
    setPilih(opsiId);
    setGalat(null);
    mulai(async () => {
      try {
        const r = await jawabAksi(soal.soal_id, opsiId, (Date.now() - t0.current) / 1000);
        if (r.galat) { setGalat(r.galat); setPilih(null); return; }
        if (r.status === "kuota_habis") { setHabis(true); return; }
        setGalat(null);
        setHasil(r);
        setSisa(r.sisa);
        setRingkas((prev) => ({
          total: prev.total + 1,
          benar: prev.benar + (r.benar === true ? 1 : 0),
          salah: prev.salah + (r.benar === false ? 1 : 0),
          tkpTotal: prev.tkpTotal + (r.benar === null && typeof r.skor === "number" ? r.skor : 0),
          tkpJumlah: prev.tkpJumlah + (r.benar === null ? 1 : 0),
        }));
      } catch {
        setGalat("Gagal mengirim jawaban. Periksa koneksi lalu coba lagi.");
        setPilih(null);
      }
    });
  };

  const bukaPembahasan = async () => {
    if (!soal || muatBahas) return;
    setGalat(null);
    setMuatBahas(true);
    try {
      setBahas(await pembahasanAksi(soal.soal_id));
    } catch {
      setGalat("Gagal memuat pembahasan. Coba lagi.");
    } finally {
      setMuatBahas(false);
    }
  };

  const lanjut = () => {
    setPilih(null); setHasil(null); setBahas(null); setMuatBahas(false); setLapor(null); setGalat(null); t0.current = Date.now();
    if (i + 1 < antre.length) return setI(i + 1);
    setSelesaiBatch(true);
  };

  useEffect(() => {
    aksiRef.current = { jawab, lanjut, bukaPembahasan: () => void bukaPembahasan(), toggleBookmark };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (habis || selesaiBatch || !soal) return;

      const k = e.key.toLowerCase();
      if (!hasil && !menunggu) {
        const idxHuruf = ["a", "b", "c", "d", "e"].indexOf(k);
        const idxAngka = ["1", "2", "3", "4", "5"].indexOf(k);
        const idx = idxHuruf >= 0 ? idxHuruf : idxAngka;
        if (idx >= 0 && soal.opsi[idx]) {
          e.preventDefault();
          aksiRef.current?.jawab(soal.opsi[idx].id);
          return;
        }
      }
      if (hasil && (e.key === "Enter" || e.key === "ArrowRight")) {
        e.preventDefault();
        aksiRef.current?.lanjut();
        return;
      }
      if (hasil && !bahas && k === "b") {
        e.preventDefault();
        aksiRef.current?.bukaPembahasan();
        return;
      }
      if (k === "s") {
        e.preventDefault();
        aksiRef.current?.toggleBookmark();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [habis, selesaiBatch, soal, hasil, menunggu, bahas]);

  if (habis) {
    return (
      <div className="kartu">
        <h2>Kuota latihan hari ini habis</h2>
        <p className="muted">Kuota kembali pukul 00.00 WIB, {formatSisa(detikKeReset())} lagi. Premium dan Pro tanpa batas soal.</p>
        <Link className="tombol utama" href="/langganan">Lihat paket Langganan</Link>
        <Link className="tombol" href="/latihan">Kembali ke daftar latihan</Link>
      </div>
    );
  }

  if (selesaiBatch) {
    const soalObjektif = ringkas.benar + ringkas.salah;
    const akurasi = soalObjektif > 0 ? Math.round((ringkas.benar / soalObjektif) * 100) : null;
    const rataTkp = ringkas.tkpJumlah > 0 ? (ringkas.tkpTotal / ringkas.tkpJumlah).toFixed(1) : null;
    return (
      <div className="kartu aktif" aria-live="polite">
        <span className="lencana sukses" style={{ alignSelf: "flex-start" }}>Sesi selesai</span>
        <h2 style={{ margin: 0 }}>Mantap! {ringkas.total} soal tuntas</h2>
        <div className="grid-stat">
          {akurasi !== null && (
            <div className="stat-mini">
              <strong>{akurasi}%</strong>
              <span className="muted">Akurasi ({ringkas.benar}/{soalObjektif})</span>
            </div>
          )}
          {rataTkp !== null && (
            <div className="stat-mini">
              <strong>{rataTkp}/5</strong>
              <span className="muted">Rata-rata TKP</span>
            </div>
          )}
          <div className="stat-mini">
            <strong>{ringkas.total}</strong>
            <span className="muted">Soal selesai</span>
          </div>
        </div>
        <div className="kolom" style={{ marginBottom: 0 }}>
          <button
            type="button"
            className="tombol utama"
            disabled={menunggu}
            onClick={() => {
              setSelesaiBatch(false);
              setRingkas({ total: 0, benar: 0, salah: 0, tkpTotal: 0, tkpJumlah: 0 });
              mulai(async () => {
                try {
                  const r = await muatSoal(slug);
                  if (r.soal.length === 0 && sisa === 0) return setHabis(true);
                  setAntre(r.soal);
                  setI(0);
                  if (r.galat) setGalat(r.galat);
                } catch {
                  setGalat("Gagal memuat soal berikutnya. Coba lagi.");
                }
              });
            }}
          >
            {menunggu ? "Memuat…" : "Lanjut sesi berikutnya"}
          </button>
          {ringkas.salah > 0 && slug !== "salah" && (
            <Link className="tombol" href="/latihan/salah">Ulangi soal yang salah</Link>
          )}
          <Link className="tombol" href="/latihan">Kembali ke daftar latihan</Link>
        </div>
      </div>
    );
  }

  if (!soal) {
    return (
      <div className="kartu" style={{ textAlign: "center" }}>
        {gambarKosong && (
          <img
            src={gambarKosong}
            alt=""
            aria-hidden="true"
            className="ilustrasi-kosong"
            width={148}
            height={148}
          />
        )}
        <h2 style={{ margin: "4px 0 0" }}>{galat ?? pesanKosong ?? "Belum ada soal di sub-topik ini"}</h2>
        <p className="muted" style={{ margin: 0 }}>Kamu bisa lanjut ke topik lain atau coba Tantangan Harian.</p>
        <Link className="tombol utama" href="/latihan">Kembali ke daftar latihan</Link>
      </div>
    );
  }

  const tersimpan = bookmarks.has(soal.soal_id);

  const kirimLaporan = (alasan: string) => {
    setGalat(null);
    mulai(async () => {
      try {
        const ok = await laporSoal(soal.soal_id, alasan);
        if (ok) setLapor("terkirim");
        else setGalat("Gagal mengirim laporan. Coba lagi.");
      } catch {
        setGalat("Gagal mengirim laporan. Periksa koneksi lalu coba lagi.");
      }
    });
  };

  const kelas = (o: Opsi) => {
    if (!hasil) return pilih === o.id ? "opsi dipilih" : "opsi";
    const k = hasil.kunci;
    if (k.opsi_id) return o.id === k.opsi_id ? "opsi benar" : o.id === pilih ? "opsi salah" : "opsi";
    return o.id === pilih ? "opsi dipilih" : "opsi";
  };

  const persenProgres = Math.round(((i + (hasil ? 1 : 0)) / Math.max(1, antre.length)) * 100);

  return (
    <div className="kolom" style={{ gap: 14 }}>
      <div className="progress-wrap" aria-hidden="true">
        <div className="progress-bar" style={{ width: `${persenProgres}%` }} />
      </div>
      <div className="baris-aksi">
        <div className="muted" aria-live="polite">
          Soal {i + 1} dari {antre.length}{sisa !== null ? ` · sisa kuota: ${sisa}` : ""}
        </div>
        <button
          type="button"
          className={`tombol ringkas ikon-teks ${tersimpan ? "ragu aktif" : ""}`}
          onClick={toggleBookmark}
          aria-pressed={tersimpan}
        >
          <IkonBookmark ukuran={15} terisi={tersimpan} />
          <span>{tersimpan ? "Tersimpan" : "Simpan"}</span>
        </button>
      </div>
      <div className="soal">{soal.teks.split("\n").map((b, n) => <p key={n}>{b}</p>)}</div>
      {soal.gambar_url && <img src={soal.gambar_url} alt="Gambar soal" className="gambar-soal" />}
      <div className="kolom" role="radiogroup" aria-label="Pilihan jawaban" onKeyDown={panahRadio}>
        {soal.opsi.map((o, x) => (
          <button key={o.id} className={kelas(o)} role="radio" aria-checked={pilih === o.id} tabIndex={tabRadio(pilih === o.id, !!pilih, x)} disabled={!!hasil || menunggu} onClick={() => jawab(o.id)}>
            <b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />
            {hasil?.kunci.skor && <span className="skor"> · skor {hasil.kunci.skor[o.id]}</span>}
          </button>
        ))}
      </div>
      {galat && <p role="alert" className="galat">{galat}</p>}
      <p className="hint-keyboard">
        Pintasan: <kbd>A</kbd>–<kbd>E</kbd> pilih jawaban · <kbd>Enter</kbd> lanjut · <kbd>B</kbd> pembahasan · <kbd>S</kbd> simpan
      </p>
      {hasil && (
        <div className="kartu animasi-masuk" aria-live="polite">
          <div className="baris-aksi">
            <strong>{hasil.benar === null ? `Skor kamu: ${hasil.skor} dari 5` : hasil.benar ? "Benar" : "Salah"}</strong>
            {hasil.benar !== null && (
              <span className={`lencana ${hasil.benar ? "sukses" : "bahaya"}`}>
                {hasil.benar ? "Tepat" : "Kurang tepat"}
              </span>
            )}
          </div>
          {!bahas ? (
            <button className="tombol" disabled={muatBahas} onClick={() => void bukaPembahasan()}>
              {muatBahas ? "Memuat pembahasan…" : "Lihat pembahasan"}
            </button>
          ) : bahas.status === "ok" ? (
            <div>{bahas.teks?.split("\n").map((b, n) => <p key={n}>{b}</p>)}{bahas.rujukan && <p className="muted">Rujukan: {bahas.rujukan}</p>}</div>
          ) : bahas.status === "terkunci" ? (
            <div className="kolom" style={{ marginBottom: 0 }}>
              {bahas.cuplikan?.split("\n").map((b, n) => <p key={n}>{b}</p>)}
              <p className="buram" aria-hidden="true">Pembahasan lengkap tersedia untuk Premium dan Pro.</p>
              <p className="muted">Jatah pembahasan gratis hari ini sudah habis.</p>
              <Link className="tombol utama" href="/langganan">Buka semua pembahasan</Link>
            </div>
          ) : <p className="muted">Pembahasan belum tersedia.</p>}
          <button className="tombol utama" disabled={menunggu} onClick={lanjut}>
            {menunggu ? "Memuat…" : i + 1 < antre.length ? "Soal berikutnya" : "Lihat ringkasan sesi"}
          </button>
          {lapor === null ? (
            <button className="tautan" onClick={() => setLapor("")}>Laporkan soal</button>
          ) : lapor === "terkirim" ? <p className="info">Laporan terkirim, terima kasih.</p> : (
            <form className="kolom" style={{ marginBottom: 0 }} onSubmit={(e) => { e.preventDefault(); if (lapor) kirimLaporan(lapor); }}>
              <label htmlFor="alasan">Apa masalahnya?</label>
              <select id="alasan" value={lapor} onChange={(e) => setLapor(e.target.value)} required>
                <option value="">Pilih alasan</option><option>Kunci jawaban salah</option><option>Pembahasan salah atau membingungkan</option><option>Soal tidak jelas</option><option>Typo</option>
              </select>
              <button className="tombol" disabled={menunggu} type="submit">Kirim laporan</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

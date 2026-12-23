"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { antrean, kirimAntrean } from "@/lib/antrean";
import type { SoalCat, StatusCat } from "@/lib/tryout";
import { muatHalaman, selesaiAksi, simpanAksi } from "../../actions";
import TeksOpsi from "@/app/TeksOpsi";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import { panahRadio, tabRadio } from "@/app/panahRadio";

const PER_HAL = 10;
const sekarang = () => Date.now();
const jam = (d: number) => `${String(Math.floor(d / 3600)).padStart(2, "0")}:${String(Math.floor((d % 3600) / 60)).padStart(2, "0")}:${String(d % 60).padStart(2, "0")}`;
const isNextRedirect = (e: unknown) =>
  Boolean(e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_REDIRECT"));

export default function Cat({ attemptId, status, halaman1 }: { attemptId: string; status: StatusCat; halaman1: SoalCat[] }) {
  const [hal, setHal] = useState<Record<number, SoalCat[]>>({ 1: halaman1 });
  const [n, setN] = useState(1);
  const [dijawab, setDijawab] = useState(() => new Set(status.dijawab));
  const [ragu, setRagu] = useState(() => new Set(status.ragu));
  const [pilihan, setPilihan] = useState<Record<string, string | null>>(() => Object.fromEntries(halaman1.map((s) => [s.soal_id, s.opsi_id])));
  const [tertunda, setTertunda] = useState(0);
  const [konfirmasi, setKonfirmasi] = useState(false);
  const [daftarBuka, setDaftarBuka] = useState(false);
  const [selesai, setSelesai] = useState(false);
  const [galatAkhiri, setGalatAkhiri] = useState<string | null>(null);
  const [galatMuat, setGalatMuat] = useState<string | null>(null);
  const [sisa, setSisa] = useState(status.sisa_detik);
  const dasar = useRef({ sisa: status.sisa_detik, t: 0 });
  const mulaiSoal = useRef(0);
  const q = useRef<ReturnType<typeof antrean> | null>(null);
  const bergulir = useRef(false);
  const dialog = useRef<HTMLDivElement>(null);

  // Dialog konfirmasi: fokus masuk saat dibuka, Tab terkunci di dalam, Escape menutup, fokus kembali ke tombol pembuka.
  useEffect(() => {
    if (!konfirmasi) return;
    const pembuka = document.activeElement as HTMLElement | null;
    const tombol = () => Array.from(dialog.current?.querySelectorAll<HTMLButtonElement>("button:not(:disabled)") ?? []);
    tombol().at(-1)?.focus(); // "Kembali mengerjakan": pilihan yang aman
    const tekan = (e: KeyboardEvent) => {
      if (e.key === "Escape") { setKonfirmasi(false); return; }
      if (e.key !== "Tab") return;
      const t = tombol();
      if (!t.length) return;
      const pertama = t[0], terakhir = t[t.length - 1];
      if (e.shiftKey && document.activeElement === pertama) { e.preventDefault(); terakhir.focus(); }
      else if (!e.shiftKey && document.activeElement === terakhir) { e.preventDefault(); pertama.focus(); }
    };
    document.addEventListener("keydown", tekan);
    return () => { document.removeEventListener("keydown", tekan); pembuka?.focus(); };
  }, [konfirmasi]);

  const akhiri = useCallback(async () => {
    if (selesai) return;
    setSelesai(true);
    setGalatAkhiri(null);
    try {
      await selesaiAksi(attemptId);
    } catch (e) {
      if (isNextRedirect(e)) throw e;
      setSelesai(false);
      setGalatAkhiri("Gagal mengakhiri tryout. Periksa koneksi lalu coba lagi.");
    }
  }, [attemptId, selesai]);

  // Timer: server memberi sisa waktu, jam perangkat hanya dipakai untuk selisih (mengubah jam HP tidak menambah waktu).
  useEffect(() => {
    dasar.current = { sisa: status.sisa_detik, t: performance.now() };
    mulaiSoal.current = sekarang();
    q.current = antrean(localStorage, `tryout:${attemptId}`);
    const id = setInterval(() => {
      const s = Math.max(0, dasar.current.sisa - Math.floor((performance.now() - dasar.current.t) / 1000));
      setSisa(s);
      if (s === 0) void akhiri();
    }, 1000);
    return () => clearInterval(id);
  }, [attemptId, status.sisa_detik, akhiri]);

  const kirim = useCallback(async () => {
    if (!q.current || bergulir.current) return;
    bergulir.current = true;
    try {
      await kirimAntrean(q.current, async (i) => {
        const r = await simpanAksi(attemptId, i);
        if (r.status === "waktu_habis") { setSelesai(true); await selesaiAksi(attemptId); return true; }
        if (typeof r.sisa_detik === "number") dasar.current = { sisa: r.sisa_detik, t: performance.now() };
        return true;
      });
    } finally {
      bergulir.current = false;
      setTertunda(q.current.daftar().length);
    }
  }, [attemptId]);

  useEffect(() => {
    void kirim(); // sisa antrean dari sesi sebelumnya
    const id = setInterval(kirim, 8000);
    window.addEventListener("online", kirim);
    return () => { clearInterval(id); window.removeEventListener("online", kirim); };
  }, [kirim]);

  const muat = useCallback(async (h: number, paksa = false) => {
    if ((!paksa && hal[h]) || h < 1 || h > Math.ceil(status.total / PER_HAL)) return;
    setGalatMuat(null);
    try {
      const r = await muatHalaman(attemptId, h);
      if (r.status !== "ok") { await akhiri(); return; }
      setHal((x) => ({ ...x, [h]: r.soal ?? [] }));
      setPilihan((x) => ({ ...x, ...Object.fromEntries((r.soal ?? []).map((s) => [s.soal_id, x[s.soal_id] ?? s.opsi_id])) }));
    } catch (e) {
      if (isNextRedirect(e)) throw e;
      setGalatMuat("Gagal memuat soal. Periksa koneksi lalu coba lagi.");
    }
  }, [attemptId, hal, status.total, akhiri]);

  const halAktif = Math.ceil(n / PER_HAL);

  const soal = hal[halAktif]?.find((s) => s.nomor === n);
  const pergi = (k: number) => {
    const t = Math.min(status.total, Math.max(1, k));
    setN(t); mulaiSoal.current = sekarang();
    void muat(Math.ceil(t / PER_HAL)); void muat(Math.ceil(t / PER_HAL) + 1); // halaman berikutnya diambil lebih dulu
  };

  const catat = (s: SoalCat, opsiId: string | null, r: boolean) => {
    q.current?.taruh({ soalId: s.soal_id, opsiId, ragu: r, waktu: (sekarang() - mulaiSoal.current) / 1000, ts: sekarang() });
    setTertunda(q.current?.daftar().length ?? 0);
    void kirim();
  };
  const pilih = (opsiId: string) => {
    if (!soal) return;
    setPilihan((x) => ({ ...x, [soal.soal_id]: opsiId }));
    setDijawab((x) => new Set(x).add(n));
    catat(soal, opsiId, ragu.has(n));
  };
  const toggleRagu = () => {
    if (!soal) return;
    const baru = new Set(ragu);
    if (baru.has(n)) baru.delete(n); else baru.add(n);
    setRagu(baru);
    catat(soal, pilihan[soal.soal_id] ?? null, baru.has(n));
  };

  const label = status.subtes.find((s) => n >= s.dari && n <= s.sampai)?.kode ?? "";
  const jumlahHijau = [...dijawab].filter((k) => !ragu.has(k)).length;
  const jumlahAbu = status.total - new Set([...dijawab, ...ragu]).size;
  const belumDijawab = status.total - dijawab.size;

  // Pintasan keyboard desktop: A-E / 1-5 pilih jawaban, Panah kiri/kanan pindah soal, R ragu-ragu
  const aksiCatRef = useRef<{
    pilih: (id: string) => void;
    pergi: (k: number) => void;
    toggleRagu: () => void;
  } | null>(null);
  useEffect(() => {
    aksiCatRef.current = { pilih, pergi, toggleRagu };
  });

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (konfirmasi) return;
      if (daftarBuka) {
        if (e.key === "Escape") setDaftarBuka(false);
        return;
      }
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      const k = e.key.toLowerCase();
      if (soal) {
        const idxHuruf = ["a", "b", "c", "d", "e"].indexOf(k);
        const idxAngka = ["1", "2", "3", "4", "5"].indexOf(k);
        const idx = idxHuruf >= 0 ? idxHuruf : idxAngka;
        if (idx >= 0 && soal.opsi[idx]) {
          e.preventDefault();
          aksiCatRef.current?.pilih(soal.opsi[idx].id);
          return;
        }
      }
      if (e.key === "ArrowLeft" && n > 1) {
        e.preventDefault();
        aksiCatRef.current?.pergi(n - 1);
        return;
      }
      if (e.key === "ArrowRight" && n < status.total) {
        e.preventDefault();
        aksiCatRef.current?.pergi(n + 1);
        return;
      }
      if (k === "r") {
        e.preventDefault();
        aksiCatRef.current?.toggleRagu();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [konfirmasi, daftarBuka, soal, n, status.total]);

  return (
    <div className="cat">
      <header className="cat-atas">
        <div>
          <div className="muted">{label}{soal ? ` · ${soal.sub_topik}` : ""}</div>
          <div style={{ fontWeight: 600 }}>Soal {n} / {status.total}</div>
        </div>
        <div className="baris-aksi" style={{ gap: 8, flexWrap: "nowrap" }}>
          <button
            type="button"
            className="tombol ringkas tombol-daftar-mobile"
            onClick={() => setDaftarBuka(true)}
            aria-label={`Buka daftar soal, ${dijawab.size} dari ${status.total} dijawab`}
          >
            Daftar ({dijawab.size}/{status.total})
          </button>
          <div className={`timer${sisa <= 60 ? " genting" : sisa <= 600 ? " hampir" : ""}`} role="timer" aria-label="Sisa waktu">{jam(sisa)}</div>
        </div>
      </header>
      {sisa > 0 && sisa <= 600 && <p className="info-offline" role="status">Sisa waktu kurang dari {sisa <= 60 ? "1" : "10"} menit.</p>}
      {tertunda > 0 && <p className="info-offline" role="status">{tertunda} jawaban tersimpan di perangkat, menunggu koneksi.</p>}
      {galatAkhiri && !konfirmasi && <p className="info-offline" role="alert">{galatAkhiri}</p>}

      <main className="cat-isi">
        <div className="cat-soal">
          {!soal ? (
            <div className="kartu">
              {galatMuat ? (
                <>
                  <p role="alert" className="galat">{galatMuat}</p>
                  <button className="tombol utama" type="button" onClick={() => void muat(halAktif, true)}>Coba muat ulang</button>
                </>
              ) : (
                <KerangkaMemuat judul="Memuat soal" />
              )}
            </div>
          ) : (
            <>
              <div className="soal">{soal.teks.split("\n").map((b, i) => <p key={i}>{b}</p>)}</div>
              {soal.gambar_url && <img src={soal.gambar_url} alt="Gambar soal" className="gambar-soal" />}
              <div className="kolom" role="radiogroup" aria-label="Pilihan jawaban" onKeyDown={panahRadio}>
                {soal.opsi.map((o, x) => (
                  <button key={o.id} role="radio" aria-checked={pilihan[soal.soal_id] === o.id} tabIndex={tabRadio(pilihan[soal.soal_id] === o.id, !!pilihan[soal.soal_id], x)} className={pilihan[soal.soal_id] === o.id ? "opsi dipilih" : "opsi"} onClick={() => pilih(o.id)}>
                    <b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />
                  </button>
                ))}
              </div>
            </>
          )}
          <div className="nav3">
            <button className="tombol" disabled={n === 1} onClick={() => pergi(n - 1)}>Sebelumnya</button>
            <button className={ragu.has(n) ? "tombol ragu aktif" : "tombol ragu"} aria-pressed={ragu.has(n)} onClick={toggleRagu}>Ragu-ragu</button>
            <button className="tombol utama" disabled={n === status.total} onClick={() => pergi(n + 1)}>Berikutnya</button>
          </div>
          <p className="hint-keyboard">
            Pintasan: <kbd>A</kbd>–<kbd>E</kbd> pilih jawaban · <kbd>←</kbd>/<kbd>→</kbd> pindah soal · <kbd>R</kbd> ragu-ragu
          </p>
        </div>

        <aside className="cat-panel">
          <section className="kartu" aria-label="Daftar soal">
            <div className="baris-aksi">
              <strong>Daftar soal 1-{status.total}</strong>
              <span className="muted">{dijawab.size}/{status.total} dijawab</span>
            </div>
            <div className="grid-nomor">
              {Array.from({ length: status.total }, (_, i) => i + 1).map((k) => (
                <button key={k} aria-label={`Soal ${k}${ragu.has(k) ? ", ragu-ragu" : dijawab.has(k) ? ", dijawab" : ", belum dijawab"}`} aria-current={k === n}
                  className={`nomor ${ragu.has(k) ? "n-ragu" : dijawab.has(k) ? "n-jawab" : ""} ${k === n ? "n-aktif" : ""}`} onClick={() => pergi(k)}>{k}</button>
              ))}
            </div>
            <div className="legenda">
              <span>✓ Hijau: {jumlahHijau}</span>
              <span>? Kuning: {ragu.size}</span>
              <span>Abu: {jumlahAbu}</span>
            </div>
          </section>
        </aside>
      </main>

      <footer className="cat-bawah">
        <button className="tombol gelap" disabled={selesai} onClick={() => { setGalatAkhiri(null); setKonfirmasi(true); }}>
          {selesai ? "Menyelesaikan tryout…" : "Selesai tryout"}
        </button>
      </footer>

      {daftarBuka && (
        <div
          className="modal modal-daftar"
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-daftar-mobile"
          onClick={(e) => { if (e.target === e.currentTarget) setDaftarBuka(false); }}
        >
          <div className="kartu">
            <div className="baris-aksi">
              <strong id="judul-daftar-mobile">Daftar soal 1-{status.total}</strong>
              <button type="button" className="tombol ringkas" onClick={() => setDaftarBuka(false)}>Tutup</button>
            </div>
            <div className="legenda">
              <span>✓ Hijau: {jumlahHijau}</span>
              <span>? Kuning: {ragu.size}</span>
              <span>Abu: {jumlahAbu}</span>
            </div>
            <div className="grid-nomor">
              {Array.from({ length: status.total }, (_, i) => i + 1).map((k) => (
                <button
                  key={k}
                  type="button"
                  aria-label={`Soal ${k}${ragu.has(k) ? ", ragu-ragu" : dijawab.has(k) ? ", dijawab" : ", belum dijawab"}`}
                  aria-current={k === n}
                  className={`nomor ${ragu.has(k) ? "n-ragu" : dijawab.has(k) ? "n-jawab" : ""} ${k === n ? "n-aktif" : ""}`}
                  onClick={() => { pergi(k); setDaftarBuka(false); }}
                >
                  {k}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {konfirmasi && (
        <div className="modal" ref={dialog} role="dialog" aria-modal="true" aria-labelledby="judul-selesai">
          <div className="kartu">
            <h2 id="judul-selesai" style={{ marginTop: 0 }}>Akhiri tryout?</h2>
            <p>{belumDijawab} soal belum dijawab{ragu.size > 0 ? ` dan ${ragu.size} soal masih ragu-ragu` : ""}. Setelah diakhiri, jawaban tidak bisa diubah.</p>
            {tertunda > 0 && <p className="galat">{tertunda} jawaban belum terkirim. Tunggu koneksi sebentar sebelum mengakhiri.</p>}
            {galatAkhiri && <p role="alert" className="galat">{galatAkhiri}</p>}
            <button className="tombol gelap" disabled={selesai || tertunda > 0} onClick={() => void akhiri()}>
              {selesai ? "Mengakhiri…" : "Ya, akhiri sekarang"}
            </button>
            <button className="tombol" disabled={selesai} onClick={() => setKonfirmasi(false)}>Kembali mengerjakan</button>
          </div>
        </div>
      )}
    </div>
  );
}

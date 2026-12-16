export type ProgresTopik = {
  id: string;
  slug: string;
  nama: string;
  subtes_kode: string;
  jumlah: number;
  dijawab: number;
  persen: number | null;
};

export type InfoStreak = {
  streak: number;
  aktifHariIni: boolean;
};

/**
 * Menghitung streak harian berturut-turut berdasarkan daftar tanggal YYYY-MM-DD (WIB).
 * Jika hari ini belum aktif tetapi kemarin aktif, streak tetap dihitung (belum putus).
 */
export function hitungStreak(tanggalList: string[], hariIni: string): InfoStreak {
  const unik = new Set(tanggalList.filter((t) => /^\d{4}-\d{2}-\d{2}$/.test(t)));
  const aktifHariIni = unik.has(hariIni);
  const geserHari = (iso: string, delta: number): string => {
    const [y, m, d] = iso.split("-").map(Number);
    const dt = new Date(Date.UTC(y, m - 1, d + delta));
    return dt.toISOString().slice(0, 10);
  };

  let cursor = aktifHariIni ? hariIni : geserHari(hariIni, -1);
  if (!unik.has(cursor)) return { streak: 0, aktifHariIni: false };

  let streak = 0;
  while (unik.has(cursor)) {
    streak += 1;
    cursor = geserHari(cursor, -1);
  }
  return { streak, aktifHariIni };
}

/**
 * Mengembalikan tanggal hari ini dalam zona waktu WIB (UTC+7) berformat YYYY-MM-DD.
 */
export function tanggalHariIniWib(sekarang: Date = new Date()): string {
  const wib = new Date(sekarang.getTime() + 7 * 60 * 60 * 1000);
  return wib.toISOString().slice(0, 10);
}

/**
 * Memilih 1 sub-topik paling direkomendasikan untuk dilatih selanjutnya:
 * 1. Sub-topik yang sudah dijawab dengan akurasi terendah (< 80%).
 * 2. Jika semua >= 80% atau belum ada yang dijawab, pilih sub-topik yang belum pernah dijawab.
 * 3. Fallback ke sub-topik dengan akurasi terendah.
 */
export function pilihRekomendasi(daftar: ProgresTopik[]): ProgresTopik | null {
  const tersedia = daftar.filter((t) => t.jumlah > 0);
  if (tersedia.length === 0) return null;

  const perluLatihan = tersedia
    .filter((t) => t.dijawab > 0 && t.persen !== null && t.persen < 80)
    .sort((a, b) => (a.persen ?? 100) - (b.persen ?? 100) || a.dijawab - b.dijawab);
  if (perluLatihan.length > 0) return perluLatihan[0];

  const belumDicoba = tersedia.find((t) => t.dijawab === 0);
  if (belumDicoba) return belumDicoba;

  return [...tersedia].sort((a, b) => (a.persen ?? 100) - (b.persen ?? 100))[0] ?? null;
}

export function hitungAmbang(skor: number, ambang: number): { persen: number; kurang: number; lulus: boolean } {
  const lulus = skor >= ambang;
  const kurang = Math.max(0, ambang - skor);
  const persen = ambang > 0 ? Math.min(100, Math.round((skor / ambang) * 100)) : 100;
  return { persen, kurang, lulus };
}

export function hitungPersentil(skorSendiri: number, semuaSkor: number[]): number | null {
  if (semuaSkor.length < 2) return null;
  const dibawahAtauSama = semuaSkor.filter((s) => s <= skorSendiri).length;
  return Math.max(1, Math.min(99, Math.round((dibawahAtauSama / semuaSkor.length) * 100)));
}

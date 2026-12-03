// Antrean jawaban tryout di perangkat: jawaban ditulis lokal dulu, dikirim ke server saat koneksi ada.
// shortcut: localStorage (sinkron, ~5 MB), cukup untuk 110 jawaban; pindah ke IndexedDB bila perlu data lebih besar.
export type ItemJawaban = { soalId: string; opsiId: string | null; ragu: boolean; waktu: number; ts: number };
type Penyimpan = Pick<Storage, "getItem" | "setItem">;

export function antrean(simpan: Penyimpan, kunci: string) {
  const baca = (): Record<string, ItemJawaban> => {
    try { return JSON.parse(simpan.getItem(kunci) ?? "{}"); } catch { return {}; }
  };
  const tulis = (q: Record<string, ItemJawaban>) => simpan.setItem(kunci, JSON.stringify(q));
  return {
    taruh(i: ItemJawaban) { const q = baca(); q[i.soalId] = i; tulis(q); }, // satu entri per soal: yang terbaru menang
    daftar: () => Object.values(baca()).sort((a, b) => a.ts - b.ts),
    // Hapus hanya bila belum ada pilihan yang lebih baru untuk soal yang sama.
    hapus(i: ItemJawaban) { const q = baca(); if (q[i.soalId]?.ts === i.ts) { delete q[i.soalId]; tulis(q); } },
  };
}

// Kirim berurutan; berhenti di kegagalan pertama dan sisakan sisanya untuk percobaan berikutnya.
export async function kirimAntrean(a: ReturnType<typeof antrean>, kirim: (i: ItemJawaban) => Promise<boolean>) {
  for (const i of a.daftar()) {
    if (!(await kirim(i).catch(() => false))) return false;
    a.hapus(i);
  }
  return true;
}

const WIB_MS = 7 * 3600_000;
const HARI_MS = 86_400_000;

// Detik sampai pukul 00.00 WIB berikutnya (reset kuota harian).
export function detikKeReset(sekarang = Date.now()): number {
  return Math.ceil((HARI_MS - ((sekarang + WIB_MS) % HARI_MS)) / 1000);
}

export function formatSisa(detik: number): string {
  const j = Math.floor(detik / 3600), m = Math.floor((detik % 3600) / 60);
  return j > 0 ? `${j} jam ${m} menit` : `${Math.max(m, 1)} menit`;
}

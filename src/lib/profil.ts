// Nomor HP Indonesia ke format E.164. null jika bukan nomor seluler yang valid.
export function normalisasiHp(input: string): string | null {
  let d = input.replace(/[\s().-]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("0")) d = "62" + d.slice(1);
  return /^628\d{8,11}$/.test(d) ? "+" + d : null;
}

const WIB_MS = 7 * 3600_000;
const hariWib = (ms: number) => Math.floor((ms + WIB_MS) / 86_400_000);

// Selisih hari kalender (WIB) dari sekarang ke tanggal target "YYYY-MM-DD". Negatif jika sudah lewat.
export function hitungHariKe(tanggal: string, sekarang = Date.now()): number {
  return Math.floor(Date.parse(tanggal + "T00:00:00Z") / 86_400_000) - hariWib(sekarang);
}

export type InputProfil = { formasi_incaran: string; jenis_formasi: string; jenjang: string; tanggal_ujian_target: string };

// Mengembalikan pesan galat, atau null jika valid. jenisValid = kode dari tabel jenis_formasi.
export function validasiProfil(p: InputProfil, jenisValid: string[]): string | null {
  if (p.formasi_incaran.trim().length < 3 || p.formasi_incaran.length > 100) return "Isi formasi incaran (3-100 karakter).";
  if (!jenisValid.includes(p.jenis_formasi)) return "Jenis formasi tidak dikenal.";
  if (!["SMA/SMK", "D3", "D4/S1", "S2"].includes(p.jenjang)) return "Pilih jenjang pendidikan.";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(p.tanggal_ujian_target) || Number.isNaN(Date.parse(p.tanggal_ujian_target))) return "Tanggal ujian tidak valid.";
  return null;
}

// Mengembalikan pesan galat, atau null jika valid. Dipakai admin saat menambah jenis formasi.
export function validasiJenisFormasi(kode: string, nama: string): string | null {
  if (!/^[a-z][a-z0-9_]{1,30}$/.test(kode)) return "Kode: huruf kecil, angka, atau garis bawah (2 sampai 31 karakter), diawali huruf.";
  if (nama.trim().length < 3 || nama.trim().length > 60) return "Nama harus 3 sampai 60 karakter.";
  return null;
}

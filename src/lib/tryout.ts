import "server-only";
import { admin } from "@/lib/supabase/admin";

export type SoalCat = { nomor: number; soal_id: string; teks: string; gambar_url: string | null; subtes: string; sub_topik: string; opsi: { id: string; label: string; teks: string }[]; opsi_id: string | null; ragu: boolean };
export type HalamanCat = { status: "ok" | "selesai" | "waktu_habis"; sisa_detik?: number; soal?: SoalCat[] };
export type StatusCat = { status: string; sisa_detik: number; total: number; dijawab: number[]; ragu: number[]; subtes: { kode: string; dari: number; sampai: number }[] };
export type PaketTryout = { id: string; nama: string; tipe: string; min_tier: string; jumlah_soal: number; durasi_menit: number | null; status: "ok" | "terkunci" | "belum_buka" | "sudah_tutup"; percobaan: number; berjalan: string | null };
export type SubtesHasil = { skor: number; ambang: number | null; lulus: boolean; jumlah: number; dijawab: number; kosong: number; benar: number | null; salah: number | null };
export type HasilTryout = { attempt_id: string; status: string; paket: string; attempt_ke: number; total: number; lulus: boolean; skor_twk: number; skor_tiu: number; skor_tkp: number; detail: { subtes: Record<string, SubtesHasil>; rata_detik: number | null; konfigurasi_versi: number; mode_akses: boolean } };
export type Riwayat = { attempt_id: string; paket: string; attempt_ke: number; selesai: string; total: number; lulus: boolean };

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const { data, error } = await admin().rpc(fn, args);
  if (error) throw new Error(error.message);
  return data as T;
}

export type SoalUlasan = { nomor: number; soal_id: string; teks: string; gambar_url: string | null; subtes: string; sub_topik: string; opsi: { id: string; label: string; teks: string }[]; jawaban: string | null; kunci: { opsi_id?: string; skor?: Record<string, number> }; ada_pembahasan: boolean };
export type Ulasan = { status: "ok" | "berjalan"; gratis: boolean; sisa_jatah: number | null; soal: SoalUlasan[] };
export type Pembahasan = { status: "ok" | "terkunci" | "tidak_ada" | "belum_boleh"; teks?: string; rujukan?: string; cuplikan?: string };
export type Analitik = { status: "terkunci" } | { status: "ok"; tren: { attempt_id: string; paket: string; ke: number; total: number; twk: number; tiu: number; tkp: number; lulus: boolean }[]; sub_topik: { nama: string; subtes: string; jumlah: number; persen: number }[] };
export type Transaksi = { id: string; tier: "premium" | "pro"; durasi: "bulan" | "musim"; durasi_hari: number | null; nominal: number; metode: string | null; dibuat: string; dibayar: string | null; status: "menunggu" | "berhasil" | "gagal" | "kedaluwarsa" | "refund" };
export type Langganan = { tier: "gratis" | "premium" | "pro"; berakhir: string | null; paket: { id: string; tier: "premium" | "pro"; durasi: "bulan" | "musim"; durasi_hari: number | null; berakhir_pada: string | null; harga: number }[] };

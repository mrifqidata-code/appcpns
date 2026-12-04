import "server-only";
import { redirect } from "next/navigation";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";

// Cek peran di sini hanya untuk mengarahkan halaman; yang menolak sungguhan adalah fungsi SQL (wajib_peran).
export async function aktor(...perlu: string[]) {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  const peran = await rpc<string[]>("peran_saya", { uid: u.id });
  if (perlu.length && !peran.includes("super_admin") && !perlu.some((p) => peran.includes(p))) redirect("/admin");
  return { uid: u.id, peran, superAdmin: peran.includes("super_admin") };
}

// Jalankan aksi; bila gagal, kembali ke halaman asal membawa pesan galat.
export async function coba(kembali: string, fn: () => Promise<void>) {
  let galat: string | null = null;
  try { await fn(); } catch (e) { galat = e instanceof Error ? e.message : "gagal"; }
  if (galat) redirect(`${kembali}${kembali.includes("?") ? "&" : "?"}galat=${encodeURIComponent(galat)}`);
}

export type DetailSoal = {
  id: string; status: string; versi: number; teks: string; gambar_url: string | null; kesulitan: number; sumber: string | null; sub_topik_id: string; subtes: string; sub_topik: string; milikku: boolean;
  opsi: { label: string; teks: string; benar: boolean; skor: number | null }[];
  pembahasan: { teks: string; rujukan: string | null } | null;
  review: { tahap: number; versi: number; keputusan: string; catatan: string | null; saya: boolean }[];
};
export type RingkasSoal = { id: string; status: string; versi: number; teks: string; subtes: string; sub_topik: string; milikku: boolean; tahap?: number };
export type DetailKonfigurasi = {
  id: string; versi: number; status: string; berlaku_mulai: string | null; durasi_menit: number; durasi_menit_akses: number | null; perlu_verifikasi: boolean; sumber: string | null; catatan: string | null;
  subtes: { subtes_kode: string; jumlah_soal: number; mode_skor: string; bobot_benar: number; bobot_salah: number; bobot_kosong: number }[];
  ambang: { jenis_formasi: string; subtes_kode: string; nilai: number }[];
  formasi: { kode: string; nama: string }[];
};
export type RingkasPaket = { id: string; nama: string; min_tier: string; status: string; jumlah_soal: number; sesuai: boolean };
export type DetailPaket = {
  id: string; nama: string; min_tier: string; status: string; jadwal_buka: string | null; jadwal_tutup: string | null; sesuai: boolean;
  komposisi: { subtes: string; ada: number; target: number }[];
};

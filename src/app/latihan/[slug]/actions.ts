"use server";
import { ambilSoal, type SoalLatihan } from "@/lib/latihan";
import { ambilSoalKhusus } from "@/lib/engagement";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";

async function uid() {
  const u = await penggunaSaatIni();
  if (!u) throw new Error("belum_masuk");
  return u.id;
}
const galat = (e: { message: string }) =>
  e.message.includes("batas_per_jam") ? "Terlalu banyak soal dalam satu jam. Istirahat sebentar." : "Terjadi kesalahan. Coba lagi.";

export async function muatSoal(slug: string): Promise<{ soal: SoalLatihan[]; galat?: string }> {
  try {
    const id = await uid();
    if (slug === "harian" || slug === "salah" || slug === "tersimpan") {
      return { soal: await ambilSoalKhusus(id, slug) };
    }
    return { soal: await ambilSoal(id, slug) };
  } catch (e) {
    return { soal: [], galat: galat(e as Error) };
  }
}

export type HasilJawab = { status: "ok" | "kuota_habis"; benar: boolean | null; skor: number | null; kunci: { opsi_id?: string; skor?: Record<string, number> }; sisa: number | null; galat?: string };

export async function jawabAksi(soalId: string, opsiId: string, detik: number): Promise<HasilJawab> {
  const { data, error } = await admin().rpc("jawab_latihan", { uid: await uid(), p_soal: soalId, p_opsi: opsiId, p_waktu: Math.max(0, Math.min(Math.round(detik), 3600)) });
  if (error) return { status: "ok", benar: null, skor: null, kunci: {}, sisa: null, galat: galat(error) };
  return data as HasilJawab;
}

export type HasilPembahasan = { status: "ok" | "terkunci" | "belum_boleh" | "tidak_ada"; teks?: string; langkah?: string[]; rujukan?: string; cuplikan?: string };

export async function pembahasanAksi(soalId: string): Promise<HasilPembahasan> {
  const { data } = await admin().rpc("buka_pembahasan", { uid: await uid(), p_soal: soalId });
  return (data ?? { status: "tidak_ada" }) as HasilPembahasan;
}

export async function laporSoal(soalId: string, alasan: string): Promise<boolean> {
  const { error } = await admin().from("laporan_soal").insert({ soal_id: soalId, pelapor_id: await uid(), alasan: alasan.slice(0, 300) });
  return !error || error.code === "23505"; // sudah pernah melapor soal ini: anggap berhasil
}

export async function toggleBookmarkAksi(soalId: string, simpan: boolean): Promise<boolean> {
  const id = await uid();
  const db = admin();
  if (simpan) {
    const { error } = await db.from("bookmark_soal").upsert({ user_id: id, soal_id: soalId }, { onConflict: "user_id,soal_id" });
    return !error;
  }
  const { error } = await db.from("bookmark_soal").delete().eq("user_id", id).eq("soal_id", soalId);
  return !error;
}

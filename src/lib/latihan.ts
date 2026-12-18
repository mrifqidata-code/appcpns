import "server-only";
import { cache } from "react";
import { admin } from "@/lib/supabase/admin";

export type OpsiSoal = { id: string; label: string; teks: string };
export type SoalLatihan = { soal_id: string; teks: string; gambar_url: string | null; opsi: OpsiSoal[] };
export type Kuota = { tier: "gratis" | "premium" | "pro"; batas: number | null; terpakai: number; sisa: number | null };

export const kuotaPengguna = cache(async (uid: string): Promise<Kuota> => {
  const { data } = await admin().rpc("kuota_latihan", { uid }).single<Kuota>();
  return data ?? { tier: "gratis", batas: null, terpakai: 0, sisa: null };
});

export async function ambilSoal(uid: string, slug: string, n = 10): Promise<SoalLatihan[]> {
  const { data, error } = await admin().rpc("ambil_soal_latihan", { uid, p_slug: slug, n });
  if (error) throw new Error(error.message.includes("batas_per_jam") ? "batas_per_jam" : error.message);
  return (data ?? []) as SoalLatihan[];
}

export async function daftarSubTopik() {
  const db = admin();
  const { data: topik } = await db.from("sub_topik").select("id, slug, nama, subtes_kode, kelompok").order("subtes_kode").order("nama");
  const daftar = topik ?? [];
  return Promise.all(
    daftar.map(async (t) => {
      const { count } = await db.from("soal").select("*", { count: "exact", head: true }).eq("sub_topik_id", t.id).eq("status", "terbit");
      return { ...t, jumlah: count ?? 0 };
    }),
  );
}

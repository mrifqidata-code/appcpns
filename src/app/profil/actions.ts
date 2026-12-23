"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { validasiProfil } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";

export async function simpanProfil(_: { galat?: string }, f: FormData): Promise<{ galat?: string }> {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const db = admin();
  const input = {
    formasi_incaran: String(f.get("formasi_incaran") ?? ""),
    jenis_formasi: String(f.get("jenis_formasi") ?? ""),
    jenjang: String(f.get("jenjang") ?? ""),
    tanggal_ujian_target: String(f.get("tanggal_ujian_target") ?? ""),
  };
  const { data: jenis } = await db.from("jenis_formasi").select("kode");
  const galat = validasiProfil(input, (jenis ?? []).map((j) => j.kode));
  if (galat) return { galat };
  const { error } = await db.from("profil").upsert({ user_id: user.id, ...input, formasi_incaran: input.formasi_incaran.trim() });
  if (error) return { galat: "Gagal menyimpan. Coba lagi." };
  redirect("/");
}

export async function simpanTargetCepat(_: { galat?: string; sukses?: boolean }, f: FormData): Promise<{ galat?: string; sukses?: boolean }> {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const formasi = String(f.get("formasi_incaran") ?? "").trim();
  const tanggal = String(f.get("tanggal_ujian_target") ?? "").trim();
  if (formasi.length < 2 || formasi.length > 100) {
    return { galat: "Isi nama formasi incaran (2–100 karakter)." };
  }
  if (tanggal && !/^\d{4}-\d{2}-\d{2}$/.test(tanggal)) {
    return { galat: "Format tanggal target tidak valid." };
  }
  const payload: { user_id: string; formasi_incaran: string; tanggal_ujian_target?: string } = {
    user_id: user.id,
    formasi_incaran: formasi,
  };
  if (tanggal) payload.tanggal_ujian_target = tanggal;
  const { error } = await admin().from("profil").upsert(payload, { onConflict: "user_id" });
  if (error) return { galat: "Gagal menyimpan target. Coba lagi." };
  revalidatePath("/");
  revalidatePath("/profil");
  return { sukses: true };
}

"use server";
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

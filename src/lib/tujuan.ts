import "server-only";
import { admin } from "@/lib/supabase/admin";

// Keluarkan sesi terlama di atas batas, lalu tentukan tujuan: profil target dulu bila belum diisi.
export async function setelahMasuk(uid: string) {
  const db = admin();
  await db.rpc("batasi_sesi", { uid });
  const { data } = await db.from("profil").select("formasi_incaran").eq("user_id", uid).maybeSingle();
  return data?.formasi_incaran ? "/" : "/profil";
}

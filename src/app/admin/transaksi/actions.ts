"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { aktor } from "@/lib/cms";
import { admin } from "@/lib/supabase/admin";
import { rpc } from "@/lib/tryout";

export async function prosesManualAksi(orderId: string, hasil: "berhasil" | "gagal") {
  await aktor("super_admin");
  const { data: trx } = await admin()
    .from("transaksi")
    .select("gateway_ref, nominal, status")
    .eq("gateway_ref", orderId)
    .maybeSingle();

  if (!trx || trx.status !== "menunggu") {
    redirect("/admin/transaksi?info=sudah_diproses");
  }

  await rpc("proses_pembayaran", {
    p_order_id: trx.gateway_ref,
    p_hasil: hasil,
    p_nominal: trx.nominal,
    p_metode: "manual_admin",
  });

  revalidatePath("/admin/transaksi");
  revalidatePath("/langganan");
  redirect(`/admin/transaksi?info=${hasil === "berhasil" ? "aktif" : "ditolak"}`);
}

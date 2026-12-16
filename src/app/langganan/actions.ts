"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asalSitus } from "@/lib/asal";
import { buatHalamanBayar, petaStatus, statusResmi } from "@/lib/midtrans";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";

export async function bayarAksi(paketId: string) {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  let url: string | null = null;
  let galat = "";
  try {
    const t = await rpc<{ order_id: string; nominal: number; nama: string }>("buat_transaksi", { uid: u.id, p_paket: paketId });
    const asal = await asalSitus();
    url = await buatHalamanBayar({ orderId: t.order_id, nominal: t.nominal, namaPaket: t.nama, email: u.email, kembali: `${asal}/langganan?status=selesai` });
  } catch (e) {
    galat = e instanceof Error ? e.message : "gagal";
  }
  if (!url) redirect(`/langganan?galat=${encodeURIComponent(galat)}`);
  redirect(url);
}

export async function cekStatusAksi() {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  const kunci = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!kunci) redirect("/langganan?galat=pembayaran_belum_dikonfigurasi");

  const { data: tertunda } = await admin()
    .from("transaksi")
    .select("gateway_ref")
    .eq("user_id", u.id)
    .eq("status", "menunggu")
    .not("gateway_ref", "is", null)
    .order("created_at", { ascending: false })
    .limit(3);

  let adaBerhasil = false;
  let adaDiperbarui = false;

  for (const row of tertunda ?? []) {
    const orderId = row.gateway_ref;
    if (!orderId) continue;
    const n = await statusResmi(orderId, kunci).catch(() => null);
    if (!n) continue;
    const hasil = petaStatus(n);
    if (!hasil) continue;
    try {
      await rpc("proses_pembayaran", {
        p_order_id: n.order_id,
        p_hasil: hasil,
        p_nominal: Math.round(Number(n.gross_amount)),
        p_metode: n.payment_type ?? null,
      });
      adaDiperbarui = true;
      if (hasil === "berhasil") adaBerhasil = true;
    } catch {
      // Abaikan transaksi yang gagal diproses; lanjut cek berikutnya
    }
  }

  revalidatePath("/langganan");
  if (adaBerhasil) redirect("/langganan?sinkron=berhasil");
  if (adaDiperbarui) redirect("/langganan?sinkron=diperbarui");
  redirect("/langganan?sinkron=menunggu");
}

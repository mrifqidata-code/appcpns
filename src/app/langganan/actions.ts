"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { buatHalamanBayar } from "@/lib/midtrans";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";

export async function bayarAksi(paketId: string) {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  let url: string | null = null;
  let galat = "";
  try {
    const t = await rpc<{ order_id: string; nominal: number; nama: string }>("buat_transaksi", { uid: u.id, p_paket: paketId });
    const h = await headers();
    const asal = h.get("origin") ?? (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
    url = await buatHalamanBayar({ orderId: t.order_id, nominal: t.nominal, namaPaket: t.nama, email: u.email, kembali: `${asal}/langganan?status=selesai` });
  } catch (e) {
    galat = e instanceof Error ? e.message : "gagal";
  }
  if (!url) redirect(`/langganan?galat=${encodeURIComponent(galat)}`);
  redirect(url);
}

"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { asalSitus } from "@/lib/asal";
import { buatCheckoutGateway, sinkronStatusGateway } from "@/lib/pembayaran";
import { mayarTerkonfigurasi } from "@/lib/mayar";
import { tripayTerkonfigurasi } from "@/lib/tripay";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";

export async function bayarAksi(paketId: string) {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  let url: string | null = null;
  let galat = "";
  try {
    const db = admin();
    const [t, asal, { data: profil }] = await Promise.all([
      rpc<{ transaksi_id: string; order_id: string; nominal: number; nama: string }>("buat_transaksi", { uid: u.id, p_paket: paketId }),
      asalSitus(),
      db.from("profil").select("nama, no_hp").eq("user_id", u.id).maybeSingle(),
    ]);
    const checkout = await buatCheckoutGateway({
      orderId: t.order_id,
      nominal: t.nominal,
      namaPaket: t.nama,
      namaPelanggan: profil?.nama,
      email: u.email,
      noHp: profil?.no_hp ?? u.phone,
      asal,
    });
    if (checkout.refMetode && t.transaksi_id) {
      await db.from("transaksi").update({ metode: checkout.refMetode }).eq("id", t.transaksi_id);
    }
    url = checkout.url;
  } catch (e) {
    galat = e instanceof Error ? e.message : "gagal";
  }
  if (!url) redirect(`/langganan?galat=${encodeURIComponent(galat)}`);
  redirect(url);
}

export async function cekStatusAksi() {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  const adaGateway = Boolean(process.env.MIDTRANS_SERVER_KEY?.trim()) || tripayTerkonfigurasi() || mayarTerkonfigurasi();
  if (!adaGateway) redirect("/langganan?galat=pembayaran_belum_dikonfigurasi");

  const { data: tertunda } = await admin()
    .from("transaksi")
    .select("gateway_ref, metode")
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
    const status = await sinkronStatusGateway(orderId, row.metode);
    if (!status) continue;
    try {
      await rpc("proses_pembayaran", {
        p_order_id: status.orderId,
        p_hasil: status.hasil,
        p_nominal: status.nominal,
        p_metode: status.metode,
      });
      adaDiperbarui = true;
      if (status.hasil === "berhasil") adaBerhasil = true;
    } catch {
      // Abaikan transaksi yang gagal diproses; lanjut cek berikutnya
    }
  }

  revalidatePath("/langganan");
  if (adaBerhasil) redirect("/langganan?sinkron=berhasil");
  if (adaDiperbarui) redirect("/langganan?sinkron=diperbarui");
  redirect("/langganan?sinkron=menunggu");
}

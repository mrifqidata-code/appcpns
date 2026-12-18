import {
  mayarTerkonfigurasi,
  petaStatusMayar,
  statusResmiMayar,
  tokenMayarValid,
  type NotifikasiMayar,
} from "@/lib/mayar";
import { admin } from "@/lib/supabase/admin";
import { rpc } from "@/lib/tryout";

// URL Webhook Mayar: https://appcpns.vercel.app/api/mayar (opsional: ?token=MAYAR_WEBHOOK_TOKEN)
export async function POST(req: Request) {
  const url = new URL(req.url);
  const tokenHeader = req.headers.get("x-callback-token") ?? url.searchParams.get("token");
  if (!tokenMayarValid(tokenHeader, process.env.MAYAR_WEBHOOK_TOKEN)) {
    return Response.json({ success: false, message: "token tidak valid" }, { status: 401 });
  }

  const body = (await req.json().catch(() => null)) as NotifikasiMayar | null;
  if (!body?.data) {
    return Response.json({ success: false, message: "payload tidak valid" }, { status: 400 });
  }

  const hasil = petaStatusMayar(body.event, body.data.status);
  if (!hasil) {
    return Response.json({ success: true, status: "diabaikan" });
  }

  const invoiceId = body.data.invoiceId ?? body.data.id;
  let orderId = body.data.extraData?.orderId;
  let nominal = typeof body.data.amount === "number" ? Math.round(body.data.amount) : 0;

  // Verifikasi resmi ke API Mayar bila API key & invoiceId tersedia
  if (mayarTerkonfigurasi() && invoiceId) {
    const resmi = await statusResmiMayar(invoiceId).catch(() => null);
    if (!resmi) {
      return Response.json({ success: false, message: "status invoice tidak terverifikasi" }, { status: 401 });
    }
    if (petaStatusMayar(undefined, resmi.status) !== hasil) {
      return Response.json({ success: true, status: "diabaikan" });
    }
    orderId = orderId ?? resmi.orderId;
    nominal = Math.round(resmi.amount);
  }

  // Fallback cari orderId lewat referensi invoice yang disimpan di transaksi.metode
  if (!orderId && invoiceId) {
    const { data: trx } = await admin()
      .from("transaksi")
      .select("gateway_ref")
      .eq("metode", `mayar-inv:${invoiceId}`)
      .maybeSingle();
    orderId = trx?.gateway_ref ?? undefined;
  }

  if (!orderId) {
    return Response.json({ success: false, message: "orderId tidak ditemukan" }, { status: 400 });
  }

  try {
    const r = await rpc<Record<string, unknown>>("proses_pembayaran", {
      p_order_id: orderId,
      p_hasil: hasil,
      p_nominal: nominal,
      p_metode: body.data.paymentMethod ?? "mayar",
    });
    return Response.json({ success: true, ...r });
  } catch (e) {
    console.error("mayar: proses_pembayaran gagal", orderId, e instanceof Error ? e.message : e);
    return Response.json({ success: false, message: e instanceof Error ? e.message : "gagal" }, { status: 400 });
  }
}

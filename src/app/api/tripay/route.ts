import {
  hitungNominalAsliTripay,
  petaStatusTripay,
  tandaTanganTripayValid,
  type NotifikasiTripay,
} from "@/lib/tripay";
import { rpc } from "@/lib/tryout";

// URL ini diisi di dashboard Tripay (Merchant -> Edit -> Callback URL): https://appcpns.vercel.app/api/tripay
export async function POST(req: Request) {
  const privateKey = process.env.TRIPAY_PRIVATE_KEY?.trim();
  if (!privateKey) {
    console.error("tripay: TRIPAY_PRIVATE_KEY kosong");
    return Response.json({ success: false, message: "belum dikonfigurasi" }, { status: 503 });
  }

  const rawBody = await req.text();
  const sig = req.headers.get("x-callback-signature");
  if (!tandaTanganTripayValid(rawBody, sig, privateKey)) {
    console.error("tripay: tanda tangan callback tidak valid");
    return Response.json({ success: false, message: "tanda tangan tidak valid" }, { status: 401 });
  }

  const event = req.headers.get("x-callback-event");
  if (event && event !== "payment_status") {
    return Response.json({ success: true, status: "diabaikan" });
  }

  let data: NotifikasiTripay;
  try {
    data = JSON.parse(rawBody) as NotifikasiTripay;
  } catch {
    return Response.json({ success: false, message: "payload tidak valid" }, { status: 400 });
  }

  if (!data?.merchant_ref) {
    return Response.json({ success: false, message: "merchant_ref kosong" }, { status: 400 });
  }

  const hasil = petaStatusTripay(data.status);
  if (!hasil) {
    return Response.json({ success: true, status: "diabaikan" });
  }

  try {
    const nominal = hitungNominalAsliTripay(data.total_amount, data.fee_customer);
    const r = await rpc<Record<string, unknown>>("proses_pembayaran", {
      p_order_id: data.merchant_ref,
      p_hasil: hasil,
      p_nominal: nominal,
      p_metode: data.payment_method_code ?? data.payment_method ?? "tripay",
    });
    return Response.json({ success: true, ...r });
  } catch (e) {
    console.error("tripay: proses_pembayaran gagal", data.merchant_ref, e instanceof Error ? e.message : e);
    return Response.json({ success: false, message: e instanceof Error ? e.message : "gagal" }, { status: 400 });
  }
}

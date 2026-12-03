import { petaStatus, statusResmi, tandaTanganValid, type Notifikasi } from "@/lib/midtrans";
import { rpc } from "@/lib/tryout";

// URL ini diisi di dashboard Midtrans (Settings, Configuration, Payment Notification URL).
export async function POST(req: Request) {
  const kunci = process.env.MIDTRANS_SERVER_KEY?.trim(); // spasi/baris baru bawaan salin-tempel membuat tanda tangan tak pernah cocok
  if (!kunci) { console.error("midtrans: MIDTRANS_SERVER_KEY kosong"); return new Response("belum dikonfigurasi", { status: 503 }); }
  const terima = (await req.json().catch(() => null)) as Notifikasi | null;
  // Data yang dipakai selalu yang terverifikasi: tanda tangan cocok, atau jawaban status resmi dari Midtrans.
  const n = !terima?.order_id ? null : tandaTanganValid(terima, kunci) ? terima : await statusResmi(terima.order_id, kunci).catch(() => null);
  if (!n) { console.error("midtrans: tanda tangan tidak valid dan status resmi tidak terbaca", terima?.order_id, terima?.status_code, terima?.gross_amount); return new Response("tanda tangan tidak valid", { status: 401 }); }
  const hasil = petaStatus(n);
  if (!hasil) return Response.json({ status: "diabaikan" });
  try {
    const r = await rpc("proses_pembayaran", { p_order_id: n.order_id, p_hasil: hasil, p_nominal: Math.round(Number(n.gross_amount)), p_metode: n.payment_type ?? null });
    return Response.json(r);
  } catch (e) {
    // 400 untuk transaksi tak dikenal atau nominal tak cocok: Midtrans akan mencoba lagi dan kita tidak mengaktifkan apa pun.
    console.error("midtrans: proses_pembayaran gagal", n.order_id, e instanceof Error ? e.message : e);
    return new Response(e instanceof Error ? e.message : "gagal", { status: 400 });
  }
}

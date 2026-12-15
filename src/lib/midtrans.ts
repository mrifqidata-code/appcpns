import { createHash, timingSafeEqual } from "node:crypto";

export type Notifikasi = { order_id: string; status_code: string; gross_amount: string; signature_key: string; transaction_status: string; fraud_status?: string; payment_type?: string };

const TIMEOUT_MS = 15_000;

// signature_key = sha512(order_id + status_code + gross_amount + serverKey), dibandingkan tanpa bocor waktu.
export function tandaTanganValid(n: Notifikasi, serverKey: string) {
  if (
    typeof n?.order_id !== "string" ||
    typeof n?.status_code !== "string" ||
    typeof n?.gross_amount !== "string" ||
    typeof n?.signature_key !== "string" ||
    !/^[0-9a-f]+$/i.test(n.signature_key) ||
    n.signature_key.length % 2 !== 0
  ) {
    return false;
  }
  const hitung = createHash("sha512").update(n.order_id + n.status_code + n.gross_amount + serverKey).digest();
  const kirim = Buffer.from(n.signature_key, "hex");
  return kirim.length === hitung.length && timingSafeEqual(kirim, hitung);
}

// Midtrans -> hasil internal. null = belum final (pending), abaikan.
export function petaStatus(n: Pick<Notifikasi, "transaction_status" | "fraud_status">): "berhasil" | "gagal" | "kedaluwarsa" | null {
  const s = n.transaction_status;
  if (s === "settlement" || (s === "capture" && (n.fraud_status ?? "accept") === "accept")) return "berhasil";
  if (s === "expire") return "kedaluwarsa";
  if (s === "deny" || s === "cancel" || s === "failure") return "gagal";
  return null;
}

const basis = () => (process.env.MIDTRANS_IS_PRODUCTION === "true" ? "https://app.midtrans.com" : "https://app.sandbox.midtrans.com");

// Halaman bayar hosted Midtrans (Snap). Mengembalikan URL untuk dibuka pengguna.
export async function buatHalamanBayar(o: { orderId: string; nominal: number; namaPaket: string; email?: string | null; kembali: string }) {
  const kunci = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!kunci) throw new Error("pembayaran_belum_dikonfigurasi");
  const r = await fetch(`${basis()}/snap/v1/transactions`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { "Content-Type": "application/json", Accept: "application/json", Authorization: "Basic " + Buffer.from(kunci + ":").toString("base64") },
    body: JSON.stringify({
      transaction_details: { order_id: o.orderId, gross_amount: o.nominal },
      item_details: [{ id: o.orderId, price: o.nominal, quantity: 1, name: `KisiCPNS ${o.namaPaket}`.slice(0, 50) }],
      customer_details: o.email ? { email: o.email } : undefined,
      callbacks: { finish: o.kembali },
      expiry: { unit: "minutes", duration: 30 },
    }),
  });
  const j = (await r.json()) as { redirect_url?: string; error_messages?: string[] };
  if (!r.ok || !j.redirect_url) throw new Error(j.error_messages?.[0] ?? "gagal_membuat_pembayaran");
  return j.redirect_url;
}

// Tanda tangan notifikasi bisa memakai kunci lain (Midtrans kini punya banyak Server Key). Cadangannya: tanya status ke Midtrans dengan kunci kita.
export async function statusResmi(orderId: string, kunci: string): Promise<Notifikasi | null> {
  const host = process.env.MIDTRANS_IS_PRODUCTION === "true" ? "https://api.midtrans.com" : "https://api.sandbox.midtrans.com";
  const r = await fetch(`${host}/v2/${encodeURIComponent(orderId)}/status`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: "application/json", Authorization: "Basic " + Buffer.from(kunci.trim() + ":").toString("base64") },
  });
  if (!r.ok) { console.error("midtrans: status resmi ditolak", r.status, await r.text().catch(() => "")); return null; }
  const j = (await r.json()) as Notifikasi;
  return j.order_id === orderId ? j : null;
}

import { createHmac, timingSafeEqual } from "node:crypto";

export type NotifikasiTripay = {
  reference?: string;
  merchant_ref: string;
  payment_method?: string;
  payment_method_code?: string;
  total_amount: number;
  fee_merchant?: number;
  fee_customer?: number;
  amount_received?: number;
  is_closed_payment?: number;
  status: string;
};

const TIMEOUT_MS = 15_000;

export function buatSignatureTripay(merchantCode: string, merchantRef: string, amount: number, privateKey: string): string {
  return createHmac("sha256", privateKey).update(`${merchantCode}${merchantRef}${amount}`).digest("hex");
}

// Callback signature Tripay = HMAC-SHA256(rawJsonBody, privateKey), dibandingkan tanpa bocor waktu.
export function tandaTanganTripayValid(rawBody: string, signatureHeader: string | null | undefined, privateKey: string): boolean {
  if (
    typeof rawBody !== "string" ||
    typeof signatureHeader !== "string" ||
    !/^[0-9a-f]+$/i.test(signatureHeader) ||
    signatureHeader.length % 2 !== 0
  ) {
    return false;
  }
  const hitung = createHmac("sha256", privateKey).update(rawBody).digest();
  const kirim = Buffer.from(signatureHeader, "hex");
  return kirim.length === hitung.length && timingSafeEqual(kirim, hitung);
}

export function petaStatusTripay(status: string | undefined): "berhasil" | "gagal" | "kedaluwarsa" | null {
  const s = (status ?? "").toUpperCase();
  if (s === "PAID") return "berhasil";
  if (s === "EXPIRED") return "kedaluwarsa";
  if (s === "FAILED" || s === "REFUND") return "gagal";
  return null; // UNPAID / pending
}

// Jika biaya admin dibebankan ke pelanggan (fee_customer > 0), total_amount = harga paket + fee_customer.
export function hitungNominalAsliTripay(totalAmount: number, feeCustomer?: number | null): number {
  return Math.round(Number(totalAmount) - Number(feeCustomer ?? 0));
}

export function tripayTerkonfigurasi(): boolean {
  return Boolean(
    process.env.TRIPAY_API_KEY?.trim() &&
    process.env.TRIPAY_PRIVATE_KEY?.trim() &&
    process.env.TRIPAY_MERCHANT_CODE?.trim(),
  );
}

const basisTripay = () =>
  process.env.TRIPAY_IS_PRODUCTION === "true" ? "https://tripay.co.id/api" : "https://tripay.co.id/api-sandbox";

export async function buatHalamanBayarTripay(o: {
  orderId: string;
  nominal: number;
  namaPaket: string;
  namaPelanggan?: string | null;
  email?: string | null;
  noHp?: string | null;
  kembali: string;
  callbackUrl: string;
  method?: string;
}): Promise<string> {
  const apiKey = process.env.TRIPAY_API_KEY?.trim();
  const privateKey = process.env.TRIPAY_PRIVATE_KEY?.trim();
  const merchantCode = process.env.TRIPAY_MERCHANT_CODE?.trim();
  if (!apiKey || !privateKey || !merchantCode) throw new Error("pembayaran_belum_dikonfigurasi");

  const method = (o.method || process.env.TRIPAY_DEFAULT_METHOD?.trim() || "QRIS").toUpperCase();
  const signature = buatSignatureTripay(merchantCode, o.orderId, o.nominal, privateKey);
  const expiredTime = Math.floor(Date.now() / 1000) + 30 * 60; // 30 menit

  const r = await fetch(`${basisTripay()}/transaction/create`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      method,
      merchant_ref: o.orderId,
      amount: o.nominal,
      customer_name: (o.namaPelanggan?.trim() || "Peserta KisiCPNS").slice(0, 60),
      customer_email: o.email?.trim() || "peserta@kisicpns.id",
      customer_phone: o.noHp?.trim() || "080000000000",
      order_items: [{ name: `KisiCPNS ${o.namaPaket}`.slice(0, 50), price: o.nominal, quantity: 1 }],
      callback_url: o.callbackUrl,
      return_url: o.kembali,
      expired_time: expiredTime,
      signature,
    }),
  });

  const j = (await r.json().catch(() => ({}))) as {
    success?: boolean;
    message?: string;
    data?: { checkout_url?: string };
  };
  if (!r.ok || !j.success || !j.data?.checkout_url) {
    console.error("tripay: gagal membuat transaksi", r.status, j.message);
    throw new Error(j.message ?? "gagal_membuat_pembayaran");
  }
  return j.data.checkout_url;
}

export async function statusResmiTripay(merchantRef: string): Promise<NotifikasiTripay | null> {
  const apiKey = process.env.TRIPAY_API_KEY?.trim();
  if (!apiKey) return null;
  const url = `${basisTripay()}/merchant/transactions?merchant_ref=${encodeURIComponent(merchantRef)}&per_page=5`;
  const r = await fetch(url, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
  });
  if (!r.ok) {
    console.error("tripay: status resmi ditolak", r.status, await r.text().catch(() => ""));
    return null;
  }
  const j = (await r.json().catch(() => ({}))) as { success?: boolean; data?: NotifikasiTripay[] };
  if (!j.success || !Array.isArray(j.data)) return null;
  return j.data.find((item) => item.merchant_ref === merchantRef) ?? null;
}

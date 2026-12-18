import { timingSafeEqual } from "node:crypto";

export type NotifikasiMayar = {
  event?: string;
  data?: {
    id?: string;
    transactionId?: string;
    invoiceId?: string;
    status?: boolean | string;
    amount?: number;
    paymentMethod?: string;
    extraData?: { orderId?: string };
  };
};

const TIMEOUT_MS = 15_000;

export function mayarTerkonfigurasi(): boolean {
  return Boolean(process.env.MAYAR_API_KEY?.trim());
}

const basisMayar = () =>
  process.env.MAYAR_IS_PRODUCTION === "true" ? "https://api.mayar.id/hl/v1" : "https://api.mayar.io/hl/v1";

export function tokenMayarValid(tokenTerima: string | null | undefined, tokenRahasia: string | undefined): boolean {
  const expected = tokenRahasia?.trim();
  if (!expected) return true; // Tidak dikonfigurasi: verifikasi tetap dilakukan via statusResmiMayar bila invoiceId tersedia
  if (typeof tokenTerima !== "string" || !tokenTerima) return false;
  const a = Buffer.from(tokenTerima, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.length === b.length && timingSafeEqual(a, b);
}

export function petaStatusMayar(event: string | undefined, status: boolean | string | undefined): "berhasil" | "gagal" | "kedaluwarsa" | null {
  const ev = (event ?? "").toLowerCase();
  const st = typeof status === "string" ? status.toLowerCase() : status;
  if (ev === "payment.received" && (st === true || st === "paid" || st === "success")) return "berhasil";
  if (!ev && st === "paid") return "berhasil";
  if (st === "expired") return "kedaluwarsa";
  if (st === "failed" || st === "cancelled") return "gagal";
  return null;
}

export async function buatHalamanBayarMayar(o: {
  orderId: string;
  nominal: number;
  namaPaket: string;
  namaPelanggan?: string | null;
  email?: string | null;
  noHp?: string | null;
  kembali: string;
}): Promise<{ url: string; invoiceId: string | null }> {
  const apiKey = process.env.MAYAR_API_KEY?.trim();
  if (!apiKey) throw new Error("pembayaran_belum_dikonfigurasi");

  const expiredAt = new Date(Date.now() + 30 * 60 * 1000).toISOString();
  const hpBersih = (o.noHp ?? "").replace(/\D/g, "");
  const mobile = hpBersih.length >= 10 ? hpBersih : "081234567890";

  const r = await fetch(`${basisMayar()}/invoice/create`, {
    method: "POST",
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      name: (o.namaPelanggan?.trim() || "Peserta KisiCPNS").slice(0, 60),
      email: o.email?.trim() || "peserta@kisicpns.id",
      mobile,
      redirectUrl: o.kembali,
      description: `KisiCPNS ${o.namaPaket}`.slice(0, 100),
      expiredAt,
      items: [{ quantity: 1, rate: o.nominal, description: `KisiCPNS ${o.namaPaket}`.slice(0, 80) }],
      extraData: { orderId: o.orderId },
    }),
  });

  const j = (await r.json().catch(() => ({}))) as {
    statusCode?: number;
    messages?: string;
    data?: { id?: string; link?: string };
  };
  if (!r.ok || !j.data?.link) {
    console.error("mayar: gagal membuat invoice", r.status, j.messages);
    throw new Error(j.messages ?? "gagal_membuat_pembayaran");
  }
  return { url: j.data.link, invoiceId: j.data.id ?? null };
}

export async function statusResmiMayar(invoiceId: string): Promise<{ status: string; amount: number; orderId?: string } | null> {
  const apiKey = process.env.MAYAR_API_KEY?.trim();
  if (!apiKey || !invoiceId) return null;
  const r = await fetch(`${basisMayar()}/invoice/${encodeURIComponent(invoiceId)}`, {
    signal: AbortSignal.timeout(TIMEOUT_MS),
    headers: { Accept: "application/json", Authorization: `Bearer ${apiKey}` },
  });
  if (!r.ok) {
    console.error("mayar: status resmi ditolak", r.status, await r.text().catch(() => ""));
    return null;
  }
  const j = (await r.json().catch(() => ({}))) as {
    data?: { status?: string; amount?: number; extraData?: { orderId?: string } };
  };
  if (!j.data?.status || typeof j.data.amount !== "number") return null;
  return { status: j.data.status, amount: j.data.amount, orderId: j.data.extraData?.orderId };
}

import { buatHalamanBayar as buatHalamanBayarMidtrans, petaStatus as petaStatusMidtrans, statusResmi as statusResmiMidtrans } from "./midtrans";
import {
  buatHalamanBayarTripay,
  hitungNominalAsliTripay,
  petaStatusTripay,
  statusResmiTripay,
  tripayTerkonfigurasi,
} from "./tripay";
import {
  buatHalamanBayarMayar,
  mayarTerkonfigurasi,
  petaStatusMayar,
  statusResmiMayar,
} from "./mayar";

export type NamaGateway = "midtrans" | "tripay" | "mayar" | "manual";

export type InfoManual = {
  siap: boolean;
  wa: string | null;
  rekening: string[];
  qrisUrl: string | null;
};

export function infoPembayaranManual(): InfoManual {
  const waRaw = process.env.MANUAL_WA_NUMBER?.replace(/\D/g, "") ?? "";
  const wa = waRaw.length >= 9 ? waRaw : null;
  const rekening = (process.env.MANUAL_BANK_INFO ?? "")
    .split("|")
    .map((s) => s.trim())
    .filter(Boolean);
  const qrisRaw = process.env.MANUAL_QRIS_URL?.trim() ?? "";
  const qrisUrl = qrisRaw.startsWith("/") || qrisRaw.startsWith("https://") ? qrisRaw : null;
  return {
    siap: Boolean(wa || rekening.length > 0 || qrisUrl),
    wa,
    rekening,
    qrisUrl,
  };
}

export function pilihGateway(
  envGateway: string | undefined,
  midtransSiap: boolean,
  tripaySiap: boolean,
  mayarSiap = false,
  manualSiap = false,
): NamaGateway {
  const g = envGateway?.trim().toLowerCase();
  if (g === "manual") return "manual";
  if (g === "mayar") return "mayar";
  if (g === "tripay") return "tripay";
  if (g === "midtrans") return "midtrans";
  if (!midtransSiap && mayarSiap) return "mayar";
  if (!midtransSiap && tripaySiap) return "tripay";
  if (!midtransSiap && manualSiap) return "manual";
  return "midtrans";
}

export function gatewayAktif(): NamaGateway {
  return pilihGateway(
    process.env.PAYMENT_GATEWAY,
    Boolean(process.env.MIDTRANS_SERVER_KEY?.trim()),
    tripayTerkonfigurasi(),
    mayarTerkonfigurasi(),
    infoPembayaranManual().siap,
  );
}

export async function buatCheckoutGateway(o: {
  orderId: string;
  nominal: number;
  namaPaket: string;
  namaPelanggan?: string | null;
  email?: string | null;
  noHp?: string | null;
  asal: string;
}): Promise<{ url: string; refMetode?: string }> {
  const kembali = `${o.asal}/langganan?status=selesai`;
  const gw = gatewayAktif();
  if (gw === "manual") {
    return {
      url: `/langganan?manual=${encodeURIComponent(o.orderId)}`,
      refMetode: "manual",
    };
  }
  if (gw === "mayar") {
    const res = await buatHalamanBayarMayar({
      orderId: o.orderId,
      nominal: o.nominal,
      namaPaket: o.namaPaket,
      namaPelanggan: o.namaPelanggan,
      email: o.email,
      noHp: o.noHp,
      kembali,
    });
    return { url: res.url, refMetode: res.invoiceId ? `mayar-inv:${res.invoiceId}` : "mayar" };
  }
  if (gw === "tripay") {
    const url = await buatHalamanBayarTripay({
      orderId: o.orderId,
      nominal: o.nominal,
      namaPaket: o.namaPaket,
      namaPelanggan: o.namaPelanggan,
      email: o.email,
      noHp: o.noHp,
      kembali,
      callbackUrl: `${o.asal}/api/tripay`,
    });
    return { url };
  }
  const url = await buatHalamanBayarMidtrans({
    orderId: o.orderId,
    nominal: o.nominal,
    namaPaket: o.namaPaket,
    email: o.email,
    kembali,
  });
  return { url };
}

export type HasilStatusGateway = {
  orderId: string;
  hasil: "berhasil" | "gagal" | "kedaluwarsa";
  nominal: number;
  metode: string | null;
};

async function cekSatuGateway(gw: NamaGateway, orderId: string, metodeTersimpan?: string | null): Promise<HasilStatusGateway | null> {
  if (gw === "mayar") {
    if (!mayarTerkonfigurasi() || !metodeTersimpan?.startsWith("mayar-inv:")) return null;
    const invoiceId = metodeTersimpan.slice("mayar-inv:".length);
    const inv = await statusResmiMayar(invoiceId).catch(() => null);
    if (!inv) return null;
    const hasil = petaStatusMayar(undefined, inv.status);
    if (!hasil) return null;
    return {
      orderId: inv.orderId || orderId,
      hasil,
      nominal: Math.round(inv.amount),
      metode: "mayar",
    };
  }
  if (gw === "tripay") {
    if (!tripayTerkonfigurasi()) return null;
    const n = await statusResmiTripay(orderId).catch(() => null);
    if (!n) return null;
    const hasil = petaStatusTripay(n.status);
    if (!hasil) return null;
    return {
      orderId: n.merchant_ref,
      hasil,
      nominal: hitungNominalAsliTripay(n.total_amount, n.fee_customer),
      metode: n.payment_method_code ?? n.payment_method ?? "tripay",
    };
  }
  const kunci = process.env.MIDTRANS_SERVER_KEY?.trim();
  if (!kunci) return null;
  const n = await statusResmiMidtrans(orderId, kunci).catch(() => null);
  if (!n) return null;
  const hasil = petaStatusMidtrans(n);
  if (!hasil) return null;
  return {
    orderId: n.order_id,
    hasil,
    nominal: Math.round(Number(n.gross_amount)),
    metode: n.payment_type ?? null,
  };
}

export async function sinkronStatusGateway(orderId: string, metodeTersimpan?: string | null): Promise<HasilStatusGateway | null> {
  if (metodeTersimpan === "manual" || metodeTersimpan === "manual_admin") return null;
  if (metodeTersimpan?.startsWith("mayar-inv:")) {
    return cekSatuGateway("mayar", orderId, metodeTersimpan);
  }
  const utama = gatewayAktif();
  const kandidat = ["mayar", "tripay", "midtrans"] as NamaGateway[];
  const urutan: NamaGateway[] = utama === "manual"
    ? kandidat
    : [utama, ...kandidat.filter((g) => g !== utama)];
  for (const gw of urutan) {
    const hasil = await cekSatuGateway(gw, orderId, metodeTersimpan);
    if (hasil) return hasil;
  }
  return null;
}

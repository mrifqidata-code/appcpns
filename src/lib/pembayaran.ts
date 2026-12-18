import { buatHalamanBayar as buatHalamanBayarMidtrans, petaStatus as petaStatusMidtrans, statusResmi as statusResmiMidtrans } from "./midtrans";
import {
  buatHalamanBayarTripay,
  hitungNominalAsliTripay,
  petaStatusTripay,
  statusResmiTripay,
  tripayTerkonfigurasi,
} from "./tripay";

export type NamaGateway = "midtrans" | "tripay";

export function pilihGateway(envGateway: string | undefined, midtransSiap: boolean, tripaySiap: boolean): NamaGateway {
  const g = envGateway?.trim().toLowerCase();
  if (g === "tripay") return "tripay";
  if (g === "midtrans") return "midtrans";
  if (!midtransSiap && tripaySiap) return "tripay";
  return "midtrans";
}

export function gatewayAktif(): NamaGateway {
  return pilihGateway(process.env.PAYMENT_GATEWAY, Boolean(process.env.MIDTRANS_SERVER_KEY?.trim()), tripayTerkonfigurasi());
}

export async function buatCheckoutGateway(o: {
  orderId: string;
  nominal: number;
  namaPaket: string;
  namaPelanggan?: string | null;
  email?: string | null;
  noHp?: string | null;
  asal: string;
}): Promise<string> {
  const kembali = `${o.asal}/langganan?status=selesai`;
  const gw = gatewayAktif();
  if (gw === "tripay") {
    return buatHalamanBayarTripay({
      orderId: o.orderId,
      nominal: o.nominal,
      namaPaket: o.namaPaket,
      namaPelanggan: o.namaPelanggan,
      email: o.email,
      noHp: o.noHp,
      kembali,
      callbackUrl: `${o.asal}/api/tripay`,
    });
  }
  return buatHalamanBayarMidtrans({
    orderId: o.orderId,
    nominal: o.nominal,
    namaPaket: o.namaPaket,
    email: o.email,
    kembali,
  });
}

export type HasilStatusGateway = {
  orderId: string;
  hasil: "berhasil" | "gagal" | "kedaluwarsa";
  nominal: number;
  metode: string | null;
};

async function cekSatuGateway(gw: NamaGateway, orderId: string): Promise<HasilStatusGateway | null> {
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

export async function sinkronStatusGateway(orderId: string): Promise<HasilStatusGateway | null> {
  const utama = gatewayAktif();
  const cadangan: NamaGateway = utama === "tripay" ? "midtrans" : "tripay";
  return (await cekSatuGateway(utama, orderId)) ?? (await cekSatuGateway(cadangan, orderId));
}

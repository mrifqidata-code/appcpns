import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  buatSignatureTripay,
  hitungNominalAsliTripay,
  petaStatusTripay,
  tandaTanganTripayValid,
} from "./tripay";
import { pilihGateway } from "./pembayaran";

describe("Tripay helper & signature", () => {
  it("membuat signature create-transaction HMAC-SHA256 sesuai spesifikasi Tripay", () => {
    const expected = createHmac("sha256", "priv-123").update("T0001KC-abc49000").digest("hex");
    expect(buatSignatureTripay("T0001", "KC-abc", 49000, "priv-123")).toBe(expected);
  });

  it("memvalidasi X-Callback-Signature dengan aman", () => {
    const body = JSON.stringify({ merchant_ref: "KC-1", status: "PAID", total_amount: 49000 });
    const sig = createHmac("sha256", "rahasia").update(body).digest("hex");
    expect(tandaTanganTripayValid(body, sig, "rahasia")).toBe(true);
    expect(tandaTanganTripayValid(body, sig, "salah")).toBe(false);
    expect(tandaTanganTripayValid(body + " ", sig, "rahasia")).toBe(false);
    expect(tandaTanganTripayValid(body, "bukan-hex", "rahasia")).toBe(false);
    expect(tandaTanganTripayValid(body, null, "rahasia")).toBe(false);
  });

  it("memetakan status Tripay ke status internal", () => {
    expect(petaStatusTripay("PAID")).toBe("berhasil");
    expect(petaStatusTripay("EXPIRED")).toBe("kedaluwarsa");
    expect(petaStatusTripay("FAILED")).toBe("gagal");
    expect(petaStatusTripay("REFUND")).toBe("gagal");
    expect(petaStatusTripay("UNPAID")).toBeNull();
    expect(petaStatusTripay(undefined)).toBeNull();
  });

  it("menghitung nominal asli paket baik saat fee ditanggung merchant maupun customer", () => {
    expect(hitungNominalAsliTripay(49000, 0)).toBe(49000);
    expect(hitungNominalAsliTripay(49000, undefined)).toBe(49000);
    expect(hitungNominalAsliTripay(51500, 2500)).toBe(49000);
  });
});

describe("pilihGateway (multi-gateway backend)", () => {
  it("mengikuti PAYMENT_GATEWAY bila diset eksplisit", () => {
    expect(pilihGateway("tripay", true, true)).toBe("tripay");
    expect(pilihGateway("midtrans", true, true)).toBe("midtrans");
  });

  it("otomatis fallback ke tripay bila Midtrans belum dikonfigurasi dan Tripay siap", () => {
    expect(pilihGateway(undefined, false, true)).toBe("tripay");
    expect(pilihGateway(undefined, true, true)).toBe("midtrans");
  });
});

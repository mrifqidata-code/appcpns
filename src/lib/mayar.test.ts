import { describe, expect, it } from "vitest";
import { petaStatusMayar, tokenMayarValid } from "./mayar";
import { pilihGateway } from "./pembayaran";

describe("Mayar helper", () => {
  it("memetakan event payment.received dan status invoice Mayar", () => {
    expect(petaStatusMayar("payment.received", true)).toBe("berhasil");
    expect(petaStatusMayar("payment.received", "paid")).toBe("berhasil");
    expect(petaStatusMayar(undefined, "paid")).toBe("berhasil");
    expect(petaStatusMayar(undefined, "expired")).toBe("kedaluwarsa");
    expect(petaStatusMayar(undefined, "failed")).toBe("gagal");
    expect(petaStatusMayar("payment.reminder", false)).toBeNull();
    expect(petaStatusMayar(undefined, "unpaid")).toBeNull();
  });

  it("memvalidasi webhook token Mayar secara aman", () => {
    expect(tokenMayarValid(undefined, undefined)).toBe(true);
    expect(tokenMayarValid("rahasia-123", "rahasia-123")).toBe(true);
    expect(tokenMayarValid("salah", "rahasia-123")).toBe(false);
    expect(tokenMayarValid(null, "rahasia-123")).toBe(false);
  });

  it("mendukung pemilihan gateway mayar di orchestrator", () => {
    expect(pilihGateway("mayar", true, true, true)).toBe("mayar");
    expect(pilihGateway(undefined, false, false, true)).toBe("mayar");
  });
});

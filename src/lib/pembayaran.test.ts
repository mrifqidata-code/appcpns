import { describe, expect, it } from "vitest";
import { pilihGateway } from "./pembayaran";

describe("pilihGateway", () => {
  it("memilih manual saat PAYMENT_GATEWAY=manual", () => {
    expect(pilihGateway("manual", true, true, true, false)).toBe("manual");
  });

  it("otomatis fallback ke manual jika gateway otomatis belum siap dan manual siap", () => {
    expect(pilihGateway(undefined, false, false, false, true)).toBe("manual");
  });

  it("tetap memprioritaskan mayar jika mayar siap", () => {
    expect(pilihGateway(undefined, false, false, true, true)).toBe("mayar");
  });
});

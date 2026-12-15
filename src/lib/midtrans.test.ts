import { createHash } from "node:crypto";
import { afterEach, describe, expect, it, vi } from "vitest";
import { petaStatus, statusResmi, tandaTanganValid, type Notifikasi } from "./midtrans";

const KUNCI = "SB-Mid-server-xxx";
const n = (o: Partial<Notifikasi> = {}): Notifikasi => {
  const dasar = { order_id: "KC-1", status_code: "200", gross_amount: "49000.00", transaction_status: "settlement", signature_key: "" };
  const x = { ...dasar, ...o };
  if (!o.signature_key) x.signature_key = createHash("sha512").update(x.order_id + x.status_code + x.gross_amount + KUNCI).digest("hex");
  return x;
};

describe("tanda tangan notifikasi Midtrans", () => {
  it("valid bila dihitung dengan server key yang sama", () => expect(tandaTanganValid(n(), KUNCI)).toBe(true));
  it("menolak server key lain, nominal diubah, dan tanda tangan kosong atau bukan hex", () => {
    expect(tandaTanganValid(n(), "kunci-lain")).toBe(false);
    expect(tandaTanganValid({ ...n(), gross_amount: "1.00" }, KUNCI)).toBe(false);
    expect(tandaTanganValid({ ...n(), signature_key: "" }, KUNCI)).toBe(false);
    expect(tandaTanganValid({ ...n(), signature_key: "zzzz" }, KUNCI)).toBe(false);
    expect(tandaTanganValid({ ...n(), signature_key: 123 as unknown as string }, KUNCI)).toBe(false);
    expect(tandaTanganValid({ ...n(), order_id: null as unknown as string }, KUNCI)).toBe(false);
  });
});

describe("pemetaan status", () => {
  it("settlement dan capture yang lolos fraud check berhasil", () => {
    expect(petaStatus({ transaction_status: "settlement" })).toBe("berhasil");
    expect(petaStatus({ transaction_status: "capture", fraud_status: "accept" })).toBe("berhasil");
  });
  it("capture yang ditantang fraud check belum dianggap berhasil", () => expect(petaStatus({ transaction_status: "capture", fraud_status: "challenge" })).toBeNull());
  it("pending diabaikan, expire dan batal dipetakan", () => {
    expect(petaStatus({ transaction_status: "pending" })).toBeNull();
    expect(petaStatus({ transaction_status: "expire" })).toBe("kedaluwarsa");
    for (const s of ["deny", "cancel", "failure"]) expect(petaStatus({ transaction_status: s })).toBe("gagal");
  });
});

describe("statusResmi", () => {
  afterEach(() => vi.unstubAllGlobals());
  it("memakai jawaban Midtrans bila order_id cocok, menolak bila beda atau gagal", async () => {
    const jawab = (ok: boolean, body: object) => vi.stubGlobal("fetch", vi.fn(async () => ({ ok, status: 401, text: async () => "", json: async () => body })));
    jawab(true, { order_id: "KC-1", transaction_status: "settlement", gross_amount: "49000.00" });
    expect((await statusResmi("KC-1", KUNCI))?.transaction_status).toBe("settlement");
    jawab(true, { order_id: "KC-lain", transaction_status: "settlement" });
    expect(await statusResmi("KC-1", KUNCI)).toBeNull();
    jawab(false, {}); vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await statusResmi("KC-1", KUNCI)).toBeNull();
  });
});

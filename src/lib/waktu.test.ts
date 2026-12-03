import { describe, expect, it } from "vitest";
import { detikKeReset, formatSisa } from "./waktu";

describe("detikKeReset", () => {
  it("23.59.00 WIB: 60 detik lagi", () => expect(detikKeReset(Date.parse("2026-12-01T16:59:00Z"))).toBe(60));
  it("tepat 00.00 WIB: 24 jam penuh", () => expect(detikKeReset(Date.parse("2026-12-01T17:00:00Z"))).toBe(86400));
  it("08.00 WIB: 16 jam", () => expect(detikKeReset(Date.parse("2026-12-01T01:00:00Z"))).toBe(16 * 3600));
});
describe("formatSisa", () => {
  it("jam dan menit", () => expect(formatSisa(3 * 3600 + 5 * 60)).toBe("3 jam 5 menit"));
  it("kurang dari sejam", () => expect(formatSisa(20 * 60)).toBe("20 menit"));
});

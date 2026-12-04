import { describe, expect, it } from "vitest";
import { tabRadio } from "./panahRadio";

describe("tabRadio", () => {
  it("pilihan terpilih masuk urutan Tab", () => expect(tabRadio(true, true, 2)).toBe(0));
  it("yang lain keluar dari urutan Tab saat sudah ada pilihan", () => expect(tabRadio(false, true, 0)).toBe(-1));
  it("tanpa pilihan, hanya yang pertama masuk urutan Tab", () => {
    expect(tabRadio(false, false, 0)).toBe(0);
    expect(tabRadio(false, false, 1)).toBe(-1);
  });
});

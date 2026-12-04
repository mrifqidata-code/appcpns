import { describe, expect, it } from "vitest";
import { hitungHariKe, normalisasiHp, validasiJenisFormasi, validasiProfil } from "./profil";

describe("normalisasiHp", () => {
  it.each([["0812-3456-7890", "+6281234567890"], ["+62 812 3456 7890", "+6281234567890"], ["6281234567890", "+6281234567890"]])("%s", (i, o) => expect(normalisasiHp(i)).toBe(o));
  it.each(["021555123", "12345", "+6591234567", ""])("menolak %s", (i) => expect(normalisasiHp(i)).toBeNull());
});

describe("hitungHariKe", () => {
  const t = Date.parse("2027-01-31T20:00:00Z"); // 1 Feb 2027 03.00 WIB
  it("memakai tanggal WIB, bukan UTC", () => {
    expect(hitungHariKe("2027-02-01", t)).toBe(0);
    expect(hitungHariKe("2027-02-02", t)).toBe(1);
    expect(hitungHariKe("2027-01-31", t)).toBe(-1);
  });
  it("61 hari", () => expect(hitungHariKe("2027-04-03", Date.parse("2027-02-01T05:00:00Z"))).toBe(61));
});

describe("validasiProfil", () => {
  const ok = { formasi_incaran: "Analis Kebijakan", jenis_formasi: "umum", jenjang: "D4/S1", tanggal_ujian_target: "2027-02-02" };
  it("valid", () => expect(validasiProfil(ok, ["umum"])).toBeNull());
  it("menolak jenis formasi di luar tabel", () => expect(validasiProfil({ ...ok, jenis_formasi: "x" }, ["umum"])).toMatch(/formasi/i));
  it("menolak tanggal rusak", () => expect(validasiProfil({ ...ok, tanggal_ujian_target: "2027-13-45" }, ["umum"])).toMatch(/tanggal/i));
});

describe("validasiJenisFormasi", () => {
  it("menerima kode dan nama wajar", () => expect(validasiJenisFormasi("disabilitas", "Formasi disabilitas")).toBeNull());
  it("menolak kode berspasi, huruf besar, atau diawali angka", () => {
    for (const k of ["Umum", "putra daerah", "1abc", "a"]) expect(validasiJenisFormasi(k, "Nama sah")).toMatch(/kode/i);
  });
  it("menolak nama terlalu pendek", () => expect(validasiJenisFormasi("papua", "ab")).toMatch(/nama/i));
});

import { describe, expect, it } from "vitest";
import { barisSoal, parseCsv } from "./csv";

describe("parseCsv", () => {
  it("kutipan, koma dan baris baru di dalam sel, kutip ganda, CRLF, BOM", () => {
    expect(parseCsv('﻿a,b\r\n"x, y","baris1\nbaris2"\r\n"dia bilang ""halo""",z\r\n')).toEqual([["a", "b"], ["x, y", "baris1\nbaris2"], ['dia bilang "halo"', "z"]]);
  });
  it("menebak titik koma dan melewati baris kosong", () => {
    expect(parseCsv("a;b\n\n1;2")).toEqual([["a", "b"], ["1", "2"]]);
  });
});

describe("barisSoal", () => {
  const judul = "sub_topik,teks,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,kunci,skor_a,skor_b,skor_c,skor_d,skor_e,kesulitan,pembahasan";
  it("memetakan kunci TWK dan skor TKP", () => {
    const { baris, galat } = barisSoal(parseCsv(`${judul}\npilar-negara,Soal,a,b,c,d,e,c,,,,,,2,Bahas\npelayanan-publik,Skenario,a,b,c,d,e,,5,4,3,2,1,,`));
    expect(galat).toBeNull();
    expect(baris[0].opsi.map((o) => o.benar)).toEqual([false, false, true, false, false]);
    expect(baris[0].kesulitan).toBe("2");
    expect(baris[1].opsi.map((o) => o.skor)).toEqual(["5", "4", "3", "2", "1"]);
  });
  it("melaporkan kolom wajib yang hilang dan file tanpa isi", () => {
    expect(barisSoal(parseCsv("teks,opsi_a\nx,y")).galat).toMatch(/sub_topik/);
    expect(barisSoal(parseCsv(judul)).galat).toMatch(/kosong/);
  });
});

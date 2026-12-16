import { describe, expect, it } from "vitest";
import {
  hitungAmbang,
  hitungPersentil,
  hitungStreak,
  pilihRekomendasi,
  tanggalHariIniWib,
  type ProgresTopik,
} from "./engagement-hitung";

describe("hitungStreak", () => {
  it("mengembalikan 0 jika kosong", () => {
    expect(hitungStreak([], "2026-12-16")).toEqual({ streak: 0, aktifHariIni: false });
  });

  it("menghitung hari berturut-turut termasuk hari ini", () => {
    expect(hitungStreak(["2026-12-16", "2026-12-15", "2026-12-14", "2026-12-12"], "2026-12-16")).toEqual({
      streak: 3,
      aktifHariIni: true,
    });
  });

  it("mempertahankan streak jika kemarin aktif namun hari ini belum", () => {
    expect(hitungStreak(["2026-12-15", "2026-12-14"], "2026-12-16")).toEqual({
      streak: 2,
      aktifHariIni: false,
    });
  });

  it("mengembalikan 0 jika terakhir aktif 2 hari lalu", () => {
    expect(hitungStreak(["2026-12-14"], "2026-12-16")).toEqual({
      streak: 0,
      aktifHariIni: false,
    });
  });
});

describe("pilihRekomendasi", () => {
  const contoh: ProgresTopik[] = [
    { id: "1", slug: "pilar-negara", nama: "Pilar Negara", subtes_kode: "TWK", jumlah: 20, dijawab: 10, persen: 85 },
    { id: "2", slug: "deret-angka", nama: "Deret Angka", subtes_kode: "TIU", jumlah: 20, dijawab: 8, persen: 40 },
    { id: "3", slug: "silogisme", nama: "Silogisme", subtes_kode: "TIU", jumlah: 20, dijawab: 0, persen: null },
  ];

  it("memprioritaskan sub-topik yang sudah dijawab dengan akurasi < 80% terendah", () => {
    expect(pilihRekomendasi(contoh)?.slug).toBe("deret-angka");
  });

  it("memilih sub-topik yang belum dicoba bila semua yang dijawab >= 80%", () => {
    expect(pilihRekomendasi([contoh[0], contoh[2]])?.slug).toBe("silogisme");
  });

  it("mengembalikan null jika tidak ada soal tersedia", () => {
    expect(pilihRekomendasi([{ ...contoh[0], jumlah: 0 }])).toBeNull();
  });
});

describe("hitungAmbang & hitungPersentil & tanggalHariIniWib", () => {
  it("menghitung selisih ambang batas dengan benar", () => {
    expect(hitungAmbang(55, 65)).toEqual({ persen: 85, kurang: 10, lulus: false });
    expect(hitungAmbang(80, 65)).toEqual({ persen: 100, kurang: 0, lulus: true });
  });

  it("menghitung persentil dengan aman", () => {
    expect(hitungPersentil(350, [350])).toBeNull();
    expect(hitungPersentil(350, [250, 300, 350, 400])).toBe(75);
  });

  it("mengonversi UTC ke tanggal WIB (UTC+7)", () => {
    // 2026-12-15 18:00 UTC = 2026-12-16 01:00 WIB
    expect(tanggalHariIniWib(new Date("2026-12-15T18:00:00Z"))).toBe("2026-12-16");
  });
});

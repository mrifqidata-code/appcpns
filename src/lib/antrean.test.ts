import { describe, expect, it } from "vitest";
import { antrean, kirimAntrean, type ItemJawaban } from "./antrean";

const memori = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; };
const j = (soalId: string, ts: number, opsiId: string | null = "A"): ItemJawaban => ({ soalId, opsiId, ragu: false, waktu: 5, ts });

describe("antrean jawaban", () => {
  it("satu entri per soal, pilihan terbaru menang, urut menurut waktu", () => {
    const a = antrean(memori(), "k");
    a.taruh(j("s1", 1, "A")); a.taruh(j("s2", 2)); a.taruh(j("s1", 3, "C"));
    expect(a.daftar().map((x) => [x.soalId, x.opsiId])).toEqual([["s2", "A"], ["s1", "C"]]);
  });
  it("tidak menghapus pilihan yang lebih baru dari yang baru terkirim", () => {
    const a = antrean(memori(), "k");
    a.taruh(j("s1", 1));
    const lama = a.daftar()[0];
    a.taruh(j("s1", 2, "B")); // pengguna mengganti jawaban saat pengiriman berjalan
    a.hapus(lama);
    expect(a.daftar()).toHaveLength(1);
    expect(a.daftar()[0].opsiId).toBe("B");
  });
  it("kirim berhenti di kegagalan dan menyisakan sisanya; berhasil mengosongkan antrean", async () => {
    const a = antrean(memori(), "k");
    a.taruh(j("s1", 1)); a.taruh(j("s2", 2)); a.taruh(j("s3", 3));
    const terkirim: string[] = [];
    expect(await kirimAntrean(a, async (i) => { if (i.soalId === "s2") return false; terkirim.push(i.soalId); return true; })).toBe(false);
    expect(terkirim).toEqual(["s1"]);
    expect(a.daftar().map((x) => x.soalId)).toEqual(["s2", "s3"]);
    expect(await kirimAntrean(a, async () => true)).toBe(true);
    expect(a.daftar()).toHaveLength(0);
  });
  it("kirim yang melempar error dianggap gagal, data tetap aman", async () => {
    const a = antrean(memori(), "k");
    a.taruh(j("s1", 1));
    expect(await kirimAntrean(a, async () => { throw new Error("offline"); })).toBe(false);
    expect(a.daftar()).toHaveLength(1);
  });
  it("data rusak di penyimpanan tidak membuat crash", () => {
    const m = memori(); m.setItem("k", "{rusak");
    expect(antrean(m, "k").daftar()).toEqual([]);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, user } from "./helper";

let db: PGlite; let ed: string;
type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (sql: string, p: unknown[]): Promise<J> => (await db.query<{ r: J }>(`select ${sql} r`, p)).rows[0].r;
const opsi = (kunci = "C") => ["A", "B", "C", "D", "E"].map((l) => ({ label: l, teks: `opsi ${l}`, benar: l === kunci, skor: null }));
const baris = (teks: string, slug = "pilar-negara") => ({ sub_topik: slug, teks, kesulitan: "2", sumber: "uji", opsi: opsi(), pembahasan: "Pembahasan", rujukan: "" });

beforeAll(async () => {
  db = await dbBaru();
  ed = await user(db); await db.query(`insert into peran_pengguna values ($1,'editor_konten')`, [ed]);
});

describe("impor soal", () => {
  it("tanpa peran editor ditolak", async () => {
    await gagal(db.query(`select cms_impor_soal($1,'[]')`, [await user(db)]), /tidak_berwenang/);
  });
  it("baris valid masuk sebagai draf; sub-topik salah dan duplikat dilaporkan tanpa membatalkan yang lain", async () => {
    const h = await rpc(`cms_impor_soal($1,$2::jsonb)`, [ed, JSON.stringify([baris("Soal impor 1"), baris("Soal impor 2", "tidak-ada"), baris("Soal impor 1"), baris("Soal impor 3")])]);
    expect(h.map((x: J) => [x.baris, x.ok, x.galat])).toEqual([[1, true, undefined], [2, false, "sub_topik_tidak_ada"], [3, false, "duplikat"], [4, true, undefined]]);
    expect((await db.query<{ n: number }>(`select count(*)::int n from soal where status = 'draf'`)).rows[0].n).toBe(2);
  });
  it("baris yang tidak lolos validasi soal (tanpa teks) dilaporkan", async () => {
    const h = await rpc(`cms_impor_soal($1,$2::jsonb)`, [ed, JSON.stringify([{ ...baris("x"), teks: "" }])]);
    expect(h[0]).toMatchObject({ ok: false, galat: "teks_kosong" });
  });
  it("lebih dari 300 baris ditolak", async () => {
    await gagal(db.query(`select cms_impor_soal($1,$2::jsonb)`, [ed, JSON.stringify(Array.from({ length: 301 }, (_, i) => baris(`s${i}`)))]), /terlalu_banyak_baris/);
  });
});

describe("gambar soal", () => {
  it("bisa diisi dan dihapus saat draf, tampil di detail; ditolak bila soal sudah diajukan atau bukan editor", async () => {
    const id = (await db.query<{ id: string }>(`select id from soal where teks = 'Soal impor 1'`)).rows[0].id;
    await db.query(`select cms_set_gambar($1,$2,'https://x.id/a.png')`, [ed, id]);
    expect((await rpc(`cms_detail_soal($1,$2)`, [ed, id])).gambar_url).toBe("https://x.id/a.png");
    await db.query(`select cms_set_gambar($1,$2,'')`, [ed, id]);
    expect((await rpc(`cms_detail_soal($1,$2)`, [ed, id])).gambar_url).toBeNull();
    await gagal(db.query(`select cms_set_gambar($1,$2,'u')`, [await user(db), id]), /tidak_berwenang/);
    await db.query(`update soal set status = 'review_1' where id = $1`, [id]);
    await gagal(db.query(`select cms_set_gambar($1,$2,'u')`, [ed, id]), /soal_tidak_bisa_diedit/);
  });
});

describe("gambar_url pada impor", () => {
  it("diterima bila /soal/ atau https, ditolak selain itu", async () => {
    const h = await rpc(`cms_impor_soal($1,$2::jsonb)`, [ed, JSON.stringify([
      { ...baris("Soal gambar 1"), gambar_url: "/soal/figural/x.svg" },
      { ...baris("Soal gambar 2"), gambar_url: "javascript:alert(1)" },
      { ...baris("Soal gambar 3"), gambar_url: "" },
    ])]);
    expect(h.map((x: J) => [x.ok, x.galat])).toEqual([[true, undefined], [false, "gambar_url_tidak_valid"], [true, undefined]]);
    expect((await db.query<{ g: string }>(`select gambar_url g from soal where teks = 'Soal gambar 1'`)).rows[0].g).toBe("/soal/figural/x.svg");
  });
});

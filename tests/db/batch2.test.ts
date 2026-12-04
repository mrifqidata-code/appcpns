import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { barisSoal, parseCsv } from "../../src/lib/csv";
import { dbBaru, user } from "./helper";

let db: PGlite; let ed: string;
beforeAll(async () => {
  db = await dbBaru();
  ed = await user(db); await db.query(`insert into peran_pengguna values ($1,'editor_konten')`, [ed]);
});

describe("batch soal 2 (CSV)", () => {
  it("terbaca penuh: 110 soal, komposisi 30/35/45, semua masuk lewat impor dan lolos syarat pengajuan", async () => {
    const { baris, galat } = barisSoal(parseCsv(readFileSync("supabase/seed/soal-batch-2.csv", "utf8")));
    expect(galat).toBeNull();
    expect(baris).toHaveLength(110);
    const hasil = (await db.query<{ r: { ok: boolean; galat?: string }[] }>(`select cms_impor_soal($1,$2::jsonb) r`, [ed, JSON.stringify(baris)])).rows[0].r;
    expect(hasil.filter((h) => !h.ok)).toEqual([]);
    const k = await db.query<{ k: string; n: number }>(`select st.subtes_kode k, count(*)::int n from soal s join sub_topik st on st.id = s.sub_topik_id group by 1`);
    expect(Object.fromEntries(k.rows.map((x) => [x.k, x.n]))).toEqual({ TWK: 30, TIU: 35, TKP: 45 });
    for (const { id } of (await db.query<{ id: string }>(`select id from soal`)).rows) await db.query(`select cms_ajukan_soal($1,$2)`, [ed, id]);
    expect((await db.query<{ n: number }>(`select count(*)::int n from soal where status = 'review_1'`)).rows[0].n).toBe(110);
  });
  it("impor ulang file yang sama dilewati semua sebagai duplikat", async () => {
    const { baris } = barisSoal(parseCsv(readFileSync("supabase/seed/soal-batch-2.csv", "utf8")));
    const hasil = (await db.query<{ r: { ok: boolean; galat?: string }[] }>(`select cms_impor_soal($1,$2::jsonb) r`, [ed, JSON.stringify(baris)])).rows[0].r;
    expect(hasil.every((h) => !h.ok && h.galat === "duplikat")).toBe(true);
  });
});

describe("batch soal 2 (SQL penulis-ai)", () => {
  it("SQL seed memasukkan 110 draf atas nama penulis-ai dan aman dijalankan ulang", async () => {
    const db2 = await dbBaru();
    const sql = readFileSync("supabase/seed/soal-batch-2.sql", "utf8");
    await db2.exec(sql);
    await db2.exec(sql);
    const r = await db2.query<{ n: number; p: number }>(`select count(*)::int n, count(distinct penulis_id)::int p from soal where status = 'draf'`);
    expect(r.rows[0]).toEqual({ n: 110, p: 1 });
  });
  it("SQL gagal dengan pesan jelas bila ada baris yang tidak bisa masuk (bukan diam-diam kosong)", async () => {
    const db3 = await dbBaru();
    await db3.exec(`update sub_topik set slug = slug || '-x' where slug = 'pilar-negara'`);
    await expect(db3.exec(readFileSync("supabase/seed/soal-batch-2.sql", "utf8"))).rejects.toThrow(/impor gagal, baris .*sub_topik_tidak_ada/);
  });
});

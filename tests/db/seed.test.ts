import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, user } from "./helper";

let db: PGlite; let sa: string;
beforeAll(async () => {
  db = await dbBaru();
  sa = await user(db);
  await db.query(`insert into peran_pengguna values ($1,'super_admin')`, [sa]);
  await db.exec(readFileSync("supabase/seed/soal-skd.sql", "utf8"));
});

describe("seed soal SKD", () => {
  it("110 soal draf: TWK 30, TIU 35, TKP 45", async () => {
    const r = await db.query<{ k: string; n: number }>(`select st.subtes_kode k, count(*)::int n from soal s join sub_topik st on st.id = s.sub_topik_id where s.status = 'draf' group by 1 order by 1`);
    expect(Object.fromEntries(r.rows.map((x) => [x.k, x.n]))).toEqual({ TWK: 30, TIU: 35, TKP: 45 });
  });
  it("semua soal lolos syarat pengajuan (5 opsi, satu kunci atau skor 1-5, ada pembahasan)", async () => {
    const ids = (await db.query<{ id: string }>(`select id from soal`)).rows;
    for (const { id } of ids) await db.query(`select cms_ajukan_soal($1,$2)`, [sa, id]);
    expect((await db.query<{ n: number }>(`select count(*)::int n from soal where status = 'review_1'`)).rows[0].n).toBe(110);
  });
  it("tidak ada teks soal ganda", async () => {
    expect((await db.query<{ n: number }>(`select count(*)::int n from (select teks from soal group by 1 having count(*) > 1) x`)).rows[0].n).toBe(0);
  });
});

describe("aksi massal", () => {
  it("dua reviewer berbeda menerbitkan semua soal seed; penulis sistem bukan reviewer", async () => {
    const [r1, r2] = [await user(db), await user(db)];
    for (const r of [r1, r2]) await db.query(`insert into peran_pengguna values ($1,'reviewer')`, [r]);
    const ids = (await db.query<{ id: string }>(`select id from soal`)).rows.map((x) => x.id);
    expect((await db.query<{ n: number }>(`select cms_setujui_massal($1,$2) n`, [r1, ids])).rows[0].n).toBe(110);
    expect((await db.query<{ n: number }>(`select cms_setujui_massal($1,$2) n`, [r1, ids])).rows[0].n).toBe(0); // r1 tidak boleh tahap 2
    expect((await db.query<{ n: number }>(`select cms_setujui_massal($1,$2) n`, [r2, ids])).rows[0].n).toBe(110);
    expect((await db.query<{ n: number }>(`select count(*)::int n from soal where status = 'terbit'`)).rows[0].n).toBe(110);
  });
  it("ajukan semua hanya memproses draf dan mengabaikan yang tidak lengkap", async () => {
    const ed = await user(db); await db.query(`insert into peran_pengguna values ($1,'editor_konten')`, [ed]);
    const st = (await db.query<{ id: string }>(`select id from sub_topik where slug = 'pilar-negara'`)).rows[0].id;
    await db.query(`select cms_simpan_soal($1,null,$2,'Tanpa opsi',2,null,'[]'::jsonb,'x',null)`, [ed, st]);
    expect((await db.query<{ n: number }>(`select cms_ajukan_semua($1) n`, [ed])).rows[0].n).toBe(0);
  });
});

describe("paket tryout dari seed", () => {
  it("SQL paket membuat 110 item berurut TWK, TIU, TKP", async () => {
    await db.exec(readFileSync("supabase/seed/paket-tryout.sql", "utf8"));
    const r = await db.query<{ k: string; n: number }>(`select st.subtes_kode k, count(*)::int n from item_paket i join soal s on s.id = i.soal_id join sub_topik st on st.id = s.sub_topik_id group by 1 order by 1`);
    expect(Object.fromEntries(r.rows.map((x) => [x.k, x.n]))).toEqual({ TWK: 30, TIU: 35, TKP: 45 });
    const urut = (await db.query<{ k: string }>(`select st.subtes_kode k from item_paket i join soal s on s.id = i.soal_id join sub_topik st on st.id = s.sub_topik_id order by i.urutan`)).rows.map((x) => x.k);
    expect(urut.indexOf("TIU")).toBe(30); expect(urut.indexOf("TKP")).toBe(65);
  });
});

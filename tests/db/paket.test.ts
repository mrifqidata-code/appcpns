import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, user } from "./helper";

let db: PGlite; let ed: string;
const q = async <T>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;
const peran = async (p: string) => { const u = await user(db); await db.query(`insert into peran_pengguna values ($1,$2)`, [u, p]); return u; };

beforeAll(async () => {
  db = await dbBaru();
  ed = await peran("editor_konten");
  const sa = await peran("super_admin");
  await db.query(`insert into peran_pengguna values ($1,'super_admin') on conflict do nothing`, [sa]);
  await db.exec(readFileSync("supabase/seed/soal-skd.sql", "utf8"));
  const [r1, r2] = [await peran("reviewer"), await peran("reviewer")];
  await db.query(`select cms_ajukan_semua($1)`, [sa]);
  const ids = (await q<{ id: string }>(`select id from soal`)).map((x) => x.id);
  for (const r of [r1, r2]) await db.query(`select cms_setujui_massal($1,$2)`, [r, ids]);
});

describe("CMS paket tryout", () => {
  it("tanpa peran editor ditolak", async () => {
    const biasa = await user(db);
    await gagal(db.query(`select cms_daftar_paket($1)`, [biasa]), /tidak_berwenang/);
    await gagal(db.query(`select cms_buat_paket($1,'X','gratis')`, [biasa]), /tidak_berwenang/);
  });

  it("paket baru berisi jumlah soal per subtes dari konfigurasi aktif, berstatus draf", async () => {
    const id = (await q<{ id: string }>(`select cms_buat_paket($1,'  Tryout 1 ','gratis') id`, [ed]))[0].id;
    const d = (await q<{ d: any }>(`select cms_detail_paket($1,$2) d`, [ed, id]))[0].d; // eslint-disable-line @typescript-eslint/no-explicit-any
    expect(d.nama).toBe("Tryout 1");
    expect(d.status).toBe("draf");
    expect(d.sesuai).toBe(true);
    const target = (await q<{ k: string; n: number }>(`select subtes_kode k, jumlah_soal n from konfigurasi_subtes where konfigurasi_id = konfigurasi_aktif()`)).map((x) => [x.k, x.n]);
    expect(d.komposisi.map((x: { subtes: string; ada: number }) => [x.subtes, x.ada])).toEqual(d.komposisi.map((x: { subtes: string; target: number }) => [x.subtes, x.target]));
    expect(d.komposisi.map((x: { subtes: string; target: number }) => [x.subtes, x.target]).sort()).toEqual(target.sort());
  });

  it("paket kedua tetap terisi penuh walau semua soal terbit sudah dipakai paket pertama", async () => {
    const id = (await q<{ id: string }>(`select cms_buat_paket($1,'Tryout 2','premium') id`, [ed]))[0].id;
    expect((await q<{ n: number }>(`select count(*)::int n from item_paket where paket_id = $1`, [id]))[0].n).toBe(110);
  });

  it("gagal bila soal terbit kurang dari konfigurasi", async () => {
    await db.query(`update soal set status = 'disembunyikan' where id in (select so.id from soal so join sub_topik st on st.id = so.sub_topik_id where st.subtes_kode = 'TKP' limit 1)`);
    await gagal(db.query(`select cms_buat_paket($1,'Tryout 3','gratis')`, [ed]), /soal_terbit_kurang_TKP/);
    expect((await q<{ n: number }>(`select count(*)::int n from paket_tryout where nama = 'Tryout 3'`))[0].n).toBe(0);
  });

  it("terbit hanya bila komposisi sesuai; jadwal dan nama divalidasi", async () => {
    const id = (await q<{ id: string }>(`select id from paket_tryout where nama = 'Tryout 1'`))[0].id;
    await gagal(db.query(`select cms_simpan_paket($1,$2,'A','gratis',null,null,'sembarang')`, [ed, id]), /status_tidak_valid/);
    await gagal(db.query(`select cms_simpan_paket($1,$2,' ','gratis',null,null,'draf')`, [ed, id]), /nama_kosong/);
    await gagal(db.query(`select cms_simpan_paket($1,$2,'A','gratis','2027-02-01','2027-01-01','draf')`, [ed, id]), /jadwal_tidak_valid/);
    await db.query(`delete from item_paket where paket_id = $1 and urutan = 1`, [id]);
    await gagal(db.query(`select cms_simpan_paket($1,$2,'Tryout 1','gratis',null,null,'terbit')`, [ed, id]), /paket_tidak_sesuai_konfigurasi/);
    await db.query(`select cms_simpan_paket($1,$2,'Tryout 1','gratis',null,null,'draf')`, [ed, id]); // draf tetap boleh disimpan
    const lain = (await q<{ id: string }>(`select id from paket_tryout where nama = 'Tryout 2'`))[0].id;
    await db.query(`select cms_simpan_paket($1,$2,'Tryout 2','premium',null,null,'terbit')`, [ed, lain]);
    expect((await q<{ status: string }>(`select status from paket_tryout where id = $1`, [lain]))[0].status).toBe("terbit");
  });
});

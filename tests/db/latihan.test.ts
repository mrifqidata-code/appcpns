import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, langgan, soalTerbit, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

type Opsi = { id: string; label: string };
type Soal = { soal_id: string; teks: string; opsi: Opsi[] };
const ambil = async (u: string, slug: string, n = 10) => (await db.query<Soal>(`select * from ambil_soal_latihan($1,$2,$3)`, [u, slug, n])).rows;
const jawab = async (u: string, s: string, o: string) => (await db.query<{ r: Record<string, unknown> }>(`select jawab_latihan($1,$2,$3,5) r`, [u, s, o])).rows[0].r;
const pembahasan = async (u: string, s: string) => (await db.query<{ r: Record<string, unknown> }>(`select buka_pembahasan($1,$2) r`, [u, s])).rows[0].r;
const kuota = async (u: string) => (await db.query<{ batas: number | null; terpakai: number; sisa: number | null }>(`select * from kuota_latihan($1)`, [u])).rows[0];

describe("payload soal", () => {
  it("tidak memuat kunci jawaban atau skor", async () => {
    await soalTerbit(db, "pilar-negara");
    await soalTerbit(db, "pelayanan-publik");
    const u = await user(db);
    for (const slug of ["pilar-negara", "pelayanan-publik"]) {
      const json = JSON.stringify(await ambil(u, slug));
      expect(json).not.toMatch(/benar|skor|kunci|rahasia/);
    }
  });
  it("hanya soal terbit yang dikirim", async () => {
    const u = await user(db);
    expect(await ambil(u, "integritas")).toHaveLength(0);
  });
});

describe("pemilihan soal tanpa pengulangan", () => {
  it("soal baru habis dulu sebelum ada yang diulang", async () => {
    const ids = [await soalTerbit(db, "nasionalisme"), await soalTerbit(db, "nasionalisme"), await soalTerbit(db, "nasionalisme")];
    const u = await user(db);
    const a = await ambil(u, "nasionalisme", 2);
    for (const s of a) await jawab(u, s.soal_id, s.opsi[0].id);
    const b = await ambil(u, "nasionalisme", 2);
    const dilihat = new Set(a.map((s) => s.soal_id));
    expect(b[0] && !dilihat.has(b[0].soal_id)).toBe(true); // yang belum pernah dijawab didahulukan
    expect(new Set([...a, ...b.slice(0, 1)].map((s) => s.soal_id)).size).toBe(3);
    expect(ids).toEqual(expect.arrayContaining([b[0].soal_id]));
    for (const s of b) await jawab(u, s.soal_id, s.opsi[0].id);
    expect((await ambil(u, "nasionalisme", 3)).length).toBe(3); // bank habis: mulai putaran baru
  });
});

describe("kuota harian tier Gratis", () => {
  it("20 soal per hari, ke-21 ditolak, kuota habis tidak menyajikan soal baru", async () => {
    for (let i = 0; i < 22; i++) await soalTerbit(db, "bela-negara");
    const u = await user(db);
    let terjawab = 0;
    while (terjawab < 20) {
      for (const s of await ambil(u, "bela-negara", 10)) {
        const r = await jawab(u, s.soal_id, s.opsi[0].id);
        expect(r.status).toBe("ok");
        terjawab++;
      }
    }
    expect(await kuota(u)).toMatchObject({ batas: 20, terpakai: 20, sisa: 0 });
    expect(await ambil(u, "bela-negara")).toHaveLength(0);
    const [s] = (await db.query<{ soal_id: string; opsi_id: string }>(
      `select soal_id, (select id from opsi_jawaban o where o.soal_id = d.soal_id limit 1) opsi_id from soal_disajikan d where user_id = $1 limit 1`, [u])).rows;
    expect((await jawab(u, s.soal_id, s.opsi_id)).status).toBe("kuota_habis");
  });

  it("permintaan terakhir dipotong sesuai sisa kuota", async () => {
    const u = await user(db);
    await db.query(`insert into jawaban_latihan (user_id, soal_id) select $1, (select id from soal limit 1) from generate_series(1,18)`, [u]);
    expect(await ambil(u, "bela-negara", 10)).toHaveLength(2);
  });

  it("reset pukul 00.00 WIB: 23.59 WIB masih hari lama, 00.00 WIB hari baru", async () => {
    const u = await user(db);
    const s = await soalTerbit(db, "bahasa-negara");
    const o = (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 limit 1`, [s])).rows[0].id;
    await db.query(`insert into jawaban_latihan (user_id, soal_id, opsi_id, dijawab_at) values ($1,$2,$3,'2026-12-01T16:59:00Z'), ($1,$2,$3,'2026-12-01T17:00:00Z')`, [u, s, o]);
    const t = (await db.query<{ t: string }>(`select tanggal::text t from jawaban_latihan where user_id = $1 order by dijawab_at`, [u])).rows.map((r) => r.t);
    expect(t).toEqual(["2026-12-01", "2026-12-02"]);
  });

  it("Premium dan Pro tanpa batas", async () => {
    const u = await user(db);
    await langgan(db, u, "premium");
    await db.query(`insert into jawaban_latihan (user_id, soal_id) select $1, (select id from soal limit 1) from generate_series(1,50)`, [u]);
    expect(await kuota(u)).toMatchObject({ batas: null, sisa: null, terpakai: 50 });
    expect((await ambil(u, "bela-negara", 10)).length).toBe(10);
  });

  it("kuota dibaca dari pengaturan, bukan angka tetap", async () => {
    await db.query(`update pengaturan set nilai = '5' where kunci = 'kuota_gratis_harian'`);
    expect((await kuota(await user(db))).batas).toBe(5);
    await db.query(`update pengaturan set nilai = '20' where kunci = 'kuota_gratis_harian'`);
  });
});

describe("anti-scraping", () => {
  it("tidak bisa menjawab soal yang belum disajikan", async () => {
    const s = await soalTerbit(db, "bela-negara");
    const o = (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 limit 1`, [s])).rows[0].id;
    await gagal(db.query(`select jawab_latihan($1,$2,$3)`, [await user(db), s, o]), /soal_belum_disajikan/);
  });
  it("opsi dari soal lain ditolak", async () => {
    const [s1, s2] = [await soalTerbit(db, "bela-negara"), await soalTerbit(db, "bela-negara")];
    const o2 = (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 limit 1`, [s2])).rows[0].id;
    await gagal(db.query(`select jawab_latihan($1,$2,$3)`, [await user(db), s1, o2]), /opsi_tidak_valid/);
  });
  it("batas soal per jam", async () => {
    await db.query(`update pengaturan set nilai = '3' where kunci = 'batas_latihan_per_jam'`);
    const u = await user(db);
    await langgan(db, u, "pro");
    try {
      await ambil(u, "bela-negara", 3);
      await gagal(db.query(`select * from ambil_soal_latihan($1,'bela-negara',1)`, [u]), /batas_per_jam/);
    } finally {
      await db.query(`update pengaturan set nilai = '300' where kunci = 'batas_latihan_per_jam'`);
    }
  });
});

describe("kunci dan skor", () => {
  it("TWK/TIU: benar dan kunci muncul setelah dijawab", async () => {
    const s = await soalTerbit(db, "pilar-negara");
    const u = await user(db);
    await langgan(db, u, "pro");
    const soal = (await ambil(u, "pilar-negara", 20)).find((x) => x.soal_id === s)!;
    const benar = soal.opsi[2], salah = soal.opsi[0];
    const r1 = await jawab(u, s, salah.id);
    expect(r1).toMatchObject({ status: "ok", benar: false, kunci: { opsi_id: benar.id } });
    expect((await jawab(u, s, benar.id)).benar).toBe(true);
  });
  it("TKP: skor opsi dipilih dan peta skor semua opsi", async () => {
    const s = await soalTerbit(db, "pelayanan-publik");
    const u = await user(db);
    await langgan(db, u, "pro");
    const soal = (await ambil(u, "pelayanan-publik", 20)).find((x) => x.soal_id === s)!;
    const r = await jawab(u, s, soal.opsi[3].id) as { skor: number; benar: null; kunci: { skor: Record<string, number> } };
    expect(r.skor).toBe(4);
    expect(r.benar).toBeNull();
    expect(Object.values(r.kunci.skor).sort()).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("pembahasan bertingkat", () => {
  it("belum dijawab: tidak boleh dibuka", async () => {
    const s = await soalTerbit(db, "integritas");
    expect((await pembahasan(await user(db), s)).status).toBe("belum_boleh");
  });
  it("Gratis: 3 penuh per hari, ke-4 cuplikan 2 baris, buka ulang soal yang sama tetap penuh", async () => {
    const u = await user(db);
    const ids: string[] = [];
    for (let i = 0; i < 4; i++) ids.push(await soalTerbit(db, "integritas"));
    for (const id of ids) {
      await db.query(`insert into soal_disajikan (user_id, soal_id) values ($1,$2)`, [u, id]);
      const o = (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 limit 1`, [id])).rows[0].id;
      await jawab(u, id, o);
    }
    for (const id of ids.slice(0, 3)) expect((await pembahasan(u, id)).status).toBe("ok");
    const k = await pembahasan(u, ids[3]);
    expect(k.status).toBe("terkunci");
    expect(k.cuplikan).toBe("Baris satu\nBaris dua");
    expect(JSON.stringify(k)).not.toContain("rahasia");
    expect((await pembahasan(u, ids[0])).status).toBe("ok");
  });
  it("Premium: semua penuh", async () => {
    const u = await user(db);
    await langgan(db, u, "premium");
    for (let i = 0; i < 5; i++) {
      const id = await soalTerbit(db, "integritas");
      await db.query(`insert into soal_disajikan (user_id, soal_id) values ($1,$2)`, [u, id]);
      const o = (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 limit 1`, [id])).rows[0].id;
      await jawab(u, id, o);
      expect((await pembahasan(u, id)).status).toBe("ok");
    }
  });
});

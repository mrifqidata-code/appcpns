import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, konfigKecil, langgan, opsiLabel, paketTryout, soalTerbit, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (sql: string, p: unknown[]) => (await db.query<{ r: J }>(`select ${sql} r`, p)).rows[0].r;

// Tryout kecil (1 TWK, 1 TIU, 1 TKP) dikerjakan dan diselesaikan; TWK benar, TIU salah, TKP opsi E (skor 5).
async function tryoutSelesai(u: string) {
  const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
  const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "gratis" });
  const a = await rpc(`mulai_tryout($1,$2,false)`, [u, p.paket]);
  const jawab = async (s: string, l: string) => rpc(`simpan_jawaban($1,$2,$3,$4,false,5,1)`, [u, a.attempt_id, s, await opsiLabel(db, s, l)]);
  await jawab(p.soal.TWK[0], "C"); await jawab(p.soal.TIU[0], "A"); await jawab(p.soal.TKP[0], "E");
  await rpc(`selesaikan_tryout($1,$2)`, [u, a.attempt_id]);
  return { attempt: a.attempt_id as string, p };
}

describe("ulasan hasil tryout", () => {
  it("memuat kunci dan jawaban pengguna, tanpa teks pembahasan", async () => {
    const u = await user(db);
    const { attempt } = await tryoutSelesai(u);
    const r = await rpc(`pembahasan_attempt($1,$2)`, [u, attempt]);
    expect(r.status).toBe("ok");
    expect(r.soal).toHaveLength(3);
    expect(r.soal[0].kunci.opsi_id).toBe(r.soal[0].jawaban); // TWK benar
    expect(r.soal[1].kunci.opsi_id).not.toBe(r.soal[1].jawaban); // TIU salah
    expect(JSON.stringify(r)).not.toContain("rahasia");
  });
  it("tidak tersedia selama tryout berjalan dan tidak bisa dibaca pengguna lain", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "gratis" });
    const [u, lain] = [await user(db), await user(db)];
    const a = await rpc(`mulai_tryout($1,$2,false)`, [u, p.paket]);
    expect((await rpc(`pembahasan_attempt($1,$2)`, [u, a.attempt_id])).status).toBe("berjalan");
    await gagal(db.query(`select pembahasan_attempt($1,$2)`, [lain, a.attempt_id]), /attempt_tidak_ditemukan/);
  });
  it("Gratis: jatah pembahasan 3 per hari, Premium tanpa batas", async () => {
    const u = await user(db);
    const { attempt } = await tryoutSelesai(u);
    const r = await rpc(`pembahasan_attempt($1,$2)`, [u, attempt]);
    expect(r).toMatchObject({ gratis: true, sisa_jatah: 3 });
    const [a, b, c] = r.soal.map((s: J) => s.soal_id);
    expect((await rpc(`buka_pembahasan($1,$2)`, [u, a])).status).toBe("ok");
    expect((await rpc(`pembahasan_attempt($1,$2)`, [u, attempt])).sisa_jatah).toBe(2);
    await rpc(`buka_pembahasan($1,$2)`, [u, b]); await rpc(`buka_pembahasan($1,$2)`, [u, c]);
    const kosong = await rpc(`pembahasan_attempt($1,$2)`, [u, attempt]);
    expect(kosong.sisa_jatah).toBe(0);
    // soal baru di luar jatah tetap terkunci, tetapi soal yang sudah dibuka hari ini tetap terbuka
    const baru = await soalTerbit(db, "pilar-negara");
    await db.query(`insert into jawaban_latihan (user_id, soal_id) values ($1,$2)`, [u, baru]);
    const k = await rpc(`buka_pembahasan($1,$2)`, [u, baru]);
    expect(k.status).toBe("terkunci");
    expect(k.cuplikan).not.toContain("rahasia");
    expect((await rpc(`buka_pembahasan($1,$2)`, [u, a])).status).toBe("ok");
    const pro = await user(db); await langgan(db, pro, "premium");
    await db.query(`insert into jawaban_latihan (user_id, soal_id) values ($1,$2)`, [pro, baru]);
    expect((await rpc(`buka_pembahasan($1,$2)`, [pro, baru])).status).toBe("ok");
  });
});

describe("analitik Pro", () => {
  it("terkunci untuk Gratis dan Premium, tanpa data", async () => {
    const g = await user(db); const pm = await user(db); await langgan(db, pm, "premium");
    await tryoutSelesai(g);
    for (const u of [g, pm]) expect(await rpc(`analitik_pro($1)`, [u])).toEqual({ status: "terkunci" });
  });
  it("Pro: tren skor dan akurasi per sub-topik dari tryout dan latihan", async () => {
    const u = await user(db); await langgan(db, u, "pro");
    await tryoutSelesai(u);
    const s = await soalTerbit(db, "pilar-negara");
    await db.query(`insert into jawaban_latihan (user_id, soal_id, opsi_id) values ($1,$2,$3)`, [u, s, await opsiLabel(db, s, "A")]); // salah
    const r = await rpc(`analitik_pro($1)`, [u]);
    expect(r.status).toBe("ok");
    expect(r.tren).toHaveLength(1);
    expect(r.tren[0]).toMatchObject({ twk: 5, tiu: 0, tkp: 5 });
    const per = Object.fromEntries(r.sub_topik.map((x: J) => [x.nama, x]));
    const twk = r.sub_topik.find((x: J) => x.subtes === "TWK");
    expect(twk).toMatchObject({ jumlah: 2, persen: 50 }); // 1 benar tryout + 1 salah latihan
    expect(r.sub_topik.find((x: J) => x.subtes === "TKP").persen).toBe(100);
    expect(per).toBeTruthy();
  });
  it("data pengguna lain tidak ikut terhitung", async () => {
    const u = await user(db); await langgan(db, u, "pro");
    expect((await rpc(`analitik_pro($1)`, [u]))).toMatchObject({ tren: [], sub_topik: [] });
  });
});

describe("daftar langganan", () => {
  it("tier aktif dan paket dijual; langganan kedaluwarsa kembali ke Gratis", async () => {
    const u = await user(db);
    expect((await rpc(`daftar_langganan($1)`, [u])).tier).toBe("gratis");
    await langgan(db, u, "premium");
    const r = await rpc(`daftar_langganan($1)`, [u]);
    expect(r.tier).toBe("premium");
    expect(r.paket.length).toBe(4);
    await db.query(`update subscription set berakhir = now() - interval '1 hour', mulai = now() - interval '2 days' where user_id = $1`, [u]);
    expect((await rpc(`daftar_langganan($1)`, [u])).tier).toBe("gratis");
  });
});

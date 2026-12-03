import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

describe("akun baru", () => {
  it("membuat profil otomatis dengan nama dan metode login", async () => {
    const r = await db.query<{ id: string }>(
      `insert into auth.users (email, raw_user_meta_data, raw_app_meta_data) values ('d@x.id', '{"full_name":"Dinda"}', '{"provider":"google"}') returning id`);
    const p = await db.query(`select nama, metode_login, jenis_formasi from profil where user_id = $1`, [r.rows[0].id]);
    expect(p.rows[0]).toEqual({ nama: "Dinda", metode_login: "google", jenis_formasi: "umum" });
  });
});

describe("batas sesi aktif", () => {
  it("login ke-3 mengeluarkan sesi tertua", async () => {
    const u = await user(db);
    for (const t of ["-3 hours", "-2 hours", "-1 hour"]) {
      await db.query(`insert into auth.sessions (user_id, created_at) values ($1, now() + $2::interval)`, [u, t]);
    }
    const [{ n }] = (await db.query<{ n: number }>(`select batasi_sesi($1) n`, [u])).rows;
    expect(n).toBe(1);
    const sisa = await db.query<{ ok: boolean }>(`select min(created_at) > now() - interval '150 minutes' ok from auth.sessions where user_id = $1`, [u]);
    expect(sisa.rows[0].ok).toBe(true);
    expect((await db.query(`select 1 from auth.sessions where user_id = $1`, [u])).rows).toHaveLength(2);
  });
});

describe("batas OTP per nomor", () => {
  it("5 permintaan per jam, ke-6 ditolak, nomor lain tidak terpengaruh", async () => {
    const hasil: boolean[] = [];
    for (let i = 0; i < 6; i++) hasil.push((await db.query<{ r: boolean }>(`select izinkan_otp('+628111') r`)).rows[0].r);
    expect(hasil).toEqual([true, true, true, true, true, false]);
    expect((await db.query<{ r: boolean }>(`select izinkan_otp('+628222') r`)).rows[0].r).toBe(true);
  });
  it("permintaan lebih dari 1 jam lalu tidak dihitung", async () => {
    await db.query(`insert into otp_permintaan (no_hp, waktu) select '+628333', now() - interval '2 hours' from generate_series(1,5)`);
    expect((await db.query<{ r: boolean }>(`select izinkan_otp('+628333') r`)).rows[0].r).toBe(true);
  });
});

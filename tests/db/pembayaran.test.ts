import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (sql: string, p: unknown[]) => (await db.query<{ r: J }>(`select ${sql} r`, p)).rows[0].r;
const paket = async (tier: string, durasi = "bulan") => (await db.query<{ id: string }>(`select id from paket_langganan where tier = $1 and durasi = $2`, [tier, durasi])).rows[0].id;
const tierDari = async (u: string) => (await db.query<{ t: string }>(`select tier_pengguna($1) t`, [u])).rows[0].t;
const bayar = (order: string, nominal: number, hasil = "berhasil") => rpc(`proses_pembayaran($1,$2,$3,'qris')`, [order, hasil, nominal]);

describe("buat transaksi", () => {
  it("nominal dari harga paket di database, dan tiap klik bayar mendapat order id baru (Midtrans menolak order id ganda)", async () => {
    const u = await user(db);
    const a = await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")]);
    expect(a.nominal).toBe(49000);
    expect(a.order_id).toMatch(/^KC-/);
    expect((await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")])).order_id).not.toBe(a.order_id);
    expect((await rpc(`buat_transaksi($1,$2)`, [u, await paket("pro")])).order_id).not.toBe(a.order_id);
    expect((await rpc(`buat_transaksi($1,$2)`, [await user(db), await paket("premium")])).order_id).not.toBe(a.order_id);
  });
  it("paket musim belum dibuka tidak bisa dibeli sampai admin mengisi tanggal; paket tidak aktif ditolak", async () => {
    const u = await user(db);
    await gagal(db.query(`select buat_transaksi($1,$2)`, [u, await paket("premium", "musim")]), /paket_musim_belum_dibuka/);
    await db.query(`update paket_langganan set berakhir_pada = now() + interval '90 days' where tier = 'premium' and durasi = 'musim'`);
    expect((await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium", "musim")])).nominal).toBe(129000);
    await db.query(`update paket_langganan set aktif = false where tier = 'pro' and durasi = 'bulan'`);
    await gagal(db.query(`select buat_transaksi($1,$2)`, [u, await paket("pro")]), /paket_tidak_tersedia/);
    await db.query(`update paket_langganan set aktif = true where tier = 'pro' and durasi = 'bulan'`);
  });
});

describe("webhook pembayaran", () => {
  it("berhasil mengaktifkan langganan dan menaikkan tier", async () => {
    const u = await user(db);
    const t = await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")]);
    expect(await tierDari(u)).toBe("gratis");
    expect((await bayar(t.order_id, 49000)).status).toBe("berhasil");
    expect(await tierDari(u)).toBe("premium");
    expect((await db.query(`select status, metode from transaksi where id = $1`, [t.transaksi_id])).rows[0]).toEqual({ status: "berhasil", metode: "qris" });
  });
  it("webhook ganda tidak menggandakan langganan", async () => {
    const u = await user(db);
    const t = await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")]);
    await bayar(t.order_id, 49000);
    expect((await bayar(t.order_id, 49000)).status).toBe("sudah_diproses");
    expect((await db.query<{ n: number }>(`select count(*)::int n from subscription where user_id = $1`, [u])).rows[0].n).toBe(1);
  });
  it("nominal yang tidak cocok dan order yang tidak dikenal ditolak tanpa mengaktifkan apa pun", async () => {
    const u = await user(db);
    const t = await rpc(`buat_transaksi($1,$2)`, [u, await paket("pro")]);
    await gagal(bayar(t.order_id, 1000) as Promise<unknown>, /nominal_tidak_cocok/);
    await gagal(bayar("KC-tidak-ada", 89000) as Promise<unknown>, /transaksi_tidak_ditemukan/);
    expect(await tierDari(u)).toBe("gratis");
  });
  it("gagal atau kedaluwarsa tidak mengaktifkan, dan tidak menurunkan transaksi yang sudah berhasil", async () => {
    const [a, b] = [await user(db), await user(db)];
    const ta = await rpc(`buat_transaksi($1,$2)`, [a, await paket("premium")]);
    await bayar(ta.order_id, 49000, "kedaluwarsa");
    expect(await tierDari(a)).toBe("gratis");
    expect((await db.query<{ status: string }>(`select status from transaksi where id = $1`, [ta.transaksi_id])).rows[0].status).toBe("kedaluwarsa");
    const tb = await rpc(`buat_transaksi($1,$2)`, [b, await paket("premium")]);
    await bayar(tb.order_id, 49000);
    await bayar(tb.order_id, 49000, "gagal"); // notifikasi terlambat dan tidak berurutan
    expect((await db.query<{ status: string }>(`select status from transaksi where id = $1`, [tb.transaksi_id])).rows[0].status).toBe("berhasil");
    expect(await tierDari(b)).toBe("premium");
  });
  it("perpanjangan paket bulan menyambung dari akhir langganan yang masih aktif", async () => {
    const u = await user(db);
    const t1 = await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")]);
    const r1 = await bayar(t1.order_id, 49000);
    await db.query(`update transaksi set status = 'berhasil' where id = $1`, [t1.transaksi_id]); // transaksi pertama selesai, buat yang baru
    const t2 = await rpc(`buat_transaksi($1,$2)`, [u, await paket("premium")]);
    const r2 = await bayar(t2.order_id, 49000);
    const selisihHari = (new Date(r2.berakhir).getTime() - new Date(r1.berakhir).getTime()) / 86400000;
    expect(Math.round(selisihHari)).toBe(30);
  });
  it("paket musim berakhir pada tanggal yang ditetapkan admin", async () => {
    const u = await user(db);
    await db.query(`update paket_langganan set berakhir_pada = '2099-03-01T00:00:00Z' where tier = 'pro' and durasi = 'musim'`);
    const t = await rpc(`buat_transaksi($1,$2)`, [u, await paket("pro", "musim")]);
    const r = await bayar(t.order_id, 229000);
    expect(new Date(r.berakhir).toISOString()).toBe("2099-03-01T00:00:00.000Z");
    expect(await tierDari(u)).toBe("pro");
  });
});

describe("riwayat transaksi", () => {
  it("hanya milik pengguna, terbaru dulu, menunggu lewat sehari tampil kedaluwarsa", async () => {
    const a = await user(db); const b = await user(db);
    const pk = (await db.query<{ id: string }>(`select id from paket_langganan where aktif limit 1`)).rows[0].id;
    await db.query(`insert into transaksi (user_id, paket_id, gateway, gateway_ref, nominal, status, created_at) values
      ($1,$3,'x','r1',100,'berhasil', now() - interval '3 days'), ($1,$3,'x','r2',100,'menunggu', now() - interval '2 days'), ($1,$3,'x','r3',100,'menunggu', now()), ($2,$3,'x','r4',100,'berhasil', now())`, [a, b, pk]);
    const r = (await db.query<{ r: { status: string }[] }>(`select riwayat_transaksi($1) r`, [a])).rows[0].r;
    expect(r.map((x) => x.status)).toEqual(["menunggu", "kedaluwarsa", "berhasil"]);
    expect((await db.query<{ r: unknown[] }>(`select riwayat_transaksi($1,2) r`, [a])).rows[0].r).toHaveLength(2);
  });
});

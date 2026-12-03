import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, konfigKecil, langgan, opsiLabel, paketTryout, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (sql: string, p: unknown[]) => (await db.query<{ r: J }>(`select ${sql} r`, p)).rows[0].r;
const mulai = (u: string, p: string, akses = false) => rpc(`mulai_tryout($1,$2,$3)`, [u, p, akses]);
const simpan = (u: string, a: string, s: string, o: string | null, ragu = false, ts = 0) => rpc(`simpan_jawaban($1,$2,$3,$4,$5,10,$6)`, [u, a, s, o, ragu, ts]);
const selesai = (u: string, a: string) => rpc(`selesaikan_tryout($1,$2)`, [u, a]);
const premium = async () => { const u = await user(db); await langgan(db, u, "premium"); return u; };
const kadaluarsakan = (a: string) => db.query(`update attempt set mulai = mulai - interval '3 hours', batas_waktu = batas_waktu - interval '3 hours' where id = $1`, [a]);

describe("gating tier saat mulai tryout", () => {
  it("Gratis: hanya paket min_tier gratis, dan hanya 1 kali", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const premiumPkt = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "premium" });
    const gratisPkt = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "gratis" });
    const u = await user(db);
    expect((await mulai(u, premiumPkt.paket)).status).toBe("terkunci");
    const r = await mulai(u, gratisPkt.paket);
    expect(r.status).toBe("ok");
    await selesai(u, r.attempt_id);
    expect((await mulai(u, gratisPkt.paket)).status).toBe("terkunci"); // jatah gratis habis
  });
  it("Premium: paket premium boleh berulang, paket pro terkunci, Pro boleh semua", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const pm = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "premium" });
    const pr = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "pro" });
    const u = await premium();
    const a1 = await mulai(u, pm.paket);
    await selesai(u, a1.attempt_id);
    const a2 = await mulai(u, pm.paket);
    expect(a2.status).toBe("ok");
    expect((await db.query(`select attempt_ke from attempt where id = $1`, [a2.attempt_id])).rows[0]).toEqual({ attempt_ke: 2 });
    await selesai(u, a2.attempt_id);
    expect((await mulai(u, pr.paket)).status).toBe("terkunci");
    await langgan(db, u, "pro");
    expect((await mulai(u, pr.paket)).status).toBe("ok");
  });
  it("tryout yang sedang berjalan dilanjutkan, bukan dibuat ganda", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    expect(await mulai(u, p.paket)).toMatchObject({ status: "lanjut", attempt_id: a.attempt_id });
  });
});

describe("durasi dan komposisi dari konfigurasi", () => {
  it("durasi memakai konfigurasi yang dipin, atau durasi aksesibilitas", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 }, durasi: 90, akses: 130 });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const [u1, u2] = [await premium(), await premium()];
    const a = await mulai(u1, p.paket);
    const b = await mulai(u2, p.paket, true);
    expect(a.durasi_detik).toBe(90 * 60);
    expect(b.durasi_detik).toBe(130 * 60);
    const [{ d }] = (await db.query<{ d: number }>(`select extract(epoch from batas_waktu - mulai)::int d from attempt where id = $1`, [a.attempt_id])).rows;
    expect(d).toBe(5400);
  });
  it("tanpa pin, memakai konfigurasi aktif (100 menit) dan menolak paket yang tidak sesuai komposisinya", async () => {
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1 }); // aktif = 30/35/45 soal
    await gagal(mulai(await premium(), p.paket), /paket_tidak_sesuai_konfigurasi/);
  });
  it("paket belum terbit atau di luar jadwal tidak bisa dimulai", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    await db.query(`update paket_tryout set jadwal_buka = now() + interval '1 day' where id = $1`, [p.paket]);
    expect((await mulai(u, p.paket)).status).toBe("belum_buka");
    await db.query(`update paket_tryout set jadwal_buka = null, jadwal_tutup = now() - interval '1 day' where id = $1`, [p.paket]);
    expect((await mulai(u, p.paket)).status).toBe("sudah_tutup");
    await db.query(`update paket_tryout set jadwal_tutup = null, status = 'draf' where id = $1`, [p.paket]);
    expect((await mulai(u, p.paket)).status).toBe("tidak_tersedia");
  });
});

describe("soal tanpa kunci selama tryout berjalan", () => {
  it("payload halaman soal tidak memuat kunci, skor opsi, atau pembahasan", async () => {
    const k = await konfigKecil(db, { twk: 2, tiu: 2, tkp: 2, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 2, tiu: 2, tkp: 2, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    const h = await rpc(`soal_attempt($1,$2,1,10)`, [u, a.attempt_id]);
    expect(h.soal).toHaveLength(6);
    expect(h.soal.map((s: J) => s.subtes)).toEqual(["TWK", "TWK", "TIU", "TIU", "TKP", "TKP"]);
    expect(JSON.stringify(h)).not.toMatch(/benar|skor"|kunci|rahasia|pembahasan/);
  });
  it("halaman dipotong per 10 soal", async () => {
    const k = await konfigKecil(db, { twk: 12, tiu: 0, tkp: 0, ambang: { TWK: 5, TIU: 0, TKP: 0 } });
    const p = await paketTryout(db, { twk: 12, tiu: 0, tkp: 0, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    expect((await rpc(`soal_attempt($1,$2,1)`, [u, a.attempt_id])).soal).toHaveLength(10);
    const h2 = await rpc(`soal_attempt($1,$2,2)`, [u, a.attempt_id]);
    expect(h2.soal.map((s: J) => s.nomor)).toEqual([11, 12]);
  });
  it("pembahasan baru terbuka setelah tryout selesai", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    expect((await rpc(`buka_pembahasan($1,$2)`, [u, p.soal.TWK[0]])).status).toBe("belum_boleh");
    await selesai(u, a.attempt_id);
    expect((await rpc(`buka_pembahasan($1,$2)`, [u, p.soal.TWK[0]])).status).toBe("ok");
  });
  it("pengguna lain tidak bisa membaca atau menjawab attempt orang lain", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const a = await mulai(await premium(), p.paket);
    const lain = await premium();
    await gagal(rpc(`soal_attempt($1,$2,1)`, [lain, a.attempt_id]), /attempt_tidak_ditemukan/);
    await gagal(simpan(lain, a.attempt_id, p.soal.TWK[0], null), /attempt_tidak_ditemukan/);
    await gagal(selesai(lain, a.attempt_id), /attempt_tidak_ditemukan/);
  });
});

describe("simpan jawaban dan timer server", () => {
  it("jawaban bisa diubah, retry lama (ts lebih kecil) tidak menimpa yang baru", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    const s = p.soal.TWK[0];
    const [A, C] = [await opsiLabel(db, s, "A"), await opsiLabel(db, s, "C")];
    await simpan(u, a.attempt_id, s, A, false, 100);
    await simpan(u, a.attempt_id, s, C, true, 200);
    await simpan(u, a.attempt_id, s, A, false, 150); // retry tertunda dari antrean
    expect((await db.query(`select opsi_id, ragu from jawaban_attempt where attempt_id = $1`, [a.attempt_id])).rows[0]).toEqual({ opsi_id: C, ragu: true });
  });
  it("jawaban untuk soal di luar paket ditolak", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const luar = await paketTryout(db, { twk: 1, tiu: 0, tkp: 0, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await gagal(simpan(u, a.attempt_id, luar.soal.TWK[0], null), /bukan bagian dari paket/);
  });
  it("sisa waktu dihitung server dan jawaban ditolak setelah batas waktu", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 }, durasi: 60 });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    const st = await rpc(`status_attempt($1,$2)`, [u, a.attempt_id]);
    expect(st.sisa_detik).toBeGreaterThan(3590);
    expect(st.sisa_detik).toBeLessThanOrEqual(3600);
    await kadaluarsakan(a.attempt_id);
    expect(await simpan(u, a.attempt_id, p.soal.TWK[0], null)).toEqual({ status: "waktu_habis" });
    expect((await db.query(`select status from attempt where id = $1`, [a.attempt_id])).rows[0]).toEqual({ status: "waktu_habis" });
    expect(await rpc(`soal_attempt($1,$2,1)`, [u, a.attempt_id])).toEqual({ status: "selesai" });
    expect((await db.query(`select 1 from jawaban_attempt where attempt_id = $1`, [a.attempt_id])).rows).toHaveLength(0);
  });
  it("soal_attempt setelah batas waktu menyelesaikan attempt dan mengembalikan waktu_habis", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await kadaluarsakan(a.attempt_id);
    expect(await rpc(`soal_attempt($1,$2,1)`, [u, a.attempt_id])).toEqual({ status: "waktu_habis" });
    expect((await db.query(`select status from attempt where id = $1`, [a.attempt_id])).rows[0]).toEqual({ status: "waktu_habis" });
    expect((await db.query(`select 1 from skor_attempt where attempt_id = $1`, [a.attempt_id])).rows).toHaveLength(1);
  });
  it("lanjut setelah koneksi putus: jawaban tersimpan dan sisa waktu tetap benar", async () => {
    const k = await konfigKecil(db, { twk: 2, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 2, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await simpan(u, a.attempt_id, p.soal.TWK[1], await opsiLabel(db, p.soal.TWK[1], "C"), true);
    await db.query(`update attempt set mulai = mulai - interval '20 minutes', batas_waktu = batas_waktu - interval '20 minutes' where id = $1`, [a.attempt_id]);
    const lanjut = await mulai(u, p.paket);
    expect(lanjut).toMatchObject({ status: "lanjut", attempt_id: a.attempt_id });
    const st = await rpc(`status_attempt($1,$2)`, [u, a.attempt_id]);
    expect(st.sisa_detik).toBeLessThanOrEqual(40 * 60);
    expect(st.sisa_detik).toBeGreaterThan(39 * 60);
    expect(st.dijawab).toEqual([2]);
    expect(st.ragu).toEqual([2]);
    expect(st.subtes).toEqual([{ kode: "TWK", dari: 1, sampai: 2 }, { kode: "TIU", dari: 3, sampai: 3 }, { kode: "TKP", dari: 4, sampai: 4 }]);
  });
  it("selesaikan_kadaluarsa menyelesaikan attempt yang ditinggalkan dan menghitung skornya", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await simpan(u, a.attempt_id, p.soal.TWK[0], await opsiLabel(db, p.soal.TWK[0], "C"));
    await kadaluarsakan(a.attempt_id);
    expect(await rpc(`selesaikan_kadaluarsa()`, [])).toBeGreaterThanOrEqual(1);
    const h = await rpc(`hasil_attempt($1,$2)`, [u, a.attempt_id]);
    expect(h).toMatchObject({ status: "waktu_habis", skor_twk: 5 });
  });
});

describe("skor per subtes terhadap ambang batas konfigurasi", () => {
  async function kerjakan(u: string, p: Awaited<ReturnType<typeof paketTryout>>, a: string, o: { twkBenar: number; tiuBenar: number; tkpSkor: number[] }) {
    for (const [i, s] of p.soal.TWK.entries()) if (i < o.twkBenar) await simpan(u, a, s, await opsiLabel(db, s, "C")); else await simpan(u, a, s, await opsiLabel(db, s, "A"));
    for (const [i, s] of p.soal.TIU.entries()) if (i < o.tiuBenar) await simpan(u, a, s, await opsiLabel(db, s, "C")); else await simpan(u, a, s, await opsiLabel(db, s, "B"));
    for (const [i, s] of p.soal.TKP.entries()) if (o.tkpSkor[i]) await simpan(u, a, s, await opsiLabel(db, s, "ABCDE"[o.tkpSkor[i] - 1]));
  }

  it("menghitung skor, kosong, dan status lulus per subtes", async () => {
    const k = await konfigKecil(db, { twk: 4, tiu: 4, tkp: 3, ambang: { TWK: 10, TIU: 15, TKP: 8 } });
    const p = await paketTryout(db, { twk: 4, tiu: 4, tkp: 3, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    // TWK 3 benar = 15, TIU 2 benar = 10 (di bawah 15), TKP: 5+3 dan 1 kosong = 8 (tepat di ambang)
    await kerjakan(u, p, a.attempt_id, { twkBenar: 3, tiuBenar: 2, tkpSkor: [5, 3, 0] });
    const h = await selesai(u, a.attempt_id);
    expect(h).toMatchObject({ status: "selesai", skor_twk: 15, skor_tiu: 10, skor_tkp: 8, total: 33, lulus: false });
    expect(h.detail.subtes.TWK).toMatchObject({ skor: 15, ambang: 10, lulus: true, benar: 3, salah: 1, kosong: 0 });
    expect(h.detail.subtes.TIU).toMatchObject({ skor: 10, ambang: 15, lulus: false, benar: 2, salah: 2 });
    expect(h.detail.subtes.TKP).toMatchObject({ skor: 8, ambang: 8, lulus: true, dijawab: 2, kosong: 1 });
  });
  it("lulus hanya jika ketiga subtes memenuhi ambang", async () => {
    const k = await konfigKecil(db, { twk: 2, tiu: 2, tkp: 2, ambang: { TWK: 10, TIU: 10, TKP: 6 } });
    const p = await paketTryout(db, { twk: 2, tiu: 2, tkp: 2, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await kerjakan(u, p, a.attempt_id, { twkBenar: 2, tiuBenar: 2, tkpSkor: [3, 3] });
    expect((await selesai(u, a.attempt_id)).lulus).toBe(true);
  });
  it("selesaikan berulang tidak mengubah hasil (idempoten)", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await kerjakan(u, p, a.attempt_id, { twkBenar: 1, tiuBenar: 0, tkpSkor: [4] });
    const h1 = await selesai(u, a.attempt_id);
    expect(await selesai(u, a.attempt_id)).toEqual(h1);
  });
  it("versi konfigurasi yang dipakai tersimpan; konfigurasi baru tidak mengubah skor lama", async () => {
    const k1 = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k1 });
    const u = await premium();
    const a = await mulai(u, p.paket);
    await kerjakan(u, p, a.attempt_id, { twkBenar: 1, tiuBenar: 1, tkpSkor: [3] });
    const h = await selesai(u, a.attempt_id);
    const [{ versi }] = (await db.query<{ versi: number }>(`select versi from konfigurasi_ujian where id = $1`, [k1])).rows;
    expect(h.detail.konfigurasi_versi).toBe(versi);
    // konfigurasi baru dengan ambang jauh lebih tinggi
    await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 500, TIU: 500, TKP: 500 } });
    expect(await rpc(`hasil_attempt($1,$2)`, [u, a.attempt_id])).toMatchObject({ lulus: true, total: 13 });
  });
  it("ambang batas mengikuti jenis formasi profil bila konfigurasi punya ambang khusus", async () => {
    await db.query(`insert into jenis_formasi values ('khusus', 'Formasi khusus') on conflict do nothing`);
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    // ambang formasi khusus ditambahkan pada konfigurasi draf baru (konfigurasi aktif tidak bisa diubah)
    const k2 = (await db.query<{ id: string }>(`insert into konfigurasi_ujian (durasi_menit) values (60) returning id`)).rows[0].id;
    await db.query(`insert into konfigurasi_subtes select $1, subtes_kode, jumlah_soal, mode_skor, bobot_benar, bobot_salah, bobot_kosong from konfigurasi_subtes where konfigurasi_id = $2`, [k2, k]);
    await db.query(`insert into ambang_batas select $1, 'umum', subtes_kode, nilai from ambang_batas where konfigurasi_id = $2`, [k2, k]);
    await db.query(`insert into ambang_batas values ($1,'khusus','TWK',1), ($1,'khusus','TIU',1), ($1,'khusus','TKP',1)`, [k2]);
    await db.query(`update konfigurasi_ujian set status='aktif', berlaku_mulai='2099-01-01' where id = $1`, [k2]);
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k2 });
    const u = await premium();
    await db.query(`insert into profil (user_id, jenis_formasi) values ($1,'khusus') on conflict (user_id) do update set jenis_formasi = 'khusus'`, [u]);
    const a = await mulai(u, p.paket);
    await kerjakan(u, p, a.attempt_id, { twkBenar: 1, tiuBenar: 1, tkpSkor: [1] }); // 5 / 5 / 1
    const h = await selesai(u, a.attempt_id);
    expect(h.detail.jenis_formasi).toBe("khusus");
    expect(h.detail.subtes.TKP.ambang).toBe(1);
    expect(h.lulus).toBe(true); // di formasi umum TKP 1 < 3 tidak lulus
  });
});

describe("tryout penuh dengan konfigurasi bawaan (110 soal, 100 menit, 65/80/166)", () => {
  it("skor seperti contoh mockup: TWK 70, TIU 75, TKP 167 belum lolos TIU; skor maksimum 550 lolos", async () => {
    const p = await paketTryout(db, { twk: 30, tiu: 35, tkp: 45 }); // tanpa pin: konfigurasi aktif
    const u1 = await premium(), u2 = await premium();
    const a1 = await mulai(u1, p.paket);
    expect(a1.durasi_detik).toBe(6000);
    const tkp = [...Array(32).fill(4), ...Array(13).fill(3)];
    for (const [i, s] of p.soal.TWK.entries()) await simpan(u1, a1.attempt_id, s, await opsiLabel(db, s, i < 14 ? "C" : "A"));
    for (const [i, s] of p.soal.TIU.entries()) await simpan(u1, a1.attempt_id, s, await opsiLabel(db, s, i < 15 ? "C" : "A"));
    for (const [i, s] of p.soal.TKP.entries()) await simpan(u1, a1.attempt_id, s, await opsiLabel(db, s, "ABCDE"[tkp[i] - 1]));
    const h1 = await selesai(u1, a1.attempt_id);
    expect(h1).toMatchObject({ skor_twk: 70, skor_tiu: 75, skor_tkp: 167, total: 312, lulus: false });
    expect(h1.detail.subtes.TWK).toMatchObject({ ambang: 65, lulus: true });
    expect(h1.detail.subtes.TIU).toMatchObject({ ambang: 80, lulus: false });
    expect(h1.detail.subtes.TKP).toMatchObject({ ambang: 166, lulus: true });

    const a2 = await mulai(u2, p.paket);
    for (const s of p.soal.TWK) await simpan(u2, a2.attempt_id, s, await opsiLabel(db, s, "C"));
    for (const s of p.soal.TIU) await simpan(u2, a2.attempt_id, s, await opsiLabel(db, s, "C"));
    for (const s of p.soal.TKP) await simpan(u2, a2.attempt_id, s, await opsiLabel(db, s, "E"));
    expect(await selesai(u2, a2.attempt_id)).toMatchObject({ skor_twk: 150, skor_tiu: 175, skor_tkp: 225, total: 550, lulus: true });
  }, 60000);
});

describe("daftar paket dan riwayat", () => {
  it("daftar paket memuat jumlah soal, durasi, status gating, dan tryout berjalan", async () => {
    await db.query(`update paket_tryout set status = 'arsip'`);
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 }, durasi: 45 });
    const g = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "gratis" });
    const pm = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "premium" });
    const u = await user(db);
    const d = (await rpc(`daftar_paket($1)`, [u])) as J[];
    expect(d.map((x) => [x.jumlah_soal, x.durasi_menit, x.status].join())).toEqual(expect.arrayContaining(["3,45,ok", "3,45,terkunci"]));
    const a = await mulai(u, g.paket);
    const d2 = (await rpc(`daftar_paket($1)`, [u])) as J[];
    expect(d2.find((x) => x.id === g.paket)).toMatchObject({ berjalan: a.attempt_id, percobaan: 1 });
    expect(d2.find((x) => x.id === pm.paket)!.status).toBe("terkunci");
  });
  it("riwayat: Gratis hanya skor terakhir, Premium semua", async () => {
    const k = await konfigKecil(db, { twk: 1, tiu: 1, tkp: 1, ambang: { TWK: 5, TIU: 5, TKP: 3 } });
    const p = await paketTryout(db, { twk: 1, tiu: 1, tkp: 1, konfigurasi: k, minTier: "gratis" });
    const u = await premium();
    for (let i = 0; i < 3; i++) await selesai(u, (await mulai(u, p.paket)).attempt_id);
    expect(await rpc(`riwayat_tryout($1)`, [u])).toHaveLength(3);
    await db.query(`update subscription set status = 'habis' where user_id = $1`, [u]);
    const r = (await rpc(`riwayat_tryout($1)`, [u])) as J[];
    expect(r).toHaveLength(1);
    expect(r[0].attempt_ke).toBe(3);
  });
});

import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

const q = async <T = Record<string, unknown>>(sql: string, p: unknown[] = []) => (await db.query<T>(sql, p)).rows;

describe("KonfigurasiUjian berversi", () => {
  it("default v1: 110 soal, 100 menit, ambang 65/80/166, ditandai perlu verifikasi", async () => {
    const [k] = await q<{ id: string; durasi_menit: number; perlu_verifikasi: boolean }>(
      `select * from konfigurasi_ujian where id = konfigurasi_aktif(now())`);
    expect(k.durasi_menit).toBe(100);
    expect(k.perlu_verifikasi).toBe(true);
    const [{ n }] = await q<{ n: string }>(`select sum(jumlah_soal) n from konfigurasi_subtes where konfigurasi_id = $1`, [k.id]);
    expect(Number(n)).toBe(110);
    const a = await q<{ subtes_kode: string; nilai: number }>(
      `select subtes_kode, nilai from ambang_batas where konfigurasi_id = $1 and jenis_formasi = 'umum' order by subtes_kode`, [k.id]);
    expect(a).toEqual([{ subtes_kode: "TIU", nilai: 80 }, { subtes_kode: "TKP", nilai: 166 }, { subtes_kode: "TWK", nilai: 65 }]);
  });

  it("versi aktif tidak bisa diubah, versi baru berlaku sesuai tanggal", async () => {
    const [v1] = await q<{ id: string }>(`select id from konfigurasi_ujian where versi = 1`);
    await gagal(db.query(`update konfigurasi_ujian set durasi_menit = 90 where id = $1`, [v1.id]), /sudah aktif/);
    await gagal(db.query(`update ambang_batas set nilai = 1 where konfigurasi_id = $1`, [v1.id]), /sudah aktif/);
    await gagal(db.query(`delete from konfigurasi_ujian where id = $1`, [v1.id]), /tidak bisa dihapus/);

    const [v2] = await q<{ id: string }>(`insert into konfigurasi_ujian (durasi_menit) values (90) returning id`);
    await db.query(`insert into konfigurasi_subtes select $1, subtes_kode, jumlah_soal, mode_skor, bobot_benar, bobot_salah, bobot_kosong from konfigurasi_subtes where konfigurasi_id = $2`, [v2.id, v1.id]);
    await db.query(`insert into ambang_batas select $1, jenis_formasi, subtes_kode, nilai + 1 from ambang_batas where konfigurasi_id = $2`, [v2.id, v1.id]);
    await db.query(`update konfigurasi_ujian set status = 'aktif', berlaku_mulai = '2027-02-01' where id = $1`, [v2.id]);

    const [sebelum] = await q<{ id: string }>(`select konfigurasi_aktif('2026-12-01') id`);
    const [sesudah] = await q<{ id: string }>(`select konfigurasi_aktif('2027-03-01') id`);
    expect(sebelum.id).toBe(v1.id);
    expect(sesudah.id).toBe(v2.id);
  });

  it("draf tidak bisa diaktifkan jika subtes atau ambang formasi umum belum lengkap", async () => {
    const [k] = await q<{ id: string }>(`insert into konfigurasi_ujian (durasi_menit) values (100) returning id`);
    await gagal(db.query(`update konfigurasi_ujian set status='aktif', berlaku_mulai=now() where id=$1`, [k.id]), /semua subtes/);
  });

  it("perubahan konfigurasi tercatat di audit log", async () => {
    const [{ n }] = await q<{ n: string }>(`select count(*) n from audit_log where objek = 'konfigurasi_ujian'`);
    expect(Number(n)).toBeGreaterThan(0);
  });
});

describe("Soal: review dua tahap", () => {
  async function soalDraf(penulis: string, subtes = "TWK") {
    const [st] = await q<{ id: string }>(`select id from sub_topik where subtes_kode = $1 limit 1`, [subtes]);
    const [s] = await q<{ id: string }>(`insert into soal (sub_topik_id, teks, penulis_id) values ($1, 'teks', $2) returning id`, [st.id, penulis]);
    for (const [i, l] of ["A", "B", "C", "D", "E"].entries()) {
      await db.query(`insert into opsi_jawaban (soal_id, label, teks, benar, skor) values ($1,$2,'x',$3,$4)`,
        [s.id, l, subtes !== "TKP" && i === 0, subtes === "TKP" ? i + 1 : null]);
    }
    await db.query(`insert into pembahasan (soal_id, teks) values ($1, 'bahas')`, [s.id]);
    return s.id;
  }

  it("tidak bisa terbit tanpa review, bisa terbit setelah dua reviewer berbeda setuju", async () => {
    const [p, r1, r2] = [await user(db), await user(db), await user(db)];
    const id = await soalDraf(p);
    await gagal(db.query(`update soal set status='terbit' where id=$1`, [id]), /belum lulus review/);
    await db.query(`update soal set status='review_1' where id=$1`, [id]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r2]);
    const [s] = await q<{ status: string }>(`select status from soal where id=$1`, [id]);
    expect(s.status).toBe("terbit");
  });

  it("penulis tidak bisa mereview sendiri, reviewer tahap 2 harus beda dari tahap 1", async () => {
    const [p, r1] = [await user(db), await user(db)];
    const id = await soalDraf(p);
    await db.query(`update soal set status='review_1' where id=$1`, [id]);
    await gagal(db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, p]), /penulis/);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
    await gagal(db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r1]), /berbeda/);
  });

  it("mengubah isi soal terbit mengembalikannya ke draf dan membatalkan review lama", async () => {
    const [p, r1, r2] = [await user(db), await user(db), await user(db)];
    const id = await soalDraf(p);
    await db.query(`update soal set status='review_1' where id=$1`, [id]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r2]);
    await db.query(`update soal set teks = 'diubah' where id=$1`, [id]);
    const [s] = await q<{ status: string; versi: number }>(`select status, versi from soal where id=$1`, [id]);
    expect(s).toEqual({ status: "draf", versi: 2 });
    await gagal(db.query(`update soal set status='terbit' where id=$1`, [id]), /belum lulus review/);
  });

  it("TWK wajib tepat satu kunci, TKP wajib skor 1-5 berbeda", async () => {
    const [p, r1, r2] = [await user(db), await user(db), await user(db)];
    const id = await soalDraf(p);
    await db.query(`update opsi_jawaban set benar = true where soal_id=$1 and label='B'`, [id]);
    await db.query(`update soal set status='review_1' where id=$1`, [id]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
    await gagal(db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r2]), /tepat satu kunci/);
  });

  it("3 laporan menyembunyikan soal terbit (ambang dari pengaturan)", async () => {
    const [p, r1, r2] = [await user(db), await user(db), await user(db)];
    const id = await soalDraf(p);
    await db.query(`update soal set status='review_1' where id=$1`, [id]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
    await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r2]);
    for (let i = 0; i < 2; i++) await db.query(`insert into laporan_soal (soal_id, pelapor_id, alasan) values ($1,$2,'kunci salah')`, [id, await user(db)]);
    expect((await q<{ status: string }>(`select status from soal where id=$1`, [id]))[0].status).toBe("terbit");
    await db.query(`insert into laporan_soal (soal_id, pelapor_id, alasan) values ($1,$2,'kunci salah')`, [id, await user(db)]);
    expect((await q<{ status: string }>(`select status from soal where id=$1`, [id]))[0].status).toBe("disembunyikan");
  });
});

describe("Attempt tryout: timer server", () => {
  async function siapkan(mulaiOffset: string, batasOffset: string) {
    const u = await user(db);
    const [st] = await q<{ id: string }>(`select id from sub_topik limit 1`);
    const [s] = await q<{ id: string }>(`insert into soal (sub_topik_id, teks, penulis_id) values ($1,'t',$2) returning id`, [st.id, u]);
    const [o] = await q<{ id: string }>(`insert into opsi_jawaban (soal_id,label,teks) values ($1,'A','x') returning id`, [s.id]);
    const [pk] = await q<{ id: string }>(`insert into paket_tryout (nama) values ('p') returning id`);
    await db.query(`insert into item_paket (paket_id, urutan, soal_id) values ($1,1,$2)`, [pk.id, s.id]);
    const [a] = await q<{ id: string }>(
      `insert into attempt (user_id, paket_id, konfigurasi_id, mulai, batas_waktu)
       values ($1,$2,konfigurasi_aktif(now()), now() + $3::interval, now() + $4::interval) returning id`, [u, pk.id, mulaiOffset, batasOffset]);
    return { a: a.id, s: s.id, o: o.id };
  }

  it("jawaban diterima sebelum batas waktu dan ditolak sesudahnya", async () => {
    const ok = await siapkan("-10 minutes", "50 minutes");
    await db.query(`insert into jawaban_attempt (attempt_id, soal_id, opsi_id) values ($1,$2,$3)`, [ok.a, ok.s, ok.o]);
    const habis = await siapkan("-2 hours", "-1 hour");
    await gagal(db.query(`insert into jawaban_attempt (attempt_id, soal_id, opsi_id) values ($1,$2,$3)`, [habis.a, habis.s, habis.o]), /waktu habis/);
  });

  it("jawaban ditolak setelah attempt selesai", async () => {
    const x = await siapkan("-10 minutes", "50 minutes");
    await db.query(`update attempt set status='selesai', selesai=now() where id=$1`, [x.a]);
    await gagal(db.query(`insert into jawaban_attempt (attempt_id, soal_id, opsi_id) values ($1,$2,$3)`, [x.a, x.s, x.o]), /selesai/);
  });
});

describe("tier_pengguna", () => {
  it("gratis tanpa langganan, tertinggi yang aktif, kembali gratis saat habis", async () => {
    const u = await user(db);
    expect((await q<{ t: string }>(`select tier_pengguna($1) t`, [u]))[0].t).toBe("gratis");
    const [pr] = await q<{ id: string }>(`select id from paket_langganan where tier='premium' and durasi='bulan'`);
    const [po] = await q<{ id: string }>(`select id from paket_langganan where tier='pro' and durasi='bulan'`);
    await db.query(`insert into subscription (user_id, paket_id, mulai, berakhir) values ($1,$2, now() - interval '1 day', now() + interval '10 days')`, [u, pr.id]);
    expect((await q<{ t: string }>(`select tier_pengguna($1) t`, [u]))[0].t).toBe("premium");
    await db.query(`insert into subscription (user_id, paket_id, mulai, berakhir) values ($1,$2, now() - interval '1 day', now() + interval '2 days')`, [u, po.id]);
    expect((await q<{ t: string }>(`select tier_pengguna($1) t`, [u]))[0].t).toBe("pro");
    expect((await q<{ t: string }>(`select tier_pengguna($1, now() + interval '5 days') t`, [u]))[0].t).toBe("premium");
    expect((await q<{ t: string }>(`select tier_pengguna($1, now() + interval '20 days') t`, [u]))[0].t).toBe("gratis");
  });
});

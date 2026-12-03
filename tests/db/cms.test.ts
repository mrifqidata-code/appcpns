import { beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";
import { dbBaru, gagal, user } from "./helper";

let db: PGlite;
beforeAll(async () => { db = await dbBaru(); });

type J = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const rpc = async (sql: string, p: unknown[]) => (await db.query<{ r: J }>(`select ${sql} r`, p)).rows[0].r;
const peran = async (peranNama: string) => { const u = await user(db); await db.query(`insert into peran_pengguna values ($1,$2)`, [u, peranNama]); return u; };
const subTopik = async (slug: string) => (await db.query<{ id: string }>(`select id from sub_topik where slug = $1`, [slug])).rows[0].id;
const opsiTwk = (kunci = "C") => ["A", "B", "C", "D", "E"].map((l) => ({ label: l, teks: `opsi ${l}`, benar: l === kunci, skor: 3 }));
const opsiTkp = () => ["A", "B", "C", "D", "E"].map((l, i) => ({ label: l, teks: `opsi ${l}`, benar: true, skor: i + 1 }));
const simpan = (u: string, id: string | null, st: string, opsi: unknown, pemb = "Pembahasan"): Promise<string> =>
  rpc(`cms_simpan_soal($1,$2,$3,'Teks soal',2,'buku',$4::jsonb,$5,null)`, [u, id, st, JSON.stringify(opsi), pemb]) as unknown as Promise<string>;

describe("peran", () => {
  it("tanpa peran ditolak di semua fungsi CMS; super_admin lolos", async () => {
    const biasa = await user(db);
    await gagal(db.query(`select cms_daftar_soal($1)`, [biasa]), /tidak_berwenang/);
    await gagal(db.query(`select cms_daftar_konfigurasi($1)`, [biasa]), /tidak_berwenang/);
    await gagal(simpan(biasa, null, await subTopik("pilar-negara"), opsiTwk()), /tidak_berwenang/);
    const sa = await peran("super_admin");
    expect(await rpc(`cms_daftar_konfigurasi($1)`, [sa])).toHaveLength(1);
    expect(await rpc(`peran_saya($1)`, [sa])).toEqual(["super_admin"]);
  });
  it("editor tidak bisa mereview atau mengubah konfigurasi; reviewer tidak bisa menulis", async () => {
    const [ed, rv] = [await peran("editor_konten"), await peran("reviewer")];
    await gagal(db.query(`select cms_antrean_review($1)`, [ed]), /tidak_berwenang/);
    await gagal(db.query(`select cms_buat_konfigurasi($1)`, [ed]), /tidak_berwenang/);
    await gagal(simpan(rv, null, await subTopik("pilar-negara"), opsiTwk()), /tidak_berwenang/);
  });
});

describe("soal: tulis, ajukan, review dua tahap", () => {
  it("alur lengkap sampai terbit, kunci TWK dan skor TKP tersimpan sesuai subtes", async () => {
    const [ed, r1, r2] = [await peran("editor_konten"), await peran("reviewer"), await peran("reviewer")];
    const id = await simpan(ed, null, await subTopik("pilar-negara"), opsiTwk("B"));
    await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]);
    expect((await rpc(`cms_antrean_review($1)`, [r1])).map((x: J) => [x.id, x.tahap])).toContainEqual([id, 1]);
    await rpc(`cms_review($1,$2,1,'setuju')`, [r1, id]);
    expect((await rpc(`cms_antrean_review($1)`, [r1])).map((x: J) => x.id)).not.toContain(id); // r1 tidak boleh tahap 2
    expect((await rpc(`cms_antrean_review($1)`, [r2])).map((x: J) => [x.id, x.tahap])).toContainEqual([id, 2]);
    await gagal(db.query(`select cms_review($1,$2,2,'setuju')`, [r1, id]), /berbeda dari tahap 1/);
    await rpc(`cms_review($1,$2,2,'setuju')`, [r2, id]);
    const d = await rpc(`cms_detail_soal($1,$2)`, [ed, id]);
    expect(d.status).toBe("terbit");
    expect(d.opsi.filter((o: J) => o.benar).map((o: J) => o.label)).toEqual(["B"]);
    expect(d.opsi.every((o: J) => o.skor === null)).toBe(true); // skor dibuang untuk TWK
    const tkp = await simpan(ed, null, await subTopik("pelayanan-publik"), opsiTkp());
    const dt = await rpc(`cms_detail_soal($1,$2)`, [ed, tkp]);
    expect(dt.opsi.every((o: J) => o.benar === false)).toBe(true); // benar dibuang untuk TKP
    expect(dt.opsi.map((o: J) => o.skor)).toEqual([1, 2, 3, 4, 5]);
  });
  it("penulis tidak bisa mereview soalnya sendiri, reviewer tidak melihatnya di antrean", async () => {
    const ed = await peran("editor_konten"); const rvEd = ed;
    await db.query(`insert into peran_pengguna values ($1,'reviewer')`, [rvEd]);
    const id = await simpan(ed, null, await subTopik("pilar-negara"), opsiTwk());
    await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]);
    await gagal(db.query(`select cms_review($1,$2,1,'setuju')`, [ed, id]), /penulis tidak boleh/);
    expect((await rpc(`cms_antrean_review($1)`, [ed])).map((x: J) => x.id)).not.toContain(id);
  });
  it("soal tidak lengkap tidak bisa diajukan", async () => {
    const ed = await peran("editor_konten");
    const st = await subTopik("pilar-negara");
    await gagal(db.query(`select cms_ajukan_soal($1,$2)`, [ed, await simpan(ed, null, st, opsiTwk().slice(0, 4))]), /5 opsi/);
    await gagal(db.query(`select cms_ajukan_soal($1,$2)`, [ed, await simpan(ed, null, st, opsiTwk().map((o) => ({ ...o, benar: false })))]), /satu kunci/);
    await gagal(db.query(`select cms_ajukan_soal($1,$2)`, [ed, await simpan(ed, null, st, opsiTwk(), "")]), /pembahasan/);
    const tkpDobel = opsiTkp().map((o) => ({ ...o, skor: 3 }));
    await gagal(db.query(`select cms_ajukan_soal($1,$2)`, [ed, await simpan(ed, null, await subTopik("pelayanan-publik"), tkpDobel)]), /skor 1-5/);
  });
  it("ditolak wajib bercatatan, lalu diperbaiki masuk versi baru dan direview ulang", async () => {
    const [ed, r1] = [await peran("editor_konten"), await peran("reviewer")];
    const st = await subTopik("pilar-negara");
    const id = await simpan(ed, null, st, opsiTwk());
    await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]);
    await gagal(db.query(`select cms_review($1,$2,1,'tolak')`, [r1, id]), /catatan_wajib/);
    await rpc(`cms_review($1,$2,1,'tolak','kunci salah')`, [r1, id]);
    expect((await rpc(`cms_detail_soal($1,$2)`, [ed, id])).status).toBe("ditolak");
    await simpan(ed, id, st, opsiTwk("D"));
    const d = await rpc(`cms_detail_soal($1,$2)`, [ed, id]);
    expect(d).toMatchObject({ status: "draf", versi: 2 });
    await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]);
    expect((await rpc(`cms_antrean_review($1)`, [r1])).map((x: J) => x.id)).toContain(id); // review lama versi 1 tidak dihitung
  });
  it("soal yang sudah menunggu review atau terbit tidak bisa diedit diam-diam", async () => {
    const ed = await peran("editor_konten");
    const st = await subTopik("pilar-negara");
    const id = await simpan(ed, null, st, opsiTwk());
    await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]);
    await gagal(simpan(ed, id, st, opsiTwk("A")), /soal_tidak_bisa_diedit/);
  });
  it("laporan valid mengembalikan soal ke perbaikan, tidak valid menerbitkan lagi", async () => {
    const [ed, r1, r2] = [await peran("editor_konten"), await peran("reviewer"), await peran("reviewer")];
    const buat = async () => {
      const id = await simpan(ed, null, await subTopik("pilar-negara"), opsiTwk());
      await rpc(`cms_ajukan_soal($1,$2)`, [ed, id]); await rpc(`cms_review($1,$2,1,'setuju')`, [r1, id]); await rpc(`cms_review($1,$2,2,'setuju')`, [r2, id]);
      await db.query(`update soal set status = 'disembunyikan' where id = $1`, [id]);
      return id;
    };
    const [a, b] = [await buat(), await buat()];
    await rpc(`cms_tinjau_laporan($1,$2,true)`, [r1, a]); await rpc(`cms_tinjau_laporan($1,$2,false)`, [r1, b]);
    expect((await rpc(`cms_detail_soal($1,$2)`, [ed, a])).status).toBe("ditolak");
    expect((await rpc(`cms_detail_soal($1,$2)`, [ed, b])).status).toBe("terbit");
  });
});

describe("konfigurasi ujian", () => {
  it("draf disalin dari versi aktif, diedit, diaktifkan, lalu terkunci", async () => {
    const sa = await peran("super_admin");
    const awal = (await rpc(`cms_daftar_konfigurasi($1)`, [sa]))[0];
    const baru = await rpc(`cms_buat_konfigurasi($1)`, [sa]);
    const d = await rpc(`cms_detail_konfigurasi($1,$2)`, [sa, baru]);
    expect(d.status).toBe("draf");
    expect(d.subtes).toHaveLength(3);
    expect(d.ambang.filter((a: J) => a.jenis_formasi === "umum").map((a: J) => a.nilai).sort()).toEqual([166, 65, 80]);
    const ubah = { ...d, durasi_menit: 90, perlu_verifikasi: false, berlaku_mulai: "2099-06-01T00:00:00Z",
      ambang: d.ambang.map((a: J) => (a.subtes_kode === "TIU" && a.jenis_formasi === "umum" ? { ...a, nilai: 85 } : a)) };
    await rpc(`cms_simpan_konfigurasi($1,$2,$3::jsonb)`, [sa, baru, JSON.stringify(ubah)]);
    await rpc(`cms_aktifkan_konfigurasi($1,$2)`, [sa, baru]);
    expect(awal.berlaku_sekarang).toBe(true);
    const sesudah = await rpc(`cms_daftar_konfigurasi($1)`, [sa]);
    expect(sesudah.find((k: J) => k.id === awal.id).berlaku_sekarang).toBe(true); // versi baru berlaku 2099, versi lama tetap dipakai
    await gagal(rpc(`cms_simpan_konfigurasi($1,$2,$3::jsonb)`, [sa, baru, JSON.stringify(ubah)]), /sudah aktif/);
    await gagal(db.query(`select cms_hapus_draf_konfigurasi($1,$2)`, [sa, baru]), /sudah dipakai/);
    const dd = await rpc(`cms_detail_konfigurasi($1,$2)`, [sa, baru]);
    expect(dd).toMatchObject({ status: "aktif", durasi_menit: 90 });
    expect(dd.ambang.find((a: J) => a.subtes_kode === "TIU" && a.jenis_formasi === "umum").nilai).toBe(85);
  });
  it("versi aktif lama tidak berubah saat draf baru diedit", async () => {
    const sa = await peran("super_admin");
    const aktif = (await rpc(`cms_daftar_konfigurasi($1)`, [sa])).find((k: J) => k.berlaku_sekarang).id;
    const draf = await rpc(`cms_buat_konfigurasi($1,$2)`, [sa, aktif]);
    const d = await rpc(`cms_detail_konfigurasi($1,$2)`, [sa, draf]);
    await rpc(`cms_simpan_konfigurasi($1,$2,$3::jsonb)`, [sa, draf, JSON.stringify({ ...d, durasi_menit: 10 })]);
    expect((await rpc(`cms_detail_konfigurasi($1,$2)`, [sa, aktif])).durasi_menit).toBe(100);
    await rpc(`cms_hapus_draf_konfigurasi($1,$2)`, [sa, draf]);
  });
  it("tidak bisa diaktifkan bila tidak lengkap, dan perubahan tercatat di audit_log dengan aktornya", async () => {
    const sa = await peran("super_admin");
    const draf = await rpc(`cms_buat_konfigurasi($1)`, [sa]);
    const d = await rpc(`cms_detail_konfigurasi($1,$2)`, [sa, draf]);
    await rpc(`cms_simpan_konfigurasi($1,$2,$3::jsonb)`, [sa, draf, JSON.stringify({ ...d, berlaku_mulai: "2099-07-01T00:00:00Z", ambang: [] })]);
    await gagal(db.query(`select cms_aktifkan_konfigurasi($1,$2)`, [sa, draf]), /ambang batas formasi umum/);
    const log = await db.query(`select 1 from audit_log where aktor_id = $1 and objek = 'konfigurasi_ujian'`, [sa]);
    expect(log.rows.length).toBeGreaterThan(0);
  });
});

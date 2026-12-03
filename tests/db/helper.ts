import { PGlite } from "@electric-sql/pglite";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Postgres in-process. Supabase menyediakan auth.users; di tes cukup stub.
export async function dbBaru() {
  const db = new PGlite();
  await db.exec(`create schema auth; create table auth.users (id uuid primary key default gen_random_uuid(), email text, phone text, raw_user_meta_data jsonb, raw_app_meta_data jsonb); create table auth.sessions (id uuid primary key default gen_random_uuid(), user_id uuid not null, created_at timestamptz not null default now());`);
  const dir = join(process.cwd(), "supabase/migrations");
  for (const f of readdirSync(dir).filter((x) => x.endsWith(".sql")).sort()) {
    await db.exec(readFileSync(join(dir, f), "utf8"));
  }
  return db;
}

export async function user(db: PGlite) {
  const r = await db.query<{ id: string }>(`insert into auth.users (email) values ('u@x.id') returning id`);
  return r.rows[0].id;
}

export async function gagal(p: Promise<unknown>, pesan: RegExp) {
  await p.then(
    () => { throw new Error("seharusnya gagal: " + pesan); },
    (e: Error) => { if (!pesan.test(e.message)) throw e; },
  );
}

// Soal terbit lewat alur review sungguhan (penulis + 2 reviewer), supaya trigger ikut teruji.
const staf = new WeakMap<PGlite, [string, string, string]>();
export async function soalTerbit(db: PGlite, slug: string, teks = "Soal\nbaris dua\nbaris tiga") {
  if (!staf.has(db)) staf.set(db, [await user(db), await user(db), await user(db)]);
  const [p, r1, r2] = staf.get(db)!;
  const st = (await db.query<{ id: string; subtes_kode: string }>(`select id, subtes_kode from sub_topik where slug = $1`, [slug])).rows[0];
  const id = (await db.query<{ id: string }>(`insert into soal (sub_topik_id, teks, penulis_id) values ($1,$2,$3) returning id`, [st.id, teks, p])).rows[0].id;
  for (const [i, l] of ["A", "B", "C", "D", "E"].entries()) {
    await db.query(`insert into opsi_jawaban (soal_id, label, teks, benar, skor) values ($1,$2,'opsi',$3,$4)`,
      [id, l, st.subtes_kode !== "TKP" && i === 2, st.subtes_kode === "TKP" ? i + 1 : null]);
  }
  await db.query(`insert into pembahasan (soal_id, teks) values ($1, $2)`, [id, "Baris satu\nBaris dua\nBaris tiga rahasia"]);
  await db.query(`update soal set status = 'review_1' where id = $1`, [id]);
  await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,1,$2,'setuju',0)`, [id, r1]);
  await db.query(`insert into review_soal (soal_id, tahap, reviewer_id, keputusan, soal_versi) values ($1,2,$2,'setuju',0)`, [id, r2]);
  return id;
}

export async function langgan(db: PGlite, uid: string, tier: "premium" | "pro") {
  const p = (await db.query<{ id: string }>(`select id from paket_langganan where tier = $1 and durasi = 'bulan'`, [tier])).rows[0].id;
  await db.query(`insert into subscription (user_id, paket_id, mulai, berakhir) values ($1,$2, now() - interval '1 day', now() + interval '30 days')`, [uid, p]);
}

// Paket tryout dengan konfigurasi kecil yang dipin (berlaku jauh di masa depan agar tidak mengubah konfigurasi aktif).
type Ambang = { TWK: number; TIU: number; TKP: number };
export async function konfigKecil(db: PGlite, o: { twk: number; tiu: number; tkp: number; ambang: Ambang; durasi?: number; akses?: number | null }) {
  const k = (await db.query<{ id: string }>(`insert into konfigurasi_ujian (durasi_menit, durasi_menit_akses) values ($1,$2) returning id`, [o.durasi ?? 60, o.akses ?? null])).rows[0].id;
  await db.query(`insert into konfigurasi_subtes values ($1,'TWK',$2,'benar_salah',5,0,0), ($1,'TIU',$3,'benar_salah',5,0,0), ($1,'TKP',$4,'skor_opsi',0,0,0)`, [k, o.twk, o.tiu, o.tkp]);
  for (const [kode, n] of Object.entries(o.ambang)) await db.query(`insert into ambang_batas values ($1,'umum',$2,$3)`, [k, kode, n]);
  await db.query(`update konfigurasi_ujian set status = 'aktif', berlaku_mulai = '2099-01-01' where id = $1`, [k]);
  return k;
}

const SLUG = { TWK: "pilar-negara", TIU: "deret-angka", TKP: "pelayanan-publik" } as const;
export async function paketTryout(db: PGlite, o: { twk: number; tiu: number; tkp: number; konfigurasi?: string | null; minTier?: string }) {
  const p = (await db.query<{ id: string }>(`insert into paket_tryout (nama, min_tier, konfigurasi_id, status) values ('Paket', $1, $2, 'terbit') returning id`, [o.minTier ?? "premium", o.konfigurasi ?? null])).rows[0].id;
  const soal: Record<"TWK" | "TIU" | "TKP", string[]> = { TWK: [], TIU: [], TKP: [] };
  let urutan = 1;
  for (const [kode, n] of [["TWK", o.twk], ["TIU", o.tiu], ["TKP", o.tkp]] as const) {
    for (let i = 0; i < n; i++) {
      const id = await soalTerbit(db, SLUG[kode]);
      soal[kode].push(id);
      await db.query(`insert into item_paket (paket_id, urutan, soal_id) values ($1,$2,$3)`, [p, urutan++, id]);
    }
  }
  return { paket: p, soal };
}

// Id opsi menurut label (A-E). TWK/TIU: C benar. TKP: A..E bernilai 1..5.
export async function opsiLabel(db: PGlite, soal: string, label: string) {
  return (await db.query<{ id: string }>(`select id from opsi_jawaban where soal_id = $1 and label = $2`, [soal, label])).rows[0].id;
}

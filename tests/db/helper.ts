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

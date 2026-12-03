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

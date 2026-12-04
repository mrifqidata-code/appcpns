import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { gambarOpsi } from "../../src/lib/gambar";
import { dbBaru } from "./helper";

describe("soal figural (SQL penulis-ai + berkas SVG)", () => {
  it("12 soal draf: gambar soal dan lima gambar pilihan, satu kunci, semua berkas ada; aman dijalankan ulang", async () => {
    const db = await dbBaru();
    const sql = readFileSync("supabase/seed/soal-figural.sql", "utf8");
    await db.exec(sql);
    await db.exec(sql);
    const s = (await db.query<{ id: string; gambar_url: string; sub: string }>(`select so.id, so.gambar_url, st.slug sub from soal so join sub_topik st on st.id = so.sub_topik_id`)).rows;
    expect(s).toHaveLength(12);
    expect(s.filter((x) => x.sub === "serial-gambar")).toHaveLength(6);
    expect(s.filter((x) => x.sub === "analogi-gambar")).toHaveLength(6);
    for (const x of s) {
      expect(existsSync(`public${x.gambar_url}`)).toBe(true);
      const o = (await db.query<{ teks: string; benar: boolean }>(`select teks, benar from opsi_jawaban where soal_id = $1 order by label`, [x.id])).rows;
      expect(o).toHaveLength(5);
      expect(o.filter((y) => y.benar)).toHaveLength(1);
      for (const y of o) { const u = gambarOpsi(y.teks); expect(u).not.toBeNull(); expect(existsSync(`public${u}`)).toBe(true); }
      expect(new Set(o.map((y) => y.teks)).size).toBe(5);
    }
    for (const { id } of s) await db.query(`select cms_ajukan_soal('00000000-0000-4000-8000-0000000a1a1a', $1)`, [id]);
    expect((await db.query<{ n: number }>(`select count(*)::int n from soal where status = 'review_1'`)).rows[0].n).toBe(12);
  });
});

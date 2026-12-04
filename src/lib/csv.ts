// Parser CSV kecil (kutip ganda, baris baru di dalam kutipan, BOM). Pemisah , atau ; ditebak dari baris pertama (Excel Indonesia memakai ;).
export function parseCsv(teks: string): string[][] {
  const s = teks.replace(/^﻿/, "");
  const pertama = s.split(/\r?\n/, 1)[0] ?? "";
  const sep = (pertama.match(/;/g)?.length ?? 0) > (pertama.match(/,/g)?.length ?? 0) ? ";" : ",";
  const baris: string[][] = [];
  let sel = "", rec: string[] = [], kutip = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (kutip) {
      if (c === '"') { if (s[i + 1] === '"') { sel += '"'; i++; } else kutip = false; } else sel += c;
    } else if (c === '"') kutip = true;
    else if (c === sep) { rec.push(sel); sel = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      rec.push(sel); sel = "";
      if (rec.some((x) => x.trim() !== "")) baris.push(rec);
      rec = [];
    } else sel += c;
  }
  rec.push(sel);
  if (rec.some((x) => x.trim() !== "")) baris.push(rec);
  return baris;
}

const L = ["A", "B", "C", "D", "E"];
export type BarisSoal = { sub_topik: string; teks: string; gambar_url: string; kesulitan: string; sumber: string; pembahasan: string; rujukan: string; opsi: { label: string; teks: string; benar: boolean; skor: string | null }[] };

// Kolom wajib: sub_topik, teks, opsi_a..opsi_e. Opsional: kunci (TWK/TIU), skor_a..skor_e (TKP), gambar_url, kesulitan, pembahasan, rujukan, sumber.
export function barisSoal(rows: string[][]): { baris: BarisSoal[]; galat: string | null } {
  if (rows.length < 2) return { baris: [], galat: "File kosong atau hanya berisi judul kolom." };
  const kolom = rows[0].map((h) => h.trim().toLowerCase());
  const wajib = ["sub_topik", "teks", ...L.map((l) => `opsi_${l.toLowerCase()}`)];
  const hilang = wajib.filter((k) => !kolom.includes(k));
  if (hilang.length) return { baris: [], galat: `Kolom wajib tidak ada: ${hilang.join(", ")}.` };
  const ambil = (r: string[], k: string) => (r[kolom.indexOf(k)] ?? "").trim();
  const baris = rows.slice(1).map((r) => {
    const kunci = ambil(r, "kunci").toUpperCase();
    return {
      sub_topik: ambil(r, "sub_topik"), teks: ambil(r, "teks"), gambar_url: ambil(r, "gambar_url"), kesulitan: ambil(r, "kesulitan"), sumber: ambil(r, "sumber"),
      pembahasan: ambil(r, "pembahasan"), rujukan: ambil(r, "rujukan"),
      opsi: L.map((l) => ({ label: l, teks: ambil(r, `opsi_${l.toLowerCase()}`), benar: kunci === l, skor: ambil(r, `skor_${l.toLowerCase()}`) || null })),
    };
  });
  return { baris, galat: null };
}

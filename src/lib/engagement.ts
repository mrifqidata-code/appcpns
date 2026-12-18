import "server-only";
import { cache } from "react";
import { admin } from "@/lib/supabase/admin";
import { kuotaPengguna, type SoalLatihan } from "@/lib/latihan";
import {
  hitungPersentil,
  hitungStreak,
  pilihRekomendasi,
  tanggalHariIniWib,
  type ProgresTopik,
} from "@/lib/engagement-hitung";

export type { ProgresTopik };

export type TryoutTerakhir = {
  attempt_id: string;
  paket: string;
  attempt_ke: number;
  total: number;
  skor_twk: number;
  skor_tiu: number;
  skor_tkp: number;
  lulus: boolean;
  ambang: { TWK: number; TIU: number; TKP: number };
};

export type RingkasanBeranda = {
  streak: number;
  aktifHariIni: boolean;
  soalHariIni: number;
  targetHarian: number;
  tier: "gratis" | "premium" | "pro";
  tryoutBerjalan: { attempt_id: string; paket: string } | null;
  tryoutTerakhir: TryoutTerakhir | null;
  rekomendasi: ProgresTopik | null;
  jumlahSoalSalah: number;
  jumlahBookmark: number;
};

const AMBANG_DEFAULT = { TWK: 65, TIU: 80, TKP: 166 };

type KatalogSoalCache = {
  kadaluarsa: number;
  topik: { id: string; slug: string; nama: string; subtes_kode: string }[];
  jumlahPerTopik: Map<string, number>;
  topikDariSoal: Map<string, string>;
};

let katalogCache: KatalogSoalCache | null = null;

async function muatKatalogSoal(): Promise<KatalogSoalCache> {
  if (katalogCache && Date.now() < katalogCache.kadaluarsa) {
    return katalogCache;
  }
  const db = admin();
  const [{ data: topik }, { data: soalList }] = await Promise.all([
    db.from("sub_topik").select("id, slug, nama, subtes_kode").order("subtes_kode").order("nama"),
    db.from("soal").select("id, sub_topik_id").eq("status", "terbit"),
  ]);
  const jumlahPerTopik = new Map<string, number>();
  const topikDariSoal = new Map<string, string>();
  for (const s of soalList ?? []) {
    jumlahPerTopik.set(s.sub_topik_id, (jumlahPerTopik.get(s.sub_topik_id) ?? 0) + 1);
    topikDariSoal.set(s.id, s.sub_topik_id);
  }
  katalogCache = {
    kadaluarsa: Date.now() + 60_000, // cache 60 detik di memori server agar tidak scan 780 soal tiap navigasi
    topik: topik ?? [],
    jumlahPerTopik,
    topikDariSoal,
  };
  return katalogCache;
}

export const progresSemuaSubTopik = cache(async (uid: string): Promise<ProgresTopik[]> => {
  const db = admin();
  const [katalog, { data: jawaban }] = await Promise.all([
    muatKatalogSoal(),
    db.from("jawaban_latihan").select("soal_id, benar, skor").eq("user_id", uid),
  ]);

  const stat = new Map<string, { n: number; poin: number; maks: number }>();
  for (const j of jawaban ?? []) {
    const tid = katalog.topikDariSoal.get(j.soal_id);
    if (!tid) continue;
    const cur = stat.get(tid) ?? { n: 0, poin: 0, maks: 0 };
    cur.n += 1;
    if (j.benar !== null) {
      cur.poin += j.benar ? 1 : 0;
      cur.maks += 1;
    } else if (typeof j.skor === "number") {
      cur.poin += j.skor;
      cur.maks += 5;
    }
    stat.set(tid, cur);
  }

  return katalog.topik.map((t) => {
    const st = stat.get(t.id);
    return {
      id: t.id,
      slug: t.slug,
      nama: t.nama,
      subtes_kode: t.subtes_kode,
      jumlah: katalog.jumlahPerTopik.get(t.id) ?? 0,
      dijawab: st?.n ?? 0,
      persen: st && st.maks > 0 ? Math.round((st.poin / st.maks) * 100) : null,
    };
  });
});

export const ringkasanBeranda = cache(async (uid: string): Promise<RingkasanBeranda> => {
  const db = admin();
  const hariIni = tanggalHariIniWib();

  const [
    kuota,
    progresTopik,
    { data: riwayatLatihan },
    { data: attemptAktif },
    { data: attemptSelesai },
    { count: jumlahBookmark },
  ] = await Promise.all([
    kuotaPengguna(uid),
    progresSemuaSubTopik(uid),
    db.from("jawaban_latihan").select("soal_id, tanggal, benar, skor").eq("user_id", uid).order("dijawab_at", { ascending: false }).limit(500),
    db.from("attempt").select("id, paket_tryout(nama)").eq("user_id", uid).eq("status", "berjalan").order("mulai", { ascending: false }).limit(1).maybeSingle(),
    db.from("attempt").select("id, attempt_ke, selesai, paket_tryout(nama), skor_attempt(skor_twk, skor_tiu, skor_tkp, total, lulus_ambang, detail)").eq("user_id", uid).in("status", ["selesai", "waktu_habis"]).order("selesai", { ascending: false }).limit(10),
    db.from("bookmark_soal").select("*", { count: "exact", head: true }).eq("user_id", uid),
  ]);

  const rows = riwayatLatihan ?? [];
  const soalHariIni = rows.filter((r) => r.tanggal === hariIni).length;
  const tanggalAktif = [
    ...rows.map((r) => r.tanggal),
    ...(attemptSelesai ?? []).filter((a) => a.selesai).map((a) => tanggalHariIniWib(new Date(a.selesai as string))),
  ];
  const { streak, aktifHariIni } = hitungStreak(tanggalAktif, hariIni);

  // Hitung soal unik yang terakhir dijawab salah (atau TKP skor <= 3)
  const statusTerakhirSoal = new Map<string, boolean>();
  for (const r of rows) {
    if (statusTerakhirSoal.has(r.soal_id)) continue;
    const salah = r.benar === false || (r.benar === null && typeof r.skor === "number" && r.skor <= 3);
    statusTerakhirSoal.set(r.soal_id, salah);
  }
  const jumlahSoalSalah = [...statusTerakhirSoal.values()].filter(Boolean).length;

  const targetHarian = kuota.batas ?? 15;

  const paketAktifRel = attemptAktif?.paket_tryout as unknown as { nama?: string } | { nama?: string }[] | null;
  const namaAktif = Array.isArray(paketAktifRel) ? paketAktifRel[0]?.nama : paketAktifRel?.nama;
  const tryoutBerjalan = attemptAktif ? { attempt_id: attemptAktif.id, paket: namaAktif ?? "Tryout SKD" } : null;

  let tryoutTerakhir: TryoutTerakhir | null = null;
  const terakhir = (attemptSelesai ?? []).find((a) => {
    const sk = a.skor_attempt as unknown as Record<string, unknown> | Record<string, unknown>[] | null;
    return Array.isArray(sk) ? sk.length > 0 : !!sk;
  });
  if (terakhir) {
    const skRaw = terakhir.skor_attempt as unknown as {
      skor_twk: number;
      skor_tiu: number;
      skor_tkp: number;
      total: number;
      lulus_ambang: boolean;
      detail?: { subtes?: Record<string, { ambang?: number | null }> };
    } | Array<{
      skor_twk: number;
      skor_tiu: number;
      skor_tkp: number;
      total: number;
      lulus_ambang: boolean;
      detail?: { subtes?: Record<string, { ambang?: number | null }> };
    }>;
    const sk = Array.isArray(skRaw) ? skRaw[0] : skRaw;
    const paketRel = terakhir.paket_tryout as unknown as { nama?: string } | { nama?: string }[] | null;
    const namaPaket = Array.isArray(paketRel) ? paketRel[0]?.nama : paketRel?.nama;
    if (sk) {
      tryoutTerakhir = {
        attempt_id: terakhir.id,
        paket: namaPaket ?? "Tryout SKD",
        attempt_ke: terakhir.attempt_ke,
        total: sk.total,
        skor_twk: sk.skor_twk,
        skor_tiu: sk.skor_tiu,
        skor_tkp: sk.skor_tkp,
        lulus: sk.lulus_ambang,
        ambang: {
          TWK: sk.detail?.subtes?.TWK?.ambang ?? AMBANG_DEFAULT.TWK,
          TIU: sk.detail?.subtes?.TIU?.ambang ?? AMBANG_DEFAULT.TIU,
          TKP: sk.detail?.subtes?.TKP?.ambang ?? AMBANG_DEFAULT.TKP,
        },
      };
    }
  }

  return {
    streak,
    aktifHariIni,
    soalHariIni,
    targetHarian,
    tier: kuota.tier,
    tryoutBerjalan,
    tryoutTerakhir,
    rekomendasi: pilihRekomendasi(progresTopik),
    jumlahSoalSalah,
    jumlahBookmark: jumlahBookmark ?? 0,
  };
});

export async function skorTerbaikPerPaket(uid: string): Promise<Record<string, { total: number; lulus: boolean }>> {
  const db = admin();
  const { data } = await db
    .from("attempt")
    .select("paket_id, skor_attempt(total, lulus_ambang)")
    .eq("user_id", uid)
    .in("status", ["selesai", "waktu_habis"]);

  const hasil: Record<string, { total: number; lulus: boolean }> = {};
  for (const row of data ?? []) {
    const skRaw = row.skor_attempt as unknown as { total: number; lulus_ambang: boolean } | Array<{ total: number; lulus_ambang: boolean }> | null;
    const sk = Array.isArray(skRaw) ? skRaw[0] : skRaw;
    if (!sk) continue;
    const cur = hasil[row.paket_id];
    if (!cur || sk.total > cur.total || (sk.lulus_ambang && !cur.lulus)) {
      hasil[row.paket_id] = { total: sk.total, lulus: sk.lulus_ambang };
    }
  }
  return hasil;
}

export async function persentilAttempt(attemptId: string): Promise<number | null> {
  const db = admin();
  const { data: att } = await db
    .from("attempt")
    .select("paket_id, skor_attempt(total)")
    .eq("id", attemptId)
    .maybeSingle();
  if (!att) return null;
  const skRaw = att.skor_attempt as unknown as { total: number } | Array<{ total: number }> | null;
  const sk = Array.isArray(skRaw) ? skRaw[0] : skRaw;
  if (!sk) return null;

  const { data: lainnya } = await db
    .from("attempt")
    .select("skor_attempt(total)")
    .eq("paket_id", att.paket_id)
    .in("status", ["selesai", "waktu_habis"])
    .limit(500);

  const semuaSkor: number[] = [];
  for (const r of lainnya ?? []) {
    const sRaw = r.skor_attempt as unknown as { total: number } | Array<{ total: number }> | null;
    const s = Array.isArray(sRaw) ? sRaw[0] : sRaw;
    if (s && typeof s.total === "number") semuaSkor.push(s.total);
  }
  return hitungPersentil(sk.total, semuaSkor);
}

export async function daftarBookmarkIds(uid: string): Promise<string[]> {
  const { data } = await admin().from("bookmark_soal").select("soal_id").eq("user_id", uid);
  return (data ?? []).map((r) => r.soal_id);
}

async function muatSoalDenganOpsi(uid: string, soalIds: string[]): Promise<SoalLatihan[]> {
  if (soalIds.length === 0) return [];
  const db = admin();
  const [{ data: soalRows }, { data: opsiRows }] = await Promise.all([
    db.from("soal").select("id, teks, gambar_url").in("id", soalIds).eq("status", "terbit"),
    db.from("opsi_jawaban").select("id, soal_id, label, teks").in("soal_id", soalIds).order("label"),
  ]);
  const opsiMap = new Map<string, { id: string; label: string; teks: string }[]>();
  for (const o of opsiRows ?? []) {
    const list = opsiMap.get(o.soal_id) ?? [];
    list.push({ id: o.id, label: o.label, teks: o.teks });
    opsiMap.set(o.soal_id, list);
  }
  const soalMap = new Map((soalRows ?? []).map((s) => [s.id, s]));
  const hasil: SoalLatihan[] = [];
  for (const id of soalIds) {
    const s = soalMap.get(id);
    const opsi = opsiMap.get(id);
    if (s && opsi && opsi.length > 0) {
      hasil.push({ soal_id: s.id, teks: s.teks, gambar_url: s.gambar_url, opsi });
    }
  }
  if (hasil.length > 0) {
    // Catat ke soal_disajikan agar RPC jawab_latihan memvalidasi soal yang disajikan lewat mode khusus
    await db.from("soal_disajikan").insert(hasil.map((s) => ({ user_id: uid, soal_id: s.soal_id })));
  }
  return hasil;
}

/**
 * Mengambil soal untuk mode latihan khusus:
 * - "harian": 5 soal campuran (2 TWK, 2 TIU, 1 TKP) yang diprioritaskan belum dijawab hari ini.
 * - "salah": maksimal 10 soal yang terakhir kali dijawab salah (atau TKP <= 3).
 * - "tersimpan": maksimal 10 soal yang dibookmark oleh user.
 */
export async function ambilSoalKhusus(uid: string, mode: "harian" | "salah" | "tersimpan"): Promise<SoalLatihan[]> {
  const db = admin();
  if (mode === "tersimpan") {
    const { data } = await db
      .from("bookmark_soal")
      .select("soal_id")
      .eq("user_id", uid)
      .order("dibuat_at", { ascending: false })
      .limit(10);
    return muatSoalDenganOpsi(uid, (data ?? []).map((r) => r.soal_id));
  }

  if (mode === "salah") {
    const { data } = await db
      .from("jawaban_latihan")
      .select("soal_id, benar, skor")
      .eq("user_id", uid)
      .order("dijawab_at", { ascending: false })
      .limit(400);
    const sudahCek = new Set<string>();
    const idsSalah: string[] = [];
    for (const r of data ?? []) {
      if (sudahCek.has(r.soal_id)) continue;
      sudahCek.add(r.soal_id);
      const salah = r.benar === false || (r.benar === null && typeof r.skor === "number" && r.skor <= 3);
      if (salah) idsSalah.push(r.soal_id);
      if (idsSalah.length >= 10) break;
    }
    return muatSoalDenganOpsi(uid, idsSalah);
  }

  // mode === "harian": 2 TWK + 2 TIU + 1 TKP
  const hariIni = tanggalHariIniWib();
  const [{ data: sudahHariIni }, { data: semuaSoal }] = await Promise.all([
    db.from("jawaban_latihan").select("soal_id").eq("user_id", uid).eq("tanggal", hariIni),
    db.from("soal").select("id, sub_topik!inner(subtes_kode)").eq("status", "terbit").limit(300),
  ]);
  const skip = new Set((sudahHariIni ?? []).map((r) => r.soal_id));
  const perSubtes: Record<string, string[]> = { TWK: [], TIU: [], TKP: [] };
  for (const s of semuaSoal ?? []) {
    if (skip.has(s.id)) continue;
    const st = s.sub_topik as unknown as { subtes_kode: string } | Array<{ subtes_kode: string }>;
    const kode = Array.isArray(st) ? st[0]?.subtes_kode : st?.subtes_kode;
    if (kode && perSubtes[kode]) perSubtes[kode].push(s.id);
  }
  const acak = (arr: string[], n: number) => {
    const salin = [...arr];
    for (let i = salin.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [salin[i], salin[j]] = [salin[j], salin[i]];
    }
    return salin.slice(0, n);
  };
  const pilihan = [...acak(perSubtes.TWK, 2), ...acak(perSubtes.TIU, 2), ...acak(perSubtes.TKP, 1)];
  return muatSoalDenganOpsi(uid, pilihan);
}

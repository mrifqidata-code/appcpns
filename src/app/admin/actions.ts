"use server";
import { redirect } from "next/navigation";
import { aktor, coba } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { admin } from "@/lib/supabase/admin";
import { barisSoal, parseCsv } from "@/lib/csv";
import { validasiJenisFormasi } from "@/lib/profil";

const teks = (f: FormData, k: string) => String(f.get(k) ?? "");
const angka = (f: FormData, k: string) => (teks(f, k).trim() === "" ? null : Number(teks(f, k)));

export async function simpanSoalAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const id = teks(f, "id") || null;
  const ajukan = teks(f, "aksi") === "ajukan";
  const opsi = ["A", "B", "C", "D", "E"].map((l) => ({ label: l, teks: teks(f, `opsi_${l}`), benar: teks(f, "kunci") === l, skor: teks(f, `skor_${l}`) || null }));
  const box = { id };
  await coba(id ? `/admin/soal/${id}` : "/admin/soal/baru", async () => {
    box.id = await rpc<string>("cms_simpan_soal", { uid, p_id: id, p_sub_topik: teks(f, "sub_topik"), p_teks: teks(f, "teks"), p_kesulitan: angka(f, "kesulitan"),
      p_sumber: teks(f, "sumber"), p_opsi: opsi, p_pembahasan: teks(f, "pembahasan"), p_rujukan: teks(f, "rujukan") });
  });
  if (ajukan) await coba(`/admin/soal/${box.id}`, async () => { await rpc("cms_ajukan_soal", { uid, p_soal: box.id }); });
  redirect(ajukan ? "/admin/soal?ok=diajukan" : `/admin/soal/${box.id}?ok=tersimpan`);
}

export async function ajukanSemuaAksi() {
  const { uid } = await aktor("editor_konten");
  const box = { n: 0 };
  await coba("/admin/soal", async () => { box.n = await rpc<number>("cms_ajukan_semua", { uid }); });
  redirect(`/admin/soal?ok=${box.n}+soal+diajukan`);
}

export async function setujuiMassalAksi(f: FormData) {
  const { uid } = await aktor("reviewer");
  const ids = f.getAll("id").map(String);
  const box = { n: 0 };
  await coba("/admin/review", async () => { box.n = await rpc<number>("cms_setujui_massal", { uid, p_ids: ids }); });
  redirect(`/admin/review?ok=${box.n}+soal+disetujui`);
}

export async function reviewAksi(f: FormData) {
  const { uid } = await aktor("reviewer");
  const id = teks(f, "id");
  await coba(`/admin/soal/${id}`, async () => {
    await rpc("cms_review", { uid, p_soal: id, p_tahap: Number(teks(f, "tahap")), p_keputusan: teks(f, "keputusan"), p_catatan: teks(f, "catatan") });
  });
  redirect("/admin/review?ok=tersimpan");
}

export async function tinjauLaporanAksi(f: FormData) {
  const { uid } = await aktor("reviewer");
  const id = teks(f, "id");
  await coba(`/admin/soal/${id}`, async () => { await rpc("cms_tinjau_laporan", { uid, p_soal: id, p_valid: teks(f, "valid") === "ya" }); });
  redirect("/admin/soal?ok=ditinjau");
}

export async function buatKonfigurasiAksi(f: FormData) {
  const { uid } = await aktor("super_admin");
  const box = { id: "" };
  await coba("/admin/konfigurasi", async () => { box.id = await rpc<string>("cms_buat_konfigurasi", { uid, p_dari: teks(f, "dari") || null }); });
  redirect(`/admin/konfigurasi/${box.id}`);
}

export async function simpanKonfigurasiAksi(f: FormData) {
  const { uid } = await aktor("super_admin");
  const id = teks(f, "id");
  const aksi = teks(f, "aksi");
  const kembali = `/admin/konfigurasi/${id}`;
  if (aksi === "hapus") {
    await coba(kembali, async () => { await rpc("cms_hapus_draf_konfigurasi", { uid, p_id: id }); });
    redirect("/admin/konfigurasi");
  }
  const kodeSubtes = teks(f, "subtes").split(",").filter(Boolean);
  const kodeFormasi = teks(f, "formasi").split(",").filter(Boolean);
  const mulai = teks(f, "berlaku_mulai");
  const data = {
    durasi_menit: angka(f, "durasi_menit"), durasi_menit_akses: angka(f, "durasi_menit_akses"), perlu_verifikasi: f.get("perlu_verifikasi") === "on",
    sumber: teks(f, "sumber"), catatan: teks(f, "catatan"), berlaku_mulai: mulai ? `${mulai}:00+07:00` : "", // input diisi dalam WIB
    subtes: kodeSubtes.map((k) => ({ subtes_kode: k, jumlah_soal: angka(f, `jumlah_${k}`), mode_skor: teks(f, `mode_${k}`), bobot_benar: angka(f, `benar_${k}`), bobot_salah: angka(f, `salah_${k}`), bobot_kosong: angka(f, `kosong_${k}`) })),
    ambang: kodeFormasi.flatMap((fm) => kodeSubtes.filter((k) => teks(f, `amb_${fm}_${k}`) !== "").map((k) => ({ jenis_formasi: fm, subtes_kode: k, nilai: angka(f, `amb_${fm}_${k}`) }))),
  };
  await coba(kembali, async () => {
    await rpc("cms_simpan_konfigurasi", { uid, p_id: id, p_data: data });
    if (aksi === "aktifkan") await rpc("cms_aktifkan_konfigurasi", { uid, p_id: id });
  });
  redirect(aksi === "aktifkan" ? "/admin/konfigurasi?ok=aktif" : `${kembali}?ok=tersimpan`);
}

export async function buatPaketAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const box = { id: "" };
  await coba("/admin/paket", async () => { box.id = await rpc<string>("cms_buat_paket", { uid, p_nama: teks(f, "nama"), p_min_tier: teks(f, "min_tier") }); });
  redirect(`/admin/paket/${box.id}`);
}

export async function simpanPaketAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const id = teks(f, "id");
  const buka = teks(f, "jadwal_buka");
  const tutup = teks(f, "jadwal_tutup");
  await coba(`/admin/paket/${id}`, async () => {
    // input diisi dalam WIB
    await rpc("cms_simpan_paket", { uid, p_id: id, p_nama: teks(f, "nama"), p_min_tier: teks(f, "min_tier"), p_buka: buka ? `${buka}:00+07:00` : null, p_tutup: tutup ? `${tutup}:00+07:00` : null, p_status: teks(f, "aksi") });
  });
  redirect(`/admin/paket/${id}?ok=tersimpan`);
}

const MAKS_GAMBAR = 2 * 1024 * 1024;
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// Jenis gambar ditentukan dari isi file (bukan dari nama atau tipe kiriman klien). SVG sengaja tidak diizinkan.
function jenisGambar(b: Uint8Array): { ext: string; type: string } | null {
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { ext: "png", type: "image/png" };
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { ext: "jpg", type: "image/jpeg" };
  if (String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") return { ext: "webp", type: "image/webp" };
  return null;
}

export async function unggahGambarAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const id = teks(f, "id");
  const kembali = UUID_RE.test(id) ? `/admin/soal/${id}` : "/admin/soal";
  const file = f.get("gambar");
  await coba(kembali, async () => {
    if (!UUID_RE.test(id)) throw new Error("ID soal tidak valid.");
    if (!(file instanceof File) || file.size === 0) throw new Error("Pilih file gambar dulu.");
    if (file.size > MAKS_GAMBAR) throw new Error("Gambar lebih dari 2 MB.");
    const isi = new Uint8Array(await file.arrayBuffer());
    const jenis = jenisGambar(isi);
    if (!jenis) throw new Error("Format harus PNG, JPG, atau WebP.");
    const path = `${id}/${crypto.randomUUID()}.${jenis.ext}`;
    const db = admin();
    const { error } = await db.storage.from("soal-gambar").upload(path, isi, { contentType: jenis.type });
    if (error) throw new Error("Unggah gagal. Pastikan wadah soal-gambar sudah dibuat di Supabase.");
    try {
      // shortcut: file gambar lama tidak dihapus dari wadah, hapus manual bila wadah mulai penuh.
      await rpc("cms_set_gambar", { uid, p_soal: id, p_url: db.storage.from("soal-gambar").getPublicUrl(path).data.publicUrl });
    } catch (e) {
      await db.storage.from("soal-gambar").remove([path]);
      throw e;
    }
  });
  redirect(`${kembali}?ok=gambar`);
}

export async function hapusGambarAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const id = teks(f, "id");
  await coba(`/admin/soal/${id}`, async () => { await rpc("cms_set_gambar", { uid, p_soal: id, p_url: "" }); });
  redirect(`/admin/soal/${id}?ok=gambar`);
}

export async function imporSoalAksi(f: FormData) {
  const { uid } = await aktor("editor_konten");
  const file = f.get("csv");
  const box = { masuk: 0, gagal: [] as string[] };
  await coba("/admin/soal/impor", async () => {
    if (!(file instanceof File) || file.size === 0) throw new Error("Pilih file CSV dulu.");
    if (file.size > MAKS_GAMBAR) throw new Error("File CSV lebih dari 2 MB.");
    const { baris, galat } = barisSoal(parseCsv(await file.text()));
    if (galat) throw new Error(galat);
    const hasil = await rpc<{ baris: number; ok: boolean; galat?: string }[]>("cms_impor_soal", { uid, p_baris: baris });
    box.masuk = hasil.filter((h) => h.ok).length;
    box.gagal = hasil.filter((h) => !h.ok).map((h) => `baris ${h.baris + 1}: ${h.galat}`); // +1: baris 1 adalah judul kolom
  });
  const g = box.gagal.slice(0, 20).join("; ") + (box.gagal.length > 20 ? `; dan ${box.gagal.length - 20} lainnya` : "");
  redirect(`/admin/soal/impor?masuk=${box.masuk}&gagal=${box.gagal.length}${g ? `&rinci=${encodeURIComponent(g)}` : ""}`);
}

export async function tambahJenisFormasiAksi(f: FormData) {
  await aktor("super_admin");
  const kode = teks(f, "kode").trim(), nama = teks(f, "nama").trim();
  await coba("/admin/konfigurasi", async () => {
    const g = validasiJenisFormasi(kode, nama);
    if (g) throw new Error(g);
    const { error } = await admin().from("jenis_formasi").insert({ kode, nama });
    if (error) throw new Error(error.code === "23505" ? "Kode itu sudah ada." : "Gagal menambah jenis formasi.");
  });
  redirect("/admin/konfigurasi?ok=Jenis+formasi+ditambah.+Buat+versi+konfigurasi+baru+untuk+mengisi+ambang+batasnya.");
}

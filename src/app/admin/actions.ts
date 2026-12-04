"use server";
import { redirect } from "next/navigation";
import { aktor, coba } from "@/lib/cms";
import { rpc } from "@/lib/tryout";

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
  const { uid } = await aktor();
  const box = { id: "" };
  await coba("/admin/konfigurasi", async () => { box.id = await rpc<string>("cms_buat_konfigurasi", { uid, p_dari: teks(f, "dari") || null }); });
  redirect(`/admin/konfigurasi/${box.id}`);
}

export async function simpanKonfigurasiAksi(f: FormData) {
  const { uid } = await aktor();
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

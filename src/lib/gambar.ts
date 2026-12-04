// shortcut: gambar pilihan jawaban disimpan sebagai teks "img:<alamat>" di kolom teks opsi, pindah ke kolom gambar_url sendiri bila editor perlu mengunggahnya lewat CMS.
// Hanya dua asal yang dirender sebagai gambar: berkas statis /soal/ milik aplikasi dan wadah publik soal-gambar di Supabase. Selain itu tampil sebagai teks biasa.
const AMAN = /^(\/soal\/[\w\-/.]+\.(svg|png|jpe?g|webp)|https:\/\/[\w-]+\.supabase\.co\/storage\/v1\/object\/public\/soal-gambar\/[\w\-/.]+)$/;

export function gambarOpsi(teks: string): string | null {
  if (!teks.startsWith("img:")) return null;
  const alamat = teks.slice(4).trim();
  return AMAN.test(alamat) && !alamat.includes("..") ? alamat : null;
}

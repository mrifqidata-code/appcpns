import type { Metadata } from "next";
import Link from "next/link";
import HeaderHalaman from "@/app/HeaderHalaman";

export const metadata: Metadata = {
  title: "Penghapusan Akun & Data · KisiCPNS",
  description: "Panduan permintaan penghapusan akun dan data pribadi pengguna KisiCPNS.",
};

export default function HapusAkun() {
  return (
    <main>
      <HeaderHalaman judul="Penghapusan Akun & Data" eyebrow="KisiCPNS" />
      <div className="kartu">
        <p className="muted">
          Sesuai kebijakan privasi KisiCPNS dan persyaratan keamanan data Google Play, kamu dapat meminta penghapusan akun beserta data pribadimu kapan saja.
        </p>

        <h2>Cara mengajukan penghapusan akun</h2>
        <p className="muted">
          Kirim email dari alamat email yang terdaftar di KisiCPNS ke <b>mrifqidata@gmail.com</b> dengan subjek: <b>Hapus Akun KisiCPNS</b>. Sertakan email atau nomor HP yang digunakan saat mendaftar.
        </p>

        <h2>Data yang akan dihapus</h2>
        <ul className="muted">
          <li>Data akun autentikasi (email / nomor HP) dan profil target formasi.</li>
          <li>Riwayat latihan soal, soal tersimpan (bookmark), dan riwayat hasil tryout SKD.</li>
        </ul>

        <h2>Data yang disimpan sementara (kewajiban hukum/keuangan)</h2>
        <p className="muted">
          Catatan transaksi pembayaran (jika pernah berlangganan) disimpan secara terbatas sesuai ketentuan pencatatan keuangan dan tidak lagi terhubung ke akun aktif setelah penghapusan diproses.
        </p>

        <h2>Waktu pemrosesan</h2>
        <p className="muted">
          Permintaan penghapusan akun diproses maksimal <b>7 hari kerja</b> sejak verifikasi kepemilikan akun diterima, dan kamu akan menerima email konfirmasi setelah selesai.
        </p>

        <div className="baris-aksi" style={{ marginTop: 8 }}>
          <Link className="tautan" href="/privasi">Kebijakan Privasi</Link>
          <Link className="tautan" href="/syarat">Syarat Layanan</Link>
        </div>
      </div>
    </main>
  );
}

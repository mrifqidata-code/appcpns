import HeaderHalaman from "@/app/HeaderHalaman";

export const metadata = { title: "Syarat Layanan · KisiCPNS" };

export default function Syarat() {
  return (
    <main>
      <HeaderHalaman judul="Syarat Layanan" />
      <p className="muted">Berlaku sejak 4 Desember 2026.</p>

      <h2>Tentang KisiCPNS</h2>
      <p>KisiCPNS adalah aplikasi latihan SKD CPNS. Kami tidak berafiliasi dengan BKN, KemenPAN-RB, atau instansi pemerintah mana pun.</p>

      <h2>Soal dan hasil</h2>
      <p>Soal latihan dan tryout disusun sebagai bahan belajar dan bisa berbeda dari soal resmi. Skor di aplikasi ini adalah perkiraan dan tidak menjamin kelulusan. Ambang batas dan aturan ujian mengikuti konfigurasi yang kami perbarui sesuai pengumuman resmi.</p>

      <h2>Akun</h2>
      <p>Kamu bertanggung jawab atas akunmu. Satu akun dipakai satu orang. Jangan membagikan akses berbayar atau menyalin soal untuk dijual ulang.</p>

      <h2>Pembayaran</h2>
      <p>Paket berbayar dibayar lewat Midtrans dan aktif setelah pembayaran terkonfirmasi, selama masa yang tertera pada paket. Kalau pembayaran sudah berhasil tetapi paket belum aktif, hubungi kami dengan bukti pembayaran.</p>

      <h2>Perubahan layanan</h2>
      <p>Fitur, paket, dan harga bisa berubah. Perubahan syarat ini diumumkan di halaman ini.</p>

      <p><a href="/privasi">Kebijakan Privasi</a></p>
    </main>
  );
}

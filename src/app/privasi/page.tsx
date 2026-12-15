import HeaderHalaman from "@/app/HeaderHalaman";

export const metadata = { title: "Kebijakan Privasi · KisiCPNS" };

export default function Privasi() {
  return (
    <main>
      <HeaderHalaman judul="Kebijakan Privasi" />
      <p className="muted">Berlaku sejak 4 Desember 2026.</p>

      <h2>Data yang kami simpan</h2>
      <ul>
        <li>Email dan nama dari akun Google atau email yang kamu pakai untuk masuk.</li>
        <li>Target formasi, jenjang, dan tanggal ujian yang kamu isi di profil.</li>
        <li>Jawaban latihan dan tryout, skor, dan riwayat pengerjaan.</li>
        <li>Riwayat transaksi dan status langganan. Data kartu atau rekening kamu diproses Midtrans dan tidak kami simpan.</li>
      </ul>

      <h2>Kegunaan data</h2>
      <p>Untuk menampilkan latihan, menghitung skor dan analitik, mengatur kuota dan paket, serta memproses pembayaran. Kami tidak menjual datamu.</p>

      <h2>Pihak yang memproses data</h2>
      <p>Google (login), Supabase (basis data), Vercel (hosting), dan Midtrans (pembayaran). Masing-masing punya kebijakan privasi sendiri.</p>

      <h2>Hak kamu</h2>
      <p>Kamu bisa meminta salinan, perbaikan, atau penghapusan datamu. Permintaan penghapusan akun menghapus profil dan riwayat pengerjaan. Catatan transaksi bisa kami simpan sebatas yang diwajibkan aturan keuangan.</p>

      <h2>Perubahan</h2>
      <p>Perubahan kebijakan ini diumumkan di halaman ini.</p>

      <p><a href="/syarat">Syarat Layanan</a></p>
    </main>
  );
}

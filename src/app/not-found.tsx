import Link from "next/link";

export default function NotFound() {
  return (
    <main>
      <div className="kartu">
        <span className="lencana netral" style={{ alignSelf: "flex-start" }}>404</span>
        <h1 style={{ margin: 0 }}>Halaman tidak ditemukan</h1>
        <p className="muted" style={{ margin: 0 }}>
          Tautan yang kamu buka mungkin sudah dipindahkan atau alamatnya keliru.
        </p>
        <div className="kolom" style={{ marginBottom: 0, marginTop: 4 }}>
          <Link className="tombol utama" href="/">Kembali ke Beranda</Link>
          <Link className="tombol" href="/latihan">Buka daftar latihan</Link>
        </div>
      </div>
    </main>
  );
}

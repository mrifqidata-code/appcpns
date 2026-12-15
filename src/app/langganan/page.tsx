import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Langganan, type Transaksi } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import { bayarAksi } from "./actions";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const MANFAAT = {
  premium: ["Latihan soal tanpa batas harian", "Pembahasan lengkap semua soal", "Tryout paket Premium, bisa diulang"],
  pro: ["Semua fitur Premium", "Tryout paket Pro", "Analitik: tren skor dan sub-topik terlemah"],
} as const;

const STATUS_TRX: Record<string, string> = { menunggu: "Menunggu pembayaran", berhasil: "Berhasil", gagal: "Gagal", kedaluwarsa: "Kedaluwarsa", refund: "Dikembalikan" };
const wib = (t: string) => new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

const PESAN: Record<string, string> = {
  pembayaran_belum_dikonfigurasi: "Pembayaran belum aktif. Coba lagi nanti.",
  paket_musim_belum_dibuka: "Paket musim belum dibuka.",
  paket_tidak_tersedia: "Paket tidak tersedia.",
};

async function Isi({ searchParams }: PageProps<"/langganan">) {
  const { status, galat } = await searchParams;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [l, trx] = await Promise.all([
    rpc<Langganan>("daftar_langganan", { uid: user.id }),
    rpc<Transaksi[]>("riwayat_transaksi", { uid: user.id, n: 10 }),
  ]);
  return (
    <main>
      <HeaderHalaman judul="Langganan" />
      {status === "selesai" && <p className="info" role="status" style={{ marginBottom: 12 }}>Pembayaran diterima gateway. Paket aktif otomatis setelah konfirmasi, biasanya beberapa detik. Muat ulang halaman ini bila belum berubah.</p>}
      {typeof galat === "string" && <p role="alert" className="galat" style={{ marginBottom: 12 }}>{PESAN[galat] ?? "Pembayaran gagal dibuat. Coba lagi."}</p>}
      <p className="muted" style={{ marginBottom: 16 }}>
        Paket aktif: <b style={{ textTransform: "capitalize" }}>{l.tier}</b>{l.berakhir ? `, sampai ${new Date(l.berakhir).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })}` : ""}
      </p>
      <div className="kolom">
        {(["premium", "pro"] as const).map((t) => {
          const aktif = l.tier === t;
          const rekomendasi = l.tier === "gratis" && t === "pro";
          return (
            <section key={t} className={`kartu${aktif ? " aktif" : ""}`}>
              <div className="baris-aksi">
                <h2 style={{ textTransform: "capitalize", margin: 0 }}>{t}</h2>
                {aktif && <span className="lencana sukses">Paket aktif</span>}
                {rekomendasi && <span className="lencana brand">Rekomendasi</span>}
              </div>
              <ul>{MANFAAT[t].map((m) => <li key={m}>{m}</li>)}</ul>
              {l.paket.filter((p) => p.tier === t).map((p) => (
                <form key={p.id} action={bayarAksi.bind(null, p.id)} className="baris">
                  <span>{p.durasi === "bulan" ? `${p.durasi_hari ?? 30} hari` : "Sampai musim SKD"}{p.durasi === "musim" && p.berakhir_pada ? ` (${new Date(p.berakhir_pada).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })})` : ""}</span>
                  {p.durasi === "musim" && !p.berakhir_pada
                    ? <span className="muted">Belum dibuka</span>
                    : <button className="tombol utama ringkas">{rupiah(p.harga)}</button>}
                </form>
              ))}
              {aktif && <p className="muted">Paket kamu sekarang. Beli lagi untuk memperpanjang.</p>}
            </section>
          );
        })}
      </div>
      {trx.length > 0 && (
        <section className="kolom">
          <h2>Riwayat pembayaran</h2>
          {trx.map((t) => (
            <div key={t.id} className="baris baris-tumpuk">
              <strong style={{ textTransform: "capitalize" }}>{t.tier} · {t.durasi === "bulan" ? `${t.durasi_hari ?? 30} hari` : "Sampai musim SKD"} · {rupiah(t.nominal)}</strong>
              <span className="muted">{STATUS_TRX[t.status]} · {wib(t.dibayar ?? t.dibuat)}{t.metode ? ` · ${t.metode}` : ""}</span>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}

export default function Langganan(props: PageProps<"/langganan">) {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>;
}

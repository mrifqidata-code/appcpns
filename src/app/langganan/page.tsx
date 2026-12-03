import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Langganan } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { bayarAksi } from "./actions";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const MANFAAT = {
  premium: ["Latihan soal tanpa batas harian", "Pembahasan lengkap semua soal", "Tryout paket Premium, bisa diulang"],
  pro: ["Semua fitur Premium", "Tryout paket Pro", "Analitik: tren skor dan sub-topik terlemah"],
} as const;

const PESAN: Record<string, string> = {
  pembayaran_belum_dikonfigurasi: "Pembayaran belum aktif. Coba lagi nanti.",
  paket_musim_belum_dibuka: "Paket musim belum dibuka.",
  paket_tidak_tersedia: "Paket tidak tersedia.",
};

async function Isi({ searchParams }: PageProps<"/langganan">) {
  const { status, galat } = await searchParams;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const l = await rpc<Langganan>("daftar_langganan", { uid: user.id });
  return (
    <main>
      <h1>Paket</h1>
      {status === "selesai" && <p className="info" role="status">Pembayaran diterima gateway. Paket aktif otomatis setelah konfirmasi, biasanya beberapa detik. Muat ulang halaman ini bila belum berubah.</p>}
      {typeof galat === "string" && <p role="alert" className="galat">{PESAN[galat] ?? "Pembayaran gagal dibuat. Coba lagi."}</p>}
      <p className="muted">
        Paket aktif: <b>{l.tier}</b>{l.berakhir ? `, sampai ${new Date(l.berakhir).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })}` : ""}
      </p>
      {(["premium", "pro"] as const).map((t) => (
        <section key={t} className="kartu">
          <h2 style={{ textTransform: "capitalize" }}>{t}</h2>
          <ul>{MANFAAT[t].map((m) => <li key={m}>{m}</li>)}</ul>
          {l.paket.filter((p) => p.tier === t).map((p) => (
            <form key={p.id} action={bayarAksi.bind(null, p.id)} className="baris">
              <span>{p.durasi === "bulan" ? `${p.durasi_hari ?? 30} hari` : "Sampai musim SKD"}{p.durasi === "musim" && p.berakhir_pada ? ` (${new Date(p.berakhir_pada).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })})` : ""}</span>
              {p.durasi === "musim" && !p.berakhir_pada
                ? <span className="muted">Belum dibuka</span>
                : <button className="tombol utama" style={{ width: "auto", padding: "0 16px" }}>{rupiah(p.harga)}</button>}
            </form>
          ))}
          {l.tier === t && <p className="muted">Paket kamu sekarang. Beli lagi untuk memperpanjang.</p>}
        </section>
      ))}
      <Link className="tombol" href="/">Kembali</Link>
    </main>
  );
}

export default function Langganan(props: PageProps<"/langganan">) {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>;
}

import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type Langganan } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const MANFAAT = {
  premium: ["Latihan soal tanpa batas harian", "Pembahasan lengkap semua soal", "Tryout paket Premium, bisa diulang"],
  pro: ["Semua fitur Premium", "Tryout paket Pro", "Analitik: tren skor dan sub-topik terlemah"],
} as const;

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const l = await rpc<Langganan>("daftar_langganan", { uid: user.id });
  return (
    <main>
      <h1>Paket</h1>
      <p className="muted">
        Paket aktif: <b>{l.tier}</b>{l.berakhir ? `, sampai ${new Date(l.berakhir).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })}` : ""}
      </p>
      {(["premium", "pro"] as const).map((t) => (
        <section key={t} className="kartu">
          <h2 style={{ textTransform: "capitalize" }}>{t}</h2>
          <ul>{MANFAAT[t].map((m) => <li key={m}>{m}</li>)}</ul>
          {l.paket.filter((p) => p.tier === t).map((p) => (
            <div key={p.id} className="baris">
              <span>{p.durasi === "bulan" ? `${p.durasi_hari ?? 30} hari` : "Sampai musim SKD"}{p.durasi === "musim" && p.berakhir_pada ? ` (${new Date(p.berakhir_pada).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })})` : ""}</span>
              <b>{rupiah(p.harga)}</b>
            </div>
          ))}
          {l.tier === t ? <div className="tombol mati" role="note">Paket kamu sekarang</div> : <div className="tombol mati" role="note">Pembayaran segera hadir</div>}
        </section>
      ))}
      <Link className="tombol" href="/">Kembali</Link>
    </main>
  );
}

export default function Langganan() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

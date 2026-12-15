import { Suspense } from "react";
import Link from "next/link";
import { hitungHariKe } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";
import { keluarAksi } from "./masuk/actions";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) {
    return (
      <main>
        <div className="kartu">
          <h1 style={{ color: "var(--brand)", marginBottom: 4 }}>KisiCPNS</h1>
          <p className="muted">Tahu persis berapa poin lagi ke ambang batas SKD, dan latihan apa yang menutupnya.</p>
          <Link className="tombol utama" href="/masuk">Masuk atau daftar</Link>
        </div>
        <p className="catatan-hukum">
          <Link href="/syarat">Syarat Layanan</Link> · <Link href="/privasi">Kebijakan Privasi</Link>
        </p>
      </main>
    );
  }
  const { data: p } = await admin().from("profil").select("nama, formasi_incaran, tanggal_ujian_target").eq("user_id", user.id).maybeSingle();
  const peran = await rpc<string[]>("peran_saya", { uid: user.id });
  const hari = p?.tanggal_ujian_target ? hitungHariKe(p.tanggal_ujian_target) : null;
  const identitas = user.email ?? user.phone ?? "";
  return (
    <main>
      <header className="header-halaman">
        <p className="eyebrow">KisiCPNS</p>
        <h1>Hai, {p?.nama ?? "peserta"}</h1>
        {p?.formasi_incaran ? (
          <div className="baris-aksi" style={{ justifyContent: "flex-start", gap: 8 }}>
            {hari !== null && (
              <span className={`lencana ${hari >= 0 ? "brand" : "peringatan"}`}>
                {hari >= 0 ? `H-${hari} SKD` : "Tanggal target lewat"}
              </span>
            )}
            <span className="muted">{p.formasi_incaran}</span>
          </div>
        ) : (
          <p className="muted">Lengkapi target formasi dan tanggal ujianmu untuk mulai terarah.</p>
        )}
      </header>
      <nav className="kolom" aria-label="Menu utama">
        <Link className="tombol utama" href="/latihan">Mulai latihan</Link>
        <Link className="tombol" href="/tryout">Tryout SKD</Link>
        <Link className="tombol" href="/analitik">Analitik</Link>
        <Link className="tombol" href="/langganan">Langganan</Link>
        <Link className="tombol" href="/profil">{p?.nama ? "Ubah target & akun" : "Lengkapi profil"}</Link>
        {peran.length > 0 && <Link className="tombol gelap" href="/admin">Admin</Link>}
      </nav>
      <footer className="akun-baris">
        <span className="muted" style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
          {identitas ? `Masuk sebagai ${identitas}` : "Sedang masuk"}
        </span>
        <form action={keluarAksi}>
          <button className="tombol ringkas" type="submit">Keluar</button>
        </form>
      </footer>
    </main>
  );
}

export default function Home() {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi /></Suspense>;
}

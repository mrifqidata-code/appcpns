import { Suspense } from "react";
import Link from "next/link";
import { hitungHariKe } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";
import { ringkasanBeranda } from "@/lib/engagement";
import PratinjauSoal from "./PratinjauSoal";
import DashboardWondr from "./DashboardWondr";
import BottomNav, { SideRail } from "./BottomNav";
import KerangkaMemuat from "./KerangkaMemuat";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) {
    return (
      <>
        <div className="grid-tamu">
          <div className="kartu kartu-hero aktif">
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              <h1 className="sr-only">KisiCPNS</h1>
              <img
                src="/brand/kisicpns-logo.png"
                alt="KisiCPNS"
                className="logo-lockup"
                width={220}
                height={74}
                fetchPriority="high"
              />
              <p className="muted" style={{ margin: 0 }}>Latihan dan Simulasi CAT SKD CPNS</p>
            </div>
            <img
              src="/ilustrasi/hero-cpns.jpg"
              alt="Peserta sedang berlatih simulasi CAT SKD CPNS dengan tenang"
              className="ilustrasi-hero"
              width={640}
              height={480}
              fetchPriority="high"
            />
            <p style={{ margin: 0 }}>
              Tahu persis berapa poin lagi ke ambang batas SKD, dan latihan apa yang paling cepat menutupnya.
            </p>
            <div className="grid-stat">
              <div className="stat-mini">
                <strong>780</strong>
                <span className="muted">Soal terbit</span>
              </div>
              <div className="stat-mini">
                <strong>7 Paket</strong>
                <span className="muted">CAT 110 soal</span>
              </div>
              <div className="stat-mini">
                <strong>3 Subtes</strong>
                <span className="muted">TWK · TIU · TKP</span>
              </div>
            </div>
            <Link className="tombol utama" href="/masuk">Masuk atau daftar gratis</Link>
          </div>

          <PratinjauSoal />
        </div>

        <p className="catatan-hukum">
          <Link href="/syarat">Syarat Layanan</Link> · <Link href="/privasi">Kebijakan Privasi</Link> · <Link href="/hapus-akun">Hapus Akun</Link>
        </p>
      </>
    );
  }

  const [{ data: p }, peran, ringkas] = await Promise.all([
    admin().from("profil").select("nama, formasi_incaran, tanggal_ujian_target").eq("user_id", user.id).maybeSingle(),
    rpc<string[]>("peran_saya", { uid: user.id }),
    ringkasanBeranda(user.id),
  ]);

  const hari = p?.tanggal_ujian_target ? hitungHariKe(p.tanggal_ujian_target) : null;
  const identitas = user.email ?? user.phone ?? "";

  return (
    <>
      <SideRail paksaTampil />
      <DashboardWondr
        nama={p?.nama ?? "peserta"}
        formasi={p?.formasi_incaran ?? null}
        hari={hari}
        identitas={identitas}
        isAdmin={peran.length > 0}
        ringkas={ringkas}
      />
      <BottomNav paksaTampil />
    </>
  );
}

export default function Home() {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat beranda…" />}>
        <Isi />
      </Suspense>
    </main>
  );
}

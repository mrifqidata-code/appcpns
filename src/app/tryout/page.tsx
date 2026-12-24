import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { rpc, type PaketTryout, type Riwayat } from "@/lib/tryout";
import { skorTerbaikPerPaket } from "@/lib/engagement";
import { penggunaSaatIni } from "@/lib/supabase/server";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import DaftarPaket from "./DaftarPaket";

const INFO: Record<string, string> = {
  terkunci: "Paket ini belum terbuka untuk akunmu.",
  belum_buka: "Paket ini belum dibuka.",
  sudah_tutup: "Paket ini sudah ditutup.",
  tidak_tersedia: "Paket tidak tersedia.",
};

async function Isi({ searchParams }: PageProps<"/tryout">) {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const { info } = await searchParams;
  const [paket, riwayat, terbaik] = await Promise.all([
    rpc<PaketTryout[]>("daftar_paket", { uid: user.id }),
    rpc<Riwayat[]>("riwayat_tryout", { uid: user.id, n: 10 }),
    skorTerbaikPerPaket(user.id),
  ]);
  return (
    <>
      <header className="baris-aksi" style={{ marginBottom: 10 }}>
        <h1 style={{ margin: 0 }}>Tryout SKD</h1>
        <nav className="baris-aksi" aria-label="Tautan terkait" style={{ gap: 12 }}>
          <Link href="/langganan" className="tautan" style={{ minHeight: 28 }}>Langganan</Link>
          <Link href="/analitik" className="tautan" style={{ minHeight: 28 }}>Analitik</Link>
        </nav>
      </header>
      {typeof info === "string" && INFO[info] && <p role="alert" className="galat" style={{ marginBottom: 8 }}>{INFO[info]}</p>}
      <DaftarPaket paket={paket} terbaik={terbaik} />
      {riwayat.length > 0 && (
        <section className="kolom">
          <h2>Riwayat</h2>
          {riwayat.map((r) => (
            <Link key={r.attempt_id} href={`/tryout/hasil/${r.attempt_id}`} className="baris">
              <span>{r.paket} #{r.attempt_ke}</span>
              <span className="baris-aksi" style={{ gap: 8 }}>
                <strong>{r.total}</strong>
                <span className={`lencana ${r.lulus ? "sukses" : "bahaya"}`}>{r.lulus ? "Lolos" : "Belum lolos"}</span>
              </span>
            </Link>
          ))}
        </section>
      )}
    </>
  );
}

export default function Tryout(props: PageProps<"/tryout">) {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat paket tryout…" />}>
        <Isi {...props} />
      </Suspense>
    </main>
  );
}

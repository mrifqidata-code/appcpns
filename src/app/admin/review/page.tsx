import Link from "next/link";
import { Suspense } from "react";
import { aktor, type RingkasSoal } from "@/lib/cms";
import { rpc } from "@/lib/tryout";

async function Isi({ searchParams }: PageProps<"/admin/review">) {
  const { uid } = await aktor("reviewer");
  const { ok } = await searchParams;
  const antre = await rpc<RingkasSoal[]>("cms_antrean_review", { uid });
  return (
    <main className="admin">
      <h1>Antrean review</h1>
      {ok && <p className="info" role="status">Review tersimpan.</p>}
      <div className="kolom">
        {antre.length === 0 && <p className="muted">Tidak ada soal menunggu review.</p>}
        {antre.map((s) => (
          <Link key={s.id} href={`/admin/soal/${s.id}`} className="kartu" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="muted">Tahap {s.tahap} · {s.subtes} · {s.sub_topik}</span>
            <span>{s.teks}</span>
          </Link>
        ))}
      </div>
      <Link href="/admin">Kembali</Link>
    </main>
  );
}
export default function Review(props: PageProps<"/admin/review">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

import Link from "next/link";
import { Suspense } from "react";
import { aktor, type RingkasSoal } from "@/lib/cms";
import { rpc } from "@/lib/tryout";
import { ajukanSemuaAksi } from "../actions";

const STATUS = ["draf", "review_1", "review_2", "terbit", "ditolak", "disembunyikan"];

async function Isi({ searchParams }: PageProps<"/admin/soal">) {
  const { uid, peran, superAdmin } = await aktor("editor_konten", "reviewer");
  const { status, ok } = await searchParams;
  const st = typeof status === "string" && STATUS.includes(status) ? status : null;
  const daftar = await rpc<RingkasSoal[]>("cms_daftar_soal", { uid, p_status: st });
  return (
    <main className="admin">
      <h1>Bank soal</h1>
      {ok && <p className="info" role="status">Berhasil: {String(ok)}.</p>}
      <nav style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
        <Link href="/admin/soal">Semua</Link>
        {STATUS.map((s) => <Link key={s} href={`/admin/soal?status=${s}`}>{s}</Link>)}
      </nav>
      {(superAdmin || peran.includes("editor_konten")) && <Link className="tombol utama" href="/admin/soal/baru">Soal baru</Link>}
      {(superAdmin || peran.includes("editor_konten")) && <Link className="tombol" href="/admin/soal/impor">Impor dari CSV</Link>}
      {(superAdmin || peran.includes("editor_konten")) && st === "draf" && daftar.length > 0 && (
        <form action={ajukanSemuaAksi}><button className="tombol">Ajukan semua draf yang lengkap ke review</button></form>
      )}
      <div className="kolom">
        {daftar.length === 0 && <p className="muted">Tidak ada soal.</p>}
        {daftar.map((s) => (
          <Link key={s.id} href={`/admin/soal/${s.id}`} className="kartu" style={{ textDecoration: "none", color: "inherit" }}>
            <span className="muted">{s.subtes} · {s.sub_topik} · {s.status} · v{s.versi}{s.milikku ? " · milikmu" : ""}</span>
            <span>{s.teks}</span>
          </Link>
        ))}
      </div>
      <Link href="/admin">Kembali</Link>
    </main>
  );
}
export default function Soal(props: PageProps<"/admin/soal">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

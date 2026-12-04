import Link from "next/link";
import { Suspense } from "react";
import { aktor, type DetailSoal, type RingkasSoal } from "@/lib/cms";
import { penggunaSaatIni } from "@/lib/supabase/server";
import { rpc } from "@/lib/tryout";
import { setujuiMassalAksi } from "../actions";
import PilihSemua from "./PilihSemua";
import TeksOpsi from "@/app/TeksOpsi";

async function Isi({ searchParams }: PageProps<"/admin/review">) {
  const { uid } = await aktor("reviewer");
  const { ok, galat } = await searchParams;
  const email = (await penggunaSaatIni())?.email;
  const antre = await rpc<RingkasSoal[]>("cms_antrean_review", { uid });
  const detail = await Promise.all(antre.map((s) => rpc<DetailSoal>("cms_detail_soal", { uid, p_soal: s.id })));
  return (
    <main className="admin">
      <h1>Antrean review</h1>
      <p className="muted">Masuk sebagai {email}</p>
      {ok && <p className="info" role="status">{String(ok)}.</p>}
      {galat && <p role="alert" className="galat">{String(galat)}</p>}
      {antre.length === 0 && <p className="muted">Tidak ada soal menunggu review.</p>}
      <form action={setujuiMassalAksi} className="kolom">
        {antre.length > 0 && (
          <>
            <p className="muted">Baca tiap soal, centang yang kunci dan pembahasannya benar, lalu tekan Setujui. Soal yang bermasalah buka lewat tautan Buka untuk ditolak dengan catatan.</p>
            <PilihSemua />
          </>
        )}
        {antre.map((s, i) => {
          const d = detail[i];
          return (
            <div key={s.id} className="kartu">
              <label><input type="checkbox" name="id" value={s.id} /> <span className="muted">Tahap {s.tahap} · {s.subtes} · {s.sub_topik}</span></label>
              <div>{d.teks.split("\n").map((b, n) => <p key={n}>{b}</p>)}</div>
              {d.gambar_url && <img src={d.gambar_url} alt="Gambar soal" className="gambar-soal" />}
              <ul>
                {d.opsi.map((o) => <li key={o.label}><b>{o.label}.</b> <TeksOpsi teks={o.teks} label={o.label} />{o.benar ? " ✔ kunci" : ""}{o.skor !== null ? ` · skor ${o.skor}` : ""}</li>)}
              </ul>
              {d.pembahasan && <p className="muted">Pembahasan: {d.pembahasan.teks}</p>}
              <Link href={`/admin/soal/${s.id}`}>Buka</Link>
            </div>
          );
        })}
        {antre.length > 0 && <button className="tombol utama">Setujui yang dicentang</button>}
      </form>
      <Link href="/admin">Kembali</Link>
    </main>
  );
}
export default function Review(props: PageProps<"/admin/review">) { return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>; }

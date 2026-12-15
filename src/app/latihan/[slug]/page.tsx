import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ambilSoal, kuotaPengguna } from "@/lib/latihan";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import Sesi from "./Sesi";

async function Isi({ params }: PageProps<"/latihan/[slug]">) {
  const { slug } = await params;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const { data: topik } = await admin().from("sub_topik").select("nama, subtes_kode").eq("slug", slug).maybeSingle();
  if (!topik) notFound();
  const kuota = await kuotaPengguna(user.id);
  const awal = kuota.sisa === 0 ? [] : await ambilSoal(user.id, slug).catch(() => []);
  return (
    <main>
      <HeaderHalaman judul={topik.nama} eyebrow={topik.subtes_kode} kembaliHref="/latihan" kembaliLabel="Daftar latihan" />
      <Sesi slug={slug} awal={awal} sisaAwal={kuota.sisa} />
    </main>
  );
}

export default function Halaman(props: PageProps<"/latihan/[slug]">) {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>;
}

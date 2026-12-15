import { Suspense } from "react";
import { redirect } from "next/navigation";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import FormMasuk from "./FormMasuk";
import { masukGoogle } from "./actions";

async function Isi({ searchParams }: PageProps<"/masuk">) {
  if (await penggunaSaatIni()) redirect("/");
  const { galat } = await searchParams;
  return (
    <main>
      <HeaderHalaman judul="Masuk ke KisiCPNS" />
      {galat && <p role="alert" className="galat" style={{ marginBottom: 12 }}>Gagal masuk. Coba lagi.</p>}
      <FormMasuk google={masukGoogle} />
    </main>
  );
}

export default function Masuk(props: PageProps<"/masuk">) {
  return <Suspense fallback={<main><p className="muted">Memuat…</p></main>}><Isi {...props} /></Suspense>;
}

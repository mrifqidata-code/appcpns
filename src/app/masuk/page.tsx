import { Suspense } from "react";
import { redirect } from "next/navigation";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import FormMasuk from "./FormMasuk";
import { masukGoogle } from "./actions";

async function Isi({ searchParams }: PageProps<"/masuk">) {
  if (await penggunaSaatIni()) redirect("/");
  const { galat } = await searchParams;
  return (
    <>
      <HeaderHalaman judul="Masuk ke KisiCPNS" />
      <div className="kartu" style={{ marginBottom: 14 }}>
        <img
          src="/ilustrasi/masuk.jpg"
          alt=""
          aria-hidden="true"
          className="ilustrasi-masuk"
          width={280}
          height={210}
        />
        <div className="logo-baris">
          <img src="/icons/icon-192.png" alt="Logo KisiCPNS" className="logo-ikon" width={44} height={44} />
          <div>
            <strong>Satu akun untuk semua progresmu</strong>
            <p className="muted" style={{ margin: 0 }}>Simpan riwayat latihan, bookmark soal, dan skor tryout.</p>
          </div>
        </div>
      </div>
      {galat && <p role="alert" className="galat" style={{ marginBottom: 12 }}>Gagal masuk. Coba lagi.</p>}
      <FormMasuk google={masukGoogle} />
    </>
  );
}

export default function Masuk(props: PageProps<"/masuk">) {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat halaman masuk" />}>
        <Isi {...props} />
      </Suspense>
    </main>
  );
}

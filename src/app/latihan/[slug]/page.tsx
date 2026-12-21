import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { ambilSoal, kuotaPengguna } from "@/lib/latihan";
import { ambilSoalKhusus, daftarBookmarkIds } from "@/lib/engagement";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import Sesi from "./Sesi";

const MODE_KHUSUS: Record<string, { judul: string; eyebrow: string; kosong: string; gambarKosong?: string }> = {
  harian: {
    judul: "Tantangan Harian",
    eyebrow: "5 SOAL CAMPURAN",
    kosong: "Semua soal tantangan hari ini sudah selesai dikerjakan!",
    gambarKosong: "/ilustrasi/empty-salah.jpg",
  },
  salah: {
    judul: "Ulangi Soal Salah",
    eyebrow: "MODE PERBAIKAN",
    kosong: "Belum ada soal salah yang perlu diulang. Keren!",
    gambarKosong: "/ilustrasi/empty-salah.jpg",
  },
  tersimpan: {
    judul: "Soal Tersimpan",
    eyebrow: "BOOKMARK",
    kosong: "Belum ada soal yang kamu simpan. Tekan tombol Simpan saat latihan.",
    gambarKosong: "/ilustrasi/empty-bookmark.jpg",
  },
};

async function Isi({ params }: PageProps<"/latihan/[slug]">) {
  const { slug } = await params;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");

  const khusus = MODE_KHUSUS[slug];
  let judul = khusus?.judul ?? "";
  let eyebrow = khusus?.eyebrow ?? "";

  if (!khusus) {
    const { data: topik } = await admin().from("sub_topik").select("nama, subtes_kode").eq("slug", slug).maybeSingle();
    if (!topik) notFound();
    judul = topik.nama;
    eyebrow = topik.subtes_kode;
  }

  const [kuota, bookmarkAwal] = await Promise.all([
    kuotaPengguna(user.id),
    daftarBookmarkIds(user.id),
  ]);

  const awal = kuota.sisa === 0
    ? []
    : khusus
      ? await ambilSoalKhusus(user.id, slug as "harian" | "salah" | "tersimpan").catch(() => [])
      : await ambilSoal(user.id, slug).catch(() => []);

  return (
    <>
      <HeaderHalaman judul={judul} eyebrow={eyebrow} kembaliHref="/latihan" kembaliLabel="Daftar latihan" />
      <Sesi
        slug={slug}
        awal={awal}
        sisaAwal={kuota.sisa}
        bookmarkAwal={bookmarkAwal}
        pesanKosong={khusus?.kosong}
        gambarKosong={khusus?.gambarKosong}
      />
    </>
  );
}

export default function Halaman(props: PageProps<"/latihan/[slug]">) {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat soal latihan" />}>
        <Isi {...props} />
      </Suspense>
    </main>
  );
}

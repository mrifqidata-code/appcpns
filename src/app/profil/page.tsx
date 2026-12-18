import { Suspense } from "react";
import { redirect } from "next/navigation";
import { admin } from "@/lib/supabase/admin";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import { keluarAksi } from "@/app/masuk/actions";
import PengaturanTampilan from "@/app/PengaturanTampilan";
import FormProfil from "./FormProfil";

async function Isi() {
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const db = admin();
  const [{ data: p }, { data: awalJenis, error }] = await Promise.all([
    db.from("profil").select("formasi_incaran, jenis_formasi, jenjang, tanggal_ujian_target").eq("user_id", user.id).maybeSingle(),
    db.from("jenis_formasi").select("kode, nama").order("kode"),
  ]);
  let jenis = awalJenis;
  if (error || !jenis?.length) {
    // Memulihkan sendiri bila data acuan 'umum' hilang dari database; galat asli masuk log.
    if (error) console.error("jenis_formasi gagal dibaca:", error.message);
    const { error: e2 } = await db.from("jenis_formasi").upsert({ kode: "umum", nama: "Formasi umum" }, { onConflict: "kode", ignoreDuplicates: true });
    if (e2) console.error("jenis_formasi gagal diisi:", e2.message);
    jenis = (await db.from("jenis_formasi").select("kode, nama").order("kode")).data;
  }
  const identitas = user.email ?? user.phone ?? "Akun terdaftar";
  return (
    <>
      <HeaderHalaman judul="Target kamu" />
      <FormProfil
        awal={{ formasi_incaran: p?.formasi_incaran ?? "", jenis_formasi: p?.jenis_formasi ?? "umum", jenjang: p?.jenjang ?? "", tanggal_ujian_target: p?.tanggal_ujian_target ?? "" }}
        jenis={jenis ?? []}
      />
      <PengaturanTampilan />
      <section className="kartu" style={{ marginTop: 16 }}>
        <div className="baris-aksi">
          <div>
            <strong>Akun</strong>
            <div className="muted">{identitas}</div>
          </div>
          <form action={keluarAksi}>
            <button className="tombol bahaya ringkas" type="submit">Keluar</button>
          </form>
        </div>
        <div className="baris-aksi" style={{ borderTop: "1px solid var(--garis-lembut)", paddingTop: 8 }}>
          <a className="tautan" href="/hapus-akun" style={{ minHeight: 36, color: "var(--muted)" }}>
            Minta penghapusan akun &amp; data →
          </a>
        </div>
      </section>
    </>
  );
}

export default function Profil() {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat profil…" />}>
        <Isi />
      </Suspense>
    </main>
  );
}

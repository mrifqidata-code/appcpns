import { Suspense } from "react";
import { aktor } from "@/lib/cms";
import { admin } from "@/lib/supabase/admin";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import { prosesManualAksi } from "./actions";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const wib = (t: string) =>
  new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

const INFO: Record<string, { kelas: string; teks: string }> = {
  aktif: { kelas: "info", teks: "Paket langganan pengguna berhasil diaktifkan!" },
  ditolak: { kelas: "muted", teks: "Transaksi ditandai gagal/dibatalkan." },
  sudah_diproses: { kelas: "muted", teks: "Transaksi tersebut sudah diproses sebelumnya." },
};

const LABEL_STATUS: Record<string, { teks: string; kelas: string }> = {
  menunggu: { teks: "Menunggu", kelas: "peringatan" },
  berhasil: { teks: "Berhasil", kelas: "sukses" },
  gagal: { teks: "Gagal", kelas: "bahaya" },
  kedaluwarsa: { teks: "Kedaluwarsa", kelas: "netral" },
  refund: { teks: "Refund", kelas: "netral" },
};

type Props = { searchParams: Promise<{ info?: string }> };

async function Isi({ searchParams }: Props) {
  await aktor("super_admin");
  const { info } = await searchParams;
  const db = admin();

  const { data: rows } = await db
    .from("transaksi")
    .select("id, user_id, gateway_ref, nominal, status, metode, created_at, dibayar_at, paket_langganan(tier, durasi, durasi_hari)")
    .order("created_at", { ascending: false })
    .limit(50);

  const userIds = [...new Set((rows ?? []).map((r) => r.user_id))];
  const { data: profils } = userIds.length
    ? await db.from("profil").select("user_id, nama, no_hp").in("user_id", userIds)
    : { data: [] };
  const profilMap = new Map((profils ?? []).map((p) => [p.user_id, p]));

  const daftar = (rows ?? []).sort((a, b) => {
    if (a.status === "menunggu" && b.status !== "menunggu") return -1;
    if (a.status !== "menunggu" && b.status === "menunggu") return 1;
    return 0;
  });

  const menungguCount = daftar.filter((r) => r.status === "menunggu").length;
  const pesan = typeof info === "string" ? INFO[info] : undefined;

  return (
    <main className="admin">
      <HeaderHalaman
        judul="Transaksi & Aktivasi"
        eyebrow={`${menungguCount} menunggu konfirmasi`}
        kembaliHref="/admin"
        kembaliLabel="Panel Admin"
      />
      {pesan && <p className={pesan.kelas} role="status" style={{ marginBottom: 12 }}>{pesan.teks}</p>}

      {daftar.length === 0 && <p className="muted">Belum ada transaksi masuk.</p>}

      <div className="kolom">
        {daftar.map((r) => {
          const pk = Array.isArray(r.paket_langganan) ? r.paket_langganan[0] : r.paket_langganan;
          const namaPaket = pk
            ? `${pk.tier.toUpperCase()} · ${pk.durasi === "bulan" ? `${pk.durasi_hari ?? 30} hari` : "Musim SKD"}`
            : "Paket";
          const pf = profilMap.get(r.user_id);
          const st = LABEL_STATUS[r.status] ?? { teks: r.status, kelas: "netral" };
          return (
            <section key={r.id} className={`kartu${r.status === "menunggu" ? " aktif" : ""}`}>
              <div className="baris-aksi">
                <strong>{namaPaket} · {rupiah(r.nominal)}</strong>
                <span className={`lencana ${st.kelas}`}>{st.teks}</span>
              </div>
              <div className="muted">
                {pf?.nama ?? r.user_id.slice(0, 8)}{pf?.no_hp ? ` (${pf.no_hp})` : ""} · {wib(r.dibayar_at ?? r.created_at)}
              </div>
              <div className="muted">
                Order: <strong style={{ color: "var(--fg)" }}>{r.gateway_ref ?? "-"}</strong>{r.metode ? ` · ${r.metode}` : ""}
              </div>
              {r.status === "menunggu" && r.gateway_ref && (
                <div className="baris-tombol">
                  <form action={prosesManualAksi.bind(null, r.gateway_ref, "berhasil")}>
                    <button type="submit" className="tombol utama">Aktifkan paket</button>
                  </form>
                  <form action={prosesManualAksi.bind(null, r.gateway_ref, "gagal")}>
                    <button type="submit" className="tombol bahaya">Tolak</button>
                  </form>
                </div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}

export default function AdminTransaksi(props: Props) {
  return (
    <Suspense fallback={<main className="admin"><KerangkaMemuat judul="Memuat transaksi" /></main>}>
      <Isi {...props} />
    </Suspense>
  );
}

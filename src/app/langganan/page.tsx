import { redirect } from "next/navigation";
import { Suspense } from "react";
import { infoPembayaranManual } from "@/lib/pembayaran";
import { admin } from "@/lib/supabase/admin";
import { rpc, type Langganan, type Transaksi } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";
import HeaderHalaman from "@/app/HeaderHalaman";
import KerangkaMemuat from "@/app/KerangkaMemuat";
import { bayarAksi, cekStatusAksi } from "./actions";
import TombolBayar from "./TombolBayar";

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;
const MANFAAT = {
  premium: ["Latihan soal tanpa batas harian", "Pembahasan lengkap semua soal", "Tryout paket Premium, bisa diulang"],
  pro: ["Semua fitur Premium", "Tryout paket Pro", "Analitik: tren skor dan sub-topik terlemah"],
} as const;

const STATUS_TRX: Record<string, string> = { menunggu: "Menunggu pembayaran", berhasil: "Berhasil", gagal: "Gagal", kedaluwarsa: "Kedaluwarsa", refund: "Dikembalikan" };
const wib = (t: string) => new Date(t).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" });

const PESAN: Record<string, string> = {
  pembayaran_belum_dikonfigurasi: "Pembayaran belum aktif. Coba lagi nanti.",
  paket_musim_belum_dibuka: "Paket musim belum dibuka.",
  paket_tidak_tersedia: "Paket tidak tersedia.",
};

const PESAN_SINKRON: Record<string, { kelas: string; teks: string }> = {
  berhasil: { kelas: "info", teks: "Pembayaran terkonfirmasi! Paket langgananmu sudah aktif." },
  diperbarui: { kelas: "muted", teks: "Status pembayaran terbaru sudah diperbarui." },
  menunggu: { kelas: "muted", teks: "Pembayaran masih menunggu konfirmasi dari penyedia pembayaran. Coba cek lagi sebentar." },
};

async function Isi({ searchParams }: PageProps<"/langganan">) {
  const { status, galat, sinkron, manual } = await searchParams;
  const user = await penggunaSaatIni();
  if (!user) redirect("/masuk");
  const [l, trx] = await Promise.all([
    rpc<Langganan>("daftar_langganan", { uid: user.id }),
    rpc<Transaksi[]>("riwayat_transaksi", { uid: user.id, n: 10 }),
  ]);

  const manualInfo = infoPembayaranManual();
  const manualRef = typeof manual === "string" && manual.startsWith("KC-") ? manual : null;
  let trxManual: { gateway_ref: string; nominal: number; paket: string } | null = null;

  if (manualRef) {
    const { data: row } = await admin()
      .from("transaksi")
      .select("gateway_ref, nominal, status, paket_langganan(tier, durasi, durasi_hari)")
      .eq("user_id", user.id)
      .eq("gateway_ref", manualRef)
      .eq("status", "menunggu")
      .maybeSingle();
    if (row?.gateway_ref) {
      const pk = Array.isArray(row.paket_langganan) ? row.paket_langganan[0] : row.paket_langganan;
      const namaPaket = pk
        ? `${pk.tier.toUpperCase()} ${pk.durasi === "bulan" ? `${pk.durasi_hari ?? 30} hari` : "Musim SKD"}`
        : "Langganan KisiCPNS";
      trxManual = { gateway_ref: row.gateway_ref, nominal: row.nominal, paket: namaPaket };
    }
  } else {
    const { data: row } = await admin()
      .from("transaksi")
      .select("gateway_ref, nominal, paket_langganan(tier, durasi, durasi_hari)")
      .eq("user_id", user.id)
      .eq("status", "menunggu")
      .eq("metode", "manual")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (row?.gateway_ref) {
      const pk = Array.isArray(row.paket_langganan) ? row.paket_langganan[0] : row.paket_langganan;
      const namaPaket = pk
        ? `${pk.tier.toUpperCase()} ${pk.durasi === "bulan" ? `${pk.durasi_hari ?? 30} hari` : "Musim SKD"}`
        : "Langganan KisiCPNS";
      trxManual = { gateway_ref: row.gateway_ref, nominal: row.nominal, paket: namaPaket };
    }
  }

  const adaMenungguGateway = trx.some((t) => t.status === "menunggu" && t.metode !== "manual");
  const infoSinkron = typeof sinkron === "string" ? PESAN_SINKRON[sinkron] : undefined;
  const pesanWa = trxManual
    ? encodeURIComponent(
        `Halo admin KisiCPNS, saya sudah transfer untuk aktivasi paket:\n` +
        `- Order: ${trxManual.gateway_ref}\n` +
        `- Paket: ${trxManual.paket}\n` +
        `- Nominal: ${rupiah(trxManual.nominal)}\n` +
        `- Akun: ${user.email ?? user.phone ?? user.id}\n\n` +
        `Berikut bukti transfer saya:`
      )
    : "";

  return (
    <>
      <HeaderHalaman judul="Langganan" />
      {trxManual && (
        <section className="kartu aktif" style={{ marginBottom: 14 }} aria-label="Instruksi pembayaran manual">
          <div className="baris-aksi">
            <strong>Selesaikan pembayaran</strong>
            <span className="lencana peringatan">Menunggu transfer</span>
          </div>
          <p className="muted" style={{ margin: 0 }}>
            Transfer tepat sebesar <strong style={{ color: "var(--fg)" }}>{rupiah(trxManual.nominal)}</strong> untuk paket <strong style={{ color: "var(--fg)" }}>{trxManual.paket}</strong>.
          </p>
          <div className="baris" style={{ fontSize: 12 }}>
            <span className="muted">Kode order</span>
            <strong>{trxManual.gateway_ref}</strong>
          </div>
          {manualInfo.qrisUrl && (
            <div style={{ textAlign: "center" }}>
              <img
                src={manualInfo.qrisUrl}
                alt="QRIS pembayaran KisiCPNS"
                style={{ maxWidth: 220, width: "100%", height: "auto", borderRadius: 10, border: "1px solid var(--garis-lembut)" }}
              />
            </div>
          )}
          {manualInfo.rekening.length > 0 && (
            <div className="kolom" style={{ marginBottom: 0, gap: 6 }}>
              {manualInfo.rekening.map((rek) => (
                <div key={rek} className="baris" style={{ fontSize: 12.5 }}>
                  <strong>{rek}</strong>
                </div>
              ))}
            </div>
          )}
          {manualInfo.wa ? (
            <a
              className="tombol utama"
              href={`https://wa.me/${manualInfo.wa}?text=${pesanWa}`}
              target="_blank"
              rel="noopener noreferrer"
            >
              Konfirmasi transfer via WhatsApp
            </a>
          ) : (
            <p className="muted" style={{ margin: 0 }}>
              Nomor WhatsApp konfirmasi belum diatur. Hubungi admin dengan menyertakan kode order di atas.
            </p>
          )}
          <p className="muted" style={{ margin: 0 }}>
            Setelah bukti transfer dicek admin, paket langsung aktif di akunmu.
          </p>
        </section>
      )}
      {status === "selesai" && (
        <div className="kartu" style={{ marginBottom: 12 }} role="status">
          <p className="info" style={{ margin: 0 }}>
            Pembayaran diterima gateway. Paket aktif otomatis setelah konfirmasi, biasanya beberapa detik.
          </p>
          <form action={cekStatusAksi}>
            <TombolBayar label="Cek status pembayaran" labelMenunggu="Mengecek…" varian="netral" />
          </form>
        </div>
      )}
      {infoSinkron && <p className={infoSinkron.kelas} role="status" style={{ marginBottom: 12 }}>{infoSinkron.teks}</p>}
      {typeof galat === "string" && <p role="alert" className="galat" style={{ marginBottom: 12 }}>{PESAN[galat] ?? "Pembayaran gagal dibuat. Coba lagi."}</p>}
      <div className="baris-aksi" style={{ marginBottom: 16 }}>
        <p className="muted" style={{ margin: 0 }}>
          Paket aktif: <b style={{ textTransform: "capitalize" }}>{l.tier}</b>{l.berakhir ? `, sampai ${new Date(l.berakhir).toLocaleDateString("id-ID", { dateStyle: "long", timeZone: "Asia/Jakarta" })}` : ""}
        </p>
        {adaMenungguGateway && status !== "selesai" && (
          <form action={cekStatusAksi}>
            <TombolBayar label="Cek status" labelMenunggu="Mengecek…" varian="netral" />
          </form>
        )}
      </div>
      <div className="kolom">
        {(["premium", "pro"] as const).map((t) => {
          const aktif = l.tier === t;
          const rekomendasi = l.tier === "gratis" && t === "pro";
          return (
            <section key={t} className={`kartu${aktif ? " aktif" : ""}`}>
              <div className="baris-aksi">
                <h2 style={{ textTransform: "capitalize", margin: 0 }}>{t}</h2>
                {aktif && <span className="lencana sukses">Paket aktif</span>}
                {rekomendasi && <span className="lencana brand">Rekomendasi</span>}
              </div>
              <ul>{MANFAAT[t].map((m) => <li key={m}>{m}</li>)}</ul>
              {l.paket.filter((p) => p.tier === t).map((p) => (
                <form key={p.id} action={bayarAksi.bind(null, p.id)} className="baris">
                  <span>{p.durasi === "bulan" ? `${p.durasi_hari ?? 30} hari` : "Sampai musim SKD"}{p.durasi === "musim" && p.berakhir_pada ? ` (${new Date(p.berakhir_pada).toLocaleDateString("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" })})` : ""}</span>
                  {p.durasi === "musim" && !p.berakhir_pada
                    ? <span className="muted">Belum dibuka</span>
                    : <TombolBayar label={rupiah(p.harga)} />}
                </form>
              ))}
              {aktif && <p className="muted">Paket kamu sekarang. Beli lagi untuk memperpanjang.</p>}
            </section>
          );
        })}
      </div>
      {trx.length > 0 && (
        <section className="kolom">
          <h2>Riwayat pembayaran</h2>
          {trx.map((t) => (
            <div key={t.id} className="baris baris-tumpuk">
              <strong style={{ textTransform: "capitalize" }}>{t.tier} · {t.durasi === "bulan" ? `${t.durasi_hari ?? 30} hari` : "Sampai musim SKD"} · {rupiah(t.nominal)}</strong>
              <span className="muted">{STATUS_TRX[t.status]} · {wib(t.dibayar ?? t.dibuat)}{t.metode ? ` · ${t.metode}` : ""}</span>
            </div>
          ))}
        </section>
      )}
    </>
  );
}

export default function Langganan(props: PageProps<"/langganan">) {
  return (
    <main>
      <Suspense fallback={<KerangkaMemuat judul="Memuat paket langganan…" />}>
        <Isi {...props} />
      </Suspense>
    </main>
  );
}

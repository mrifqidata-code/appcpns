"use client";
import Link from "next/link";
import { useActionState, useState } from "react";
import { kirimEmail, kirimOtp, masukSandi, verifOtp, type StatusMasuk } from "./actions";

export default function FormMasuk({ google }: { google: () => Promise<void> }) {
  const [kirim, aksiKirim, menunggu1] = useActionState<StatusMasuk, FormData>(kirimOtp, { tahap: "hp" });
  const [cek, aksiCek, menunggu2] = useActionState<StatusMasuk, FormData>(verifOtp, { tahap: "hp" });
  const [em, aksiEmail, menunggu3] = useActionState(kirimEmail, {} as { terkirim?: boolean; galat?: string });
  const [pw, aksiSandi, menunggu4] = useActionState(masukSandi, {} as { galat?: string });
  const [modeEmail, setModeEmail] = useState<"tautan" | "sandi">("tautan");
  const [ubahHp, setUbahHp] = useState(false);

  const tahapKode = kirim.tahap === "kode" && !ubahHp;
  const galatHp = tahapKode ? cek.galat ?? kirim.galat : kirim.galat;

  return (
    <>
      <form action={google}>
        <button className="tombol utama" type="submit">Lanjut dengan Google</button>
      </form>

      <div className="pemisah">atau pakai email</div>

      <div className="baris-tombol" role="tablist" aria-label="Metode masuk email" style={{ marginBottom: 10 }}>
        <button
          type="button"
          role="tab"
          aria-selected={modeEmail === "tautan"}
          className={`tombol ringkas${modeEmail === "tautan" ? " utama" : ""}`}
          onClick={() => setModeEmail("tautan")}
        >
          Tautan email
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={modeEmail === "sandi"}
          className={`tombol ringkas${modeEmail === "sandi" ? " utama" : ""}`}
          onClick={() => setModeEmail("sandi")}
        >
          Email &amp; kata sandi
        </button>
      </div>

      {modeEmail === "sandi" ? (
        <form action={aksiSandi} className="kolom">
          <label htmlFor="email-sandi">Email</label>
          <input id="email-sandi" name="email" type="email" autoComplete="email" placeholder="nama@email.com" required />
          <label htmlFor="sandi">Kata sandi</label>
          <input id="sandi" name="sandi" type="password" autoComplete="current-password" placeholder="Masukkan kata sandi" required />
          <button className="tombol utama" disabled={menunggu4}>{menunggu4 ? "Memeriksa…" : "Masuk"}</button>
          {pw.galat && <p role="alert" className="galat">{pw.galat}</p>}
        </form>
      ) : em.terkirim ? (
        <div className="kartu" role="status">
          <p className="info">Tautan masuk dikirim. Buka email-mu di browser ini lalu klik tautannya.</p>
        </div>
      ) : (
        <form action={aksiEmail} className="kolom">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" required />
          <button className="tombol" disabled={menunggu3}>{menunggu3 ? "Mengirim tautan…" : "Kirim tautan masuk"}</button>
          {em.galat && <p role="alert" className="galat">{em.galat}</p>}
        </form>
      )}

      <div className="pemisah">atau pakai nomor HP</div>

      {tahapKode ? (
        <div className="kolom">
          <form action={aksiCek} className="kolom" style={{ marginBottom: 0 }}>
            <input type="hidden" name="hp" value={kirim.hp ?? ""} />
            <label htmlFor="kode">Kode 6 digit dikirim ke <b>{kirim.hp}</b></label>
            <input id="kode" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} placeholder="123456" required />
            <button className="tombol utama" disabled={menunggu2}>{menunggu2 ? "Memverifikasi…" : "Masuk"}</button>
          </form>
          <div className="baris-aksi">
            <form action={aksiKirim} onSubmit={() => setUbahHp(false)}>
              <input type="hidden" name="hp" value={kirim.hp ?? ""} />
              <button className="tautan" type="submit" disabled={menunggu1}>
                {menunggu1 ? "Mengirim ulang…" : "Kirim ulang kode"}
              </button>
            </form>
            <button className="tautan" type="button" onClick={() => setUbahHp(true)}>Ubah nomor HP</button>
          </div>
        </div>
      ) : (
        <form action={aksiKirim} onSubmit={() => setUbahHp(false)} className="kolom">
          <label htmlFor="hp">Nomor HP</label>
          <input id="hp" name="hp" type="tel" inputMode="tel" autoComplete="tel" defaultValue={kirim.hp ?? ""} placeholder="0812 3456 7890" required />
          <button className="tombol" disabled={menunggu1}>{menunggu1 ? "Mengirim kode…" : "Kirim kode"}</button>
        </form>
      )}

      {galatHp && <p role="alert" className="galat">{galatHp}</p>}

      <p className="catatan-hukum">
        Dengan masuk, kamu menyetujui <Link href="/syarat">Syarat Layanan</Link> dan <Link href="/privasi">Kebijakan Privasi</Link>.
      </p>
    </>
  );
}

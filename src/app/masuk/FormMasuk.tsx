"use client";
import { useActionState } from "react";
import { kirimEmail, kirimOtp, verifOtp, type StatusMasuk } from "./actions";

export default function FormMasuk({ google }: { google: () => Promise<void> }) {
  const [kirim, aksiKirim, menunggu1] = useActionState<StatusMasuk, FormData>(kirimOtp, { tahap: "hp" });
  const [cek, aksiCek, menunggu2] = useActionState<StatusMasuk, FormData>(verifOtp, kirim);
  const [em, aksiEmail, menunggu3] = useActionState(kirimEmail, {} as { terkirim?: boolean; galat?: string });
  const tahapKode = kirim.tahap === "kode";
  const s = tahapKode ? cek : kirim;

  return (
    <>
      <form action={google}><button className="tombol utama" type="submit">Lanjut dengan Google</button></form>
      <p className="muted" style={{ textAlign: "center" }}>atau pakai email</p>
      {em.terkirim ? (
        <p role="status" className="info">Tautan masuk dikirim. Buka email-mu di browser ini lalu klik tautannya.</p>
      ) : (
        <form action={aksiEmail} className="kolom">
          <label htmlFor="email">Email</label>
          <input id="email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" required />
          <button className="tombol" disabled={menunggu3}>Kirim tautan masuk</button>
          {em.galat && <p role="alert" className="galat">{em.galat}</p>}
        </form>
      )}
      <p className="muted" style={{ textAlign: "center" }}>atau pakai nomor HP</p>
      {tahapKode ? (
        <form action={aksiCek} className="kolom">
          <label htmlFor="kode">Kode 6 digit dikirim ke {kirim.hp}</label>
          <input id="kode" name="kode" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required />
          <button className="tombol utama" disabled={menunggu2}>Masuk</button>
        </form>
      ) : (
        <form action={aksiKirim} className="kolom">
          <label htmlFor="hp">Nomor HP</label>
          <input id="hp" name="hp" type="tel" inputMode="tel" autoComplete="tel" placeholder="0812 3456 7890" required />
          <button className="tombol" disabled={menunggu1}>Kirim kode</button>
        </form>
      )}
      {s.galat && <p role="alert" className="galat">{s.galat}</p>}
    </>
  );
}

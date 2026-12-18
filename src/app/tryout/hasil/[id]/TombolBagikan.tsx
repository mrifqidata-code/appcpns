"use client";
import { useState } from "react";
import { IkonBagikan } from "@/app/Ikon";

export default function TombolBagikan({
  paket,
  total,
  twk,
  tiu,
  tkp,
  lulus,
}: {
  paket: string;
  total: number;
  twk: number;
  tiu: number;
  tkp: number;
  lulus: boolean;
}) {
  const [status, setStatus] = useState<string | null>(null);

  const teks = `Hasil ${paket} di KisiCPNS: ${total} poin (TWK ${twk} · TIU ${tiu} · TKP ${tkp}) — ${lulus ? "Lolos Ambang Batas!" : "Terus berlatih menuju ambang batas SKD!"}`;

  const bagikan = async () => {
    try {
      if (typeof navigator !== "undefined" && navigator.share) {
        await navigator.share({ title: `Hasil ${paket}`, text: teks, url: window.location.origin });
        setStatus("Dibagikan!");
        return;
      }
      if (typeof navigator !== "undefined" && navigator.clipboard) {
        await navigator.clipboard.writeText(`${teks}\n${window.location.origin}`);
        setStatus("Disalin!");
        setTimeout(() => setStatus(null), 2500);
      }
    } catch {
      // Pengguna membatalkan dialog share
    }
  };

  return (
    <button type="button" className="tombol ringkas ikon-teks" onClick={bagikan}>
      <IkonBagikan ukuran={15} />
      <span>{status ?? "Bagikan hasil"}</span>
    </button>
  );
}

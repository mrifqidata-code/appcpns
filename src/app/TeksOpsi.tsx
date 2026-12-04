import { gambarOpsi } from "@/lib/gambar";

// Isi satu pilihan jawaban: gambar bila teksnya "img:<alamat aman>", selain itu teks biasa.
export default function TeksOpsi({ teks, label }: { teks: string; label: string }) {
  const u = gambarOpsi(teks);
  // eslint-disable-next-line @next/next/no-img-element
  return u ? <img src={u} alt={`Opsi ${label}`} className="gambar-opsi" /> : <>{teks}</>;
}

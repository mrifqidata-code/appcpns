"use client";
import { useSyncExternalStore } from "react";

const EVENT_TAMPILAN = "kisicpns-tampilan";

function subscribe(cb: () => void) {
  window.addEventListener("storage", cb);
  window.addEventListener(EVENT_TAMPILAN, cb);
  return () => {
    window.removeEventListener("storage", cb);
    window.removeEventListener(EVENT_TAMPILAN, cb);
  };
}

export default function PengaturanTampilan() {
  const gelap = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem("kisicpns_tema") === "gelap",
    () => false,
  );
  const teksBesar = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem("kisicpns_teks") === "besar",
    () => false,
  );

  const ubahTema = (aktif: boolean) => {
    if (aktif) {
      document.documentElement.dataset.tema = "gelap";
      localStorage.setItem("kisicpns_tema", "gelap");
    } else {
      delete document.documentElement.dataset.tema;
      localStorage.setItem("kisicpns_tema", "terang");
    }
    window.dispatchEvent(new Event(EVENT_TAMPILAN));
  };

  const ubahTeks = (besar: boolean) => {
    if (besar) {
      document.documentElement.dataset.teks = "besar";
      localStorage.setItem("kisicpns_teks", "besar");
    } else {
      delete document.documentElement.dataset.teks;
      localStorage.setItem("kisicpns_teks", "normal");
    }
    window.dispatchEvent(new Event(EVENT_TAMPILAN));
  };

  return (
    <section className="kartu" style={{ marginTop: 16 }}>
      <strong>Tampilan & Kenyamanan</strong>
      <label>
        <input type="checkbox" checked={gelap} onChange={(e) => ubahTema(e.target.checked)} />
        <span>Mode gelap (nyaman belajar malam)</span>
      </label>
      <label>
        <input type="checkbox" checked={teksBesar} onChange={(e) => ubahTeks(e.target.checked)} />
        <span>Ukuran teks soal lebih besar</span>
      </label>
    </section>
  );
}

import type { KeyboardEvent } from "react";

// Navigasi panah untuk role="radiogroup": panah memindah fokus ke pilihan lain dan memilihnya (pola ARIA APG).
export function panahRadio(e: KeyboardEvent<HTMLElement>) {
  const arah = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
  if (!arah) return;
  const daftar = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="radio"]:not(:disabled)'));
  const i = daftar.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  const tujuan = daftar[(i + arah + daftar.length) % daftar.length];
  tujuan.focus();
  tujuan.click();
}

// Hanya satu pilihan yang masuk urutan Tab: yang terpilih, atau yang pertama bila belum ada.
export const tabRadio = (terpilih: boolean, adaTerpilih: boolean, indeks: number) => (terpilih || (!adaTerpilih && indeks === 0) ? 0 : -1);

"use client";
export default function PilihSemua() {
  return (
    <label>
      <input type="checkbox" onChange={(e) => document.querySelectorAll<HTMLInputElement>("input[name=id]").forEach((c) => { c.checked = e.target.checked; })} /> Pilih semua
    </label>
  );
}

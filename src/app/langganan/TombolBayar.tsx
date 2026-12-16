"use client";
import { useFormStatus } from "react-dom";

export default function TombolBayar({
  label,
  labelMenunggu = "Memproses…",
  varian = "utama",
}: {
  label: string;
  labelMenunggu?: string;
  varian?: "utama" | "netral";
}) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      className={`tombol ringkas${varian === "utama" ? " utama" : ""}`}
      disabled={pending}
      aria-busy={pending}
    >
      {pending ? labelMenunggu : label}
    </button>
  );
}

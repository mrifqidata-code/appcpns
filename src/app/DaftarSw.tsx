"use client";
import { useEffect } from "react";

export default function DaftarSw() {
  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js").catch(() => {
      // Abaikan bila browser memblokir service worker (mis. mode privat ketat)
    });
  }, []);
  return null;
}

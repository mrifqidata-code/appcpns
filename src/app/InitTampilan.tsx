"use client";
import { useEffect } from "react";

export default function InitTampilan() {
  useEffect(() => {
    if (localStorage.getItem("kisicpns_tema") === "gelap") {
      document.documentElement.dataset.tema = "gelap";
    }
    if (localStorage.getItem("kisicpns_teks") === "besar") {
      document.documentElement.dataset.teks = "besar";
    }
  }, []);
  return null;
}

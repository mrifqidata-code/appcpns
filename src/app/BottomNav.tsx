"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

const TABS = [
  { href: "/", label: "Beranda", ikon: "⌂" },
  { href: "/latihan", label: "Latihan", ikon: "✎" },
  { href: "/tryout", label: "Tryout", ikon: "⏱" },
  { href: "/analitik", label: "Analitik", ikon: "◔" },
  { href: "/profil", label: "Profil", ikon: "☺" },
];

const RUTE_AKTIF = ["/latihan", "/tryout", "/analitik", "/profil", "/langganan"];

function IsiNav({ paksaTampil }: { paksaTampil: boolean }) {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/tryout/ujian") || pathname.startsWith("/admin") || pathname.startsWith("/masuk")) {
    return null;
  }
  const bolehTampil = paksaTampil || RUTE_AKTIF.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (!bolehTampil) return null;

  return (
    <nav className="bottom-nav" aria-label="Navigasi bawah">
      {TABS.map((t) => {
        const aktif = t.href === "/" ? pathname === "/" : pathname === t.href || pathname.startsWith(`${t.href}/`);
        return (
          <Link key={t.href} href={t.href} className={`bottom-nav-item ${aktif ? "aktif" : ""}`} aria-current={aktif ? "page" : undefined}>
            <span className="bottom-nav-ikon" aria-hidden="true">{t.ikon}</span>
            <span>{t.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export default function BottomNav({ paksaTampil = false }: { paksaTampil?: boolean }) {
  return (
    <Suspense fallback={null}>
      <IsiNav paksaTampil={paksaTampil} />
    </Suspense>
  );
}

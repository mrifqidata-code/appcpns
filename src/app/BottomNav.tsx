"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { IkonAnalitik, IkonBeranda, IkonLatihan, IkonProfil, IkonTryout } from "./Ikon";

const TABS = [
  { href: "/", label: "Beranda", Ikon: IkonBeranda },
  { href: "/latihan", label: "Latihan", Ikon: IkonLatihan },
  { href: "/tryout", label: "Tryout", Ikon: IkonTryout },
  { href: "/analitik", label: "Analitik", Ikon: IkonAnalitik },
  { href: "/profil", label: "Profil", Ikon: IkonProfil },
];

const RUTE_AKTIF = ["/latihan", "/tryout", "/analitik", "/profil", "/langganan"];

function IsiNav({ paksaTampil }: { paksaTampil: boolean }) {
  const pathname = usePathname() ?? "";
  if (pathname.startsWith("/tryout/ujian") || pathname.startsWith("/admin") || pathname.startsWith("/masuk")) {
    return null;
  }
  if (!paksaTampil && pathname === "/") return null;
  const bolehTampil = paksaTampil || RUTE_AKTIF.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (!bolehTampil) return null;

  return (
    <nav className="bottom-nav" aria-label="Navigasi bawah">
      {TABS.map(({ href, label, Ikon }) => {
        const aktif = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link key={href} href={href} className={`bottom-nav-item ${aktif ? "aktif" : ""}`} aria-current={aktif ? "page" : undefined}>
            <span className="bottom-nav-ikon">
              <Ikon ukuran={20} />
            </span>
            <span>{label}</span>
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

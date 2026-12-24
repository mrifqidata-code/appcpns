"use client";
import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  IkonAnalitik,
  IkonBeranda,
  IkonBookmark,
  IkonLatihan,
  IkonProfil,
  IkonTryout,
  IkonUlang,
} from "./Ikon";

const TABS_UTAMA = [
  { href: "/", label: "Beranda", Ikon: IkonBeranda },
  { href: "/latihan", label: "Latihan", Ikon: IkonLatihan },
  { href: "/tryout", label: "Tryout", Ikon: IkonTryout },
  { href: "/analitik", label: "Analitik", Ikon: IkonAnalitik },
  { href: "/profil", label: "Profil", Ikon: IkonProfil },
];

const NAV_LATIHAN_CEPAT = [
  { href: "/latihan/salah", label: "Ulangi Salah", Ikon: IkonUlang },
  { href: "/latihan/tersimpan", label: "Soal Tersimpan", Ikon: IkonBookmark },
];

const RUTE_TERAUTENTIKASI = ["/latihan", "/tryout", "/analitik", "/profil", "/langganan"];

function IsiShell({
  paksaTampil,
  mode,
}: {
  paksaTampil: boolean;
  mode: "sidebar" | "bottom";
}) {
  const pathname = usePathname() ?? "";
  if (
    pathname.startsWith("/tryout/ujian") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/masuk") ||
    pathname.startsWith("/syarat") ||
    pathname.startsWith("/privasi") ||
    pathname.startsWith("/hapus-akun")
  ) {
    return null;
  }
  if (!paksaTampil && pathname === "/") return null;
  const bolehTampil =
    paksaTampil || RUTE_TERAUTENTIKASI.some((r) => pathname === r || pathname.startsWith(`${r}/`));
  if (!bolehTampil) return null;

  if (mode === "sidebar") {
    return (
      <aside className="side-rail" aria-label="Navigasi aplikasi">
        <Link href="/" className="side-brand">
          <img src="/icons/icon-192.png" alt="Logo KisiCPNS" width={36} height={36} style={{ borderRadius: 10 }} />
          <div>
            <strong>KisiCPNS</strong>
            <span>Persiapan SKD</span>
          </div>
        </Link>

        <nav className="side-nav" aria-label="Menu utama">
          <div className="side-group-label">Menu utama</div>
          {TABS_UTAMA.map(({ href, label, Ikon }) => {
            const aktif = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className={`side-link ${aktif ? "aktif" : ""}`}
                aria-current={aktif ? "page" : undefined}
              >
                <Ikon ukuran={19} terisi={aktif} />
                <span>{label}</span>
              </Link>
            );
          })}

          <div className="side-group-label" style={{ marginTop: 14 }}>Mode cepat</div>
          {NAV_LATIHAN_CEPAT.map(({ href, label, Ikon }) => {
            const aktif = pathname === href;
            return (
              <Link
                key={href}
                href={href}
                prefetch={true}
                className={`side-link ${aktif ? "aktif" : ""}`}
                aria-current={aktif ? "page" : undefined}
              >
                <Ikon ukuran={18} />
                <span>{label}</span>
              </Link>
            );
          })}
          <Link
            href="/langganan"
            prefetch={true}
            className={`side-link ${pathname === "/langganan" ? "aktif" : ""}`}
            aria-current={pathname === "/langganan" ? "page" : undefined}
          >
            <IkonTryout ukuran={18} />
            <span>Paket Langganan</span>
          </Link>
        </nav>
      </aside>
    );
  }

  return (
    <nav className="bottom-nav" aria-label="Navigasi bawah">
      {TABS_UTAMA.map(({ href, label, Ikon }) => {
        const aktif = href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            prefetch={true}
            className={`bottom-nav-item ${aktif ? "aktif" : ""}`}
            aria-current={aktif ? "page" : undefined}
          >
            <span className="bottom-nav-ikon">
              <Ikon ukuran={20} terisi={aktif} />
            </span>
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}

export function SideRail({ paksaTampil = false }: { paksaTampil?: boolean }) {
  return (
    <Suspense fallback={null}>
      <IsiShell paksaTampil={paksaTampil} mode="sidebar" />
    </Suspense>
  );
}

export default function BottomNav({ paksaTampil = false }: { paksaTampil?: boolean }) {
  return (
    <Suspense fallback={null}>
      <IsiShell paksaTampil={paksaTampil} mode="bottom" />
    </Suspense>
  );
}

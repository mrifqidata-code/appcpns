import type { Metadata, Viewport } from "next";
import { Inter, Plus_Jakarta_Sans } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import "./globals.css";
import BottomNav, { SideRail } from "./BottomNav";
import InitTampilan from "./InitTampilan";
import DaftarSw from "./DaftarSw";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-jakarta",
  display: "swap",
});
const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://appcpns.vercel.app"),
  title: "KisiCPNS",
  description: "Latihan SKD CPNS: bank soal, simulasi CAT, dan skor terhadap ambang batas.",
  manifest: "/manifest.webmanifest",
  openGraph: {
    title: "KisiCPNS — Latihan & Simulasi CAT SKD CPNS",
    description: "780+ soal terbit, 7 paket simulasi CAT 110 soal, dan pantau skor terhadap ambang batas.",
    url: "https://appcpns.vercel.app",
    siteName: "KisiCPNS",
    locale: "id_ID",
    type: "website",
    images: [{ url: "/og-image.jpg", width: 1200, height: 630, alt: "KisiCPNS: Latihan dan Simulasi CAT SKD CPNS" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "KisiCPNS — Latihan & Simulasi CAT SKD CPNS",
    description: "780+ soal terbit, 7 paket simulasi CAT 110 soal, dan pantau skor terhadap ambang batas.",
    images: ["/og-image.jpg"],
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "KisiCPNS",
    statusBarStyle: "default",
  },
};
export const viewport: Viewport = { themeColor: "#1E40AF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={`${plusJakartaSans.variable} ${inter.variable}`}>
      <body>
        <InitTampilan />
        <DaftarSw />
        <SideRail />
        {children}
        <BottomNav />
        <Analytics />
      </body>
    </html>
  );
}

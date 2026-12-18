import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import BottomNav, { SideRail } from "./BottomNav";
import InitTampilan from "./InitTampilan";
import DaftarSw from "./DaftarSw";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "KisiCPNS",
  description: "Latihan SKD CPNS: bank soal, simulasi CAT, dan skor terhadap ambang batas.",
  manifest: "/manifest.webmanifest",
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
    <html lang="id" className={poppins.className}>
      <body>
        <InitTampilan />
        <DaftarSw />
        <SideRail />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}

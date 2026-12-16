import type { Metadata, Viewport } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import BottomNav from "./BottomNav";
import InitTampilan from "./InitTampilan";

const poppins = Poppins({ subsets: ["latin"], weight: ["400", "500", "600", "700"], display: "swap" });

export const metadata: Metadata = {
  title: "KisiCPNS",
  description: "Latihan SKD CPNS: bank soal, simulasi CAT, dan skor terhadap ambang batas.",
  manifest: "/manifest.webmanifest",
};
export const viewport: Viewport = { themeColor: "#1E40AF", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="id" className={poppins.className}>
      <body>
        <InitTampilan />
        {children}
        <BottomNav />
      </body>
    </html>
  );
}

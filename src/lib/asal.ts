import "server-only";
import { headers } from "next/headers";

// Menentukan origin situs secara aman: prioritaskan env eksplisit agar tidak bergantung pada header Host mentah.
export async function asalSitus(): Promise<string> {
  const eksplisit = process.env.NEXT_PUBLIC_SITE_URL?.trim().replace(/\/+$/, "");
  if (eksplisit) return eksplisit;

  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin.replace(/\/+$/, "");

  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) {
    const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") || host.startsWith("127.0.0.1") ? "http" : "https");
    return `${proto}://${host}`;
  }

  return process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "http://localhost:3000";
}

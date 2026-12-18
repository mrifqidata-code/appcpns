import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

const DILINDUNGI = ["/profil", "/latihan", "/tryout", "/akun", "/admin", "/langganan", "/analitik"];

// Menyegarkan sesi Supabase di tiap request dan mengarahkan yang belum masuk.
export async function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  const adaCookieSesi = req.cookies.getAll().some((c) => c.name.startsWith("sb-"));

  // Pengunjung anonim di rute publik tidak perlu roundtrip jaringan ke Supabase Auth.
  if (!adaCookieSesi) {
    if (DILINDUNGI.some((p) => path.startsWith(p))) {
      return NextResponse.redirect(new URL("/masuk", req.url));
    }
    return NextResponse.next({ request: req });
  }

  let res = NextResponse.next({ request: req });
  const supabase = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await supabase.auth.getUser();
  if (!data.user && DILINDUNGI.some((p) => path.startsWith(p))) {
    return NextResponse.redirect(new URL("/masuk", req.url));
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw\\.js|offline\\.html|icons/|\\.well-known/|soal/|api/midtrans|api/tripay|api/mayar|syarat|privasi|hapus-akun).*)",
  ],
};

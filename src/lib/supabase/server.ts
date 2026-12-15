import "server-only";
import { cache } from "react";
import { createServerClient } from "@supabase/ssr";
import { io } from "next/cache";
import { cookies } from "next/headers";

export async function supabaseServer() {
  await io(); // supabase-js membaca Date.now() saat memeriksa sesi; tanpa ini Next menganggapnya nilai yang bisa terbakar di cangkang statis
  const jar = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* dipanggil dari Server Component: proxy yang menyegarkan sesi */ }
      },
    },
  });
}

// Pengguna terverifikasi ke server Auth (bukan sekadar isi cookie), di-deduplikasi per request dengan React cache().
export const penggunaSaatIni = cache(async () => {
  const { data } = await (await supabaseServer()).auth.getUser();
  return data.user;
});

import { NextResponse, type NextRequest } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";
import { setelahMasuk } from "@/lib/tujuan";

export async function GET(req: NextRequest) {
  const code = req.nextUrl.searchParams.get("code");
  if (code) {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) return NextResponse.redirect(new URL(await setelahMasuk(data.user.id), req.url));
  }
  return NextResponse.redirect(new URL("/masuk?galat=1", req.url));
}

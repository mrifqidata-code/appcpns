import "server-only";
import { createClient } from "@supabase/supabase-js";

// Semua akses data lewat server dengan service role (RLS aktif tanpa policy). Jangan impor dari komponen klien.
export const admin = () =>
  createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, { auth: { persistSession: false } });

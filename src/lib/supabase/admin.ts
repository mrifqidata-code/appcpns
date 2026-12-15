import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let klien: SupabaseClient | null = null;

// Semua akses data lewat server dengan service role (RLS aktif tanpa policy). Jangan impor dari komponen klien.
export const admin = () => {
  if (!klien) {
    klien = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false },
    });
  }
  return klien;
};

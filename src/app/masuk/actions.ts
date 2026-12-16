"use server";
import { redirect } from "next/navigation";
import { asalSitus } from "@/lib/asal";
import { normalisasiHp } from "@/lib/profil";
import { admin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";
import { setelahMasuk } from "@/lib/tujuan";

export type StatusMasuk = { tahap: "hp" | "kode"; hp?: string; galat?: string };

export async function masukGoogle() {
  const origin = await asalSitus();
  const { data, error } = await (await supabaseServer()).auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${origin}/auth/callback` } });
  if (error || !data.url) redirect("/masuk?galat=1");
  redirect(data.url);
}

export async function kirimOtp(_: StatusMasuk, f: FormData): Promise<StatusMasuk> {
  const hp = normalisasiHp(String(f.get("hp") ?? ""));
  if (!hp) return { tahap: "hp", galat: "Nomor HP tidak valid. Contoh: 0812 3456 7890." };
  const { data: boleh } = await admin().rpc("izinkan_otp", { nomor: hp });
  if (!boleh) return { tahap: "hp", galat: "Terlalu banyak permintaan kode. Coba lagi dalam 1 jam." };
  const { error } = await (await supabaseServer()).auth.signInWithOtp({ phone: hp });
  if (error) return { tahap: "hp", galat: "Kode belum bisa dikirim. Coba lagi sebentar." };
  return { tahap: "kode", hp };
}

export async function verifOtp(s: StatusMasuk, f: FormData): Promise<StatusMasuk> {
  const token = String(f.get("kode") ?? "").trim();
  const hp = s.hp || normalisasiHp(String(f.get("hp") ?? "")) || undefined;
  if (!hp || !/^\d{6}$/.test(token)) return { ...s, hp, galat: "Masukkan 6 digit kode." };
  const { data, error } = await (await supabaseServer()).auth.verifyOtp({ phone: hp, token, type: "sms" });
  if (error || !data.user) return { ...s, hp, galat: "Kode salah atau sudah kedaluwarsa (5 menit)." };
  redirect(await setelahMasuk(data.user.id));
}

// Tautan masuk lewat email: gratis dan tanpa penyedia SMS. Tautan membuka /auth/callback di browser yang sama.
export async function kirimEmail(_: { terkirim?: boolean; galat?: string }, f: FormData) {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { galat: "Email tidak valid." };
  const origin = await asalSitus();
  const { error } = await (await supabaseServer()).auth.signInWithOtp({ email, options: { emailRedirectTo: `${origin}/auth/callback` } });
  return error ? { galat: "Tautan belum bisa dikirim. Coba lagi sebentar." } : { terkirim: true };
}

export async function masukSandi(_: { galat?: string }, f: FormData): Promise<{ galat?: string }> {
  const email = String(f.get("email") ?? "").trim().toLowerCase();
  const password = String(f.get("sandi") ?? "");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { galat: "Email tidak valid." };
  if (password.length < 6) return { galat: "Kata sandi minimal 6 karakter." };
  const { data, error } = await (await supabaseServer()).auth.signInWithPassword({ email, password });
  if (error || !data.user) return { galat: "Email atau kata sandi salah." };
  redirect(await setelahMasuk(data.user.id));
}

export async function keluarAksi() {
  await (await supabaseServer()).auth.signOut();
  redirect("/masuk");
}

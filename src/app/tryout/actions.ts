"use server";
import { redirect } from "next/navigation";
import { rpc, type HalamanCat, type Pembahasan } from "@/lib/tryout";
import { penggunaSaatIni } from "@/lib/supabase/server";

async function uid() {
  const u = await penggunaSaatIni();
  if (!u) redirect("/masuk");
  return u.id;
}

export async function mulaiAksi(paketId: string, akses: boolean) {
  const r = await rpc<{ status: string; attempt_id?: string }>("mulai_tryout", { uid: await uid(), p_paket: paketId, p_akses: akses });
  if (r.attempt_id) redirect(`/tryout/ujian/${r.attempt_id}`);
  redirect(`/tryout?info=${r.status}`);
}

export async function muatHalaman(attemptId: string, hal: number): Promise<HalamanCat> {
  return rpc<HalamanCat>("soal_attempt", { uid: await uid(), p_attempt: attemptId, p_hal: hal });
}

export type JawabanKirim = { soalId: string; opsiId: string | null; ragu: boolean; waktu: number; ts: number };

export async function simpanAksi(attemptId: string, j: JawabanKirim): Promise<{ status: "ok" | "waktu_habis"; sisa_detik?: number }> {
  return rpc("simpan_jawaban", { uid: await uid(), p_attempt: attemptId, p_soal: j.soalId, p_opsi: j.opsiId, p_ragu: j.ragu, p_waktu: Math.max(0, Math.min(Math.round(j.waktu), 6000)), p_ts: j.ts });
}

export async function selesaiAksi(attemptId: string) {
  await rpc("selesaikan_tryout", { uid: await uid(), p_attempt: attemptId });
  redirect(`/tryout/hasil/${attemptId}`);
}

export async function pembahasanTryout(soalId: string): Promise<Pembahasan> {
  return rpc<Pembahasan>("buka_pembahasan", { uid: await uid(), p_soal: soalId });
}

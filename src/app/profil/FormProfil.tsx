"use client";
import { useActionState } from "react";
import { simpanProfil } from "./actions";

type Awal = { formasi_incaran: string; jenis_formasi: string; jenjang: string; tanggal_ujian_target: string };

export default function FormProfil({ awal, jenis }: { awal: Awal; jenis: { kode: string; nama: string }[] }) {
  const [s, aksi, menunggu] = useActionState(simpanProfil, {} as { galat?: string });
  return (
    <form action={aksi} className="kolom">
      <label htmlFor="formasi_incaran">Formasi incaran</label>
      <input id="formasi_incaran" name="formasi_incaran" defaultValue={awal.formasi_incaran} placeholder="Analis Kebijakan" required />
      <label htmlFor="jenis_formasi">Jenis formasi</label>
      <select id="jenis_formasi" name="jenis_formasi" defaultValue={awal.jenis_formasi}>
        {jenis.map((j) => <option key={j.kode} value={j.kode}>{j.nama}</option>)}
      </select>
      {jenis.length === 0 && <p role="alert" className="galat">Daftar jenis formasi belum terisi. Hubungi admin.</p>}
      <label htmlFor="jenjang">Jenjang pendidikan</label>
      <select id="jenjang" name="jenjang" defaultValue={awal.jenjang || "D4/S1"}>
        {["SMA/SMK", "D3", "D4/S1", "S2"].map((j) => <option key={j}>{j}</option>)}
      </select>
      <label htmlFor="tanggal_ujian_target">Tanggal ujian target</label>
      <input id="tanggal_ujian_target" name="tanggal_ujian_target" type="date" defaultValue={awal.tanggal_ujian_target} required />
      {s.galat && <p role="alert" className="galat">{s.galat}</p>}
      <button className="tombol utama" disabled={menunggu}>Simpan target</button>
    </form>
  );
}

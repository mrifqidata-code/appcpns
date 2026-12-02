-- Data awal. Angka ujian di bawah adalah DEFAULT yang bisa diganti admin lewat versi konfigurasi baru.

insert into subtes (kode, nama, urutan) values
  ('TWK', 'Tes Wawasan Kebangsaan', 1),
  ('TIU', 'Tes Intelegensia Umum', 2),
  ('TKP', 'Tes Karakteristik Pribadi', 3);

insert into jenis_formasi (kode, nama) values ('umum', 'Formasi umum');

insert into sub_topik (subtes_kode, kelompok, nama, slug) values
  ('TWK', null, 'Nasionalisme', 'nasionalisme'),
  ('TWK', null, 'Integritas', 'integritas'),
  ('TWK', null, 'Bela negara', 'bela-negara'),
  ('TWK', null, 'Pilar negara', 'pilar-negara'),
  ('TWK', null, 'Bahasa negara', 'bahasa-negara'),
  ('TIU', 'verbal', 'Sinonim dan antonim', 'sinonim-antonim'),
  ('TIU', 'verbal', 'Analogi', 'analogi'),
  ('TIU', 'verbal', 'Silogisme', 'silogisme'),
  ('TIU', 'numerik', 'Deret angka', 'deret-angka'),
  ('TIU', 'numerik', 'Hitung cepat', 'hitung-cepat'),
  ('TIU', 'numerik', 'Perbandingan kuantitatif', 'perbandingan-kuantitatif'),
  ('TIU', 'numerik', 'Soal cerita', 'soal-cerita'),
  ('TIU', 'figural', 'Analogi gambar', 'analogi-gambar'),
  ('TIU', 'figural', 'Serial gambar', 'serial-gambar'),
  ('TKP', null, 'Pelayanan publik', 'pelayanan-publik'),
  ('TKP', null, 'Jejaring kerja', 'jejaring-kerja'),
  ('TKP', null, 'Sosial budaya', 'sosial-budaya'),
  ('TKP', null, 'Teknologi informasi', 'teknologi-informasi'),
  ('TKP', null, 'Profesionalisme', 'profesionalisme'),
  ('TKP', null, 'Antiradikalisme', 'antiradikalisme');

insert into pengaturan (kunci, nilai, keterangan) values
  ('kuota_gratis_harian', '20', 'Soal latihan per hari untuk tier Gratis (reset 00.00 WIB)'),
  ('preview_pembahasan_harian', '3', 'Pembahasan penuh per hari untuk tier Gratis'),
  ('tryout_gratis_maks', '1', 'Jumlah paket tryout yang bisa dikerjakan tier Gratis'),
  ('laporan_sembunyi_min', '3', 'Jumlah laporan baru yang menyembunyikan soal otomatis'),
  ('batas_latihan_per_jam', '300', 'Batas soal latihan per jam per akun (anti-scraping)'),
  ('toleransi_simpan_detik', '5', 'Toleransi simpan jawaban setelah batas waktu server'),
  ('sesi_aktif_maks', '2', 'Maksimal sesi aktif per akun');

-- Harga indikatif PRD bagian 11. Paket musim: berakhir_pada diisi admin saat jadwal SKD jelas.
insert into paket_langganan (tier, durasi, durasi_hari, harga) values
  ('premium', 'bulan', 30, 49000),
  ('pro', 'bulan', 30, 89000);
insert into paket_langganan (tier, durasi, harga) values
  ('premium', 'musim', 129000),
  ('pro', 'musim', 229000);

-- Konfigurasi v1: aturan resmi terakhir (KepmenPANRB 321/2024). PERLU VERIFIKASI untuk TA 2026/2027.
do $$ declare k uuid; begin
  insert into konfigurasi_ujian (durasi_menit, durasi_menit_akses, perlu_verifikasi, sumber, catatan)
  values (100, 130, true, 'KepmenPANRB 321/2024 (ringkasan detikEdu)',
          'Default. Cek keputusan menteri TA 2026/2027 sebelum skor ditampilkan ke pengguna.')
  returning id into k;
  insert into konfigurasi_subtes (konfigurasi_id, subtes_kode, jumlah_soal, mode_skor, bobot_benar, bobot_salah, bobot_kosong) values
    (k, 'TWK', 30, 'benar_salah', 5, 0, 0),
    (k, 'TIU', 35, 'benar_salah', 5, 0, 0),
    (k, 'TKP', 45, 'skor_opsi', 0, 0, 0);
  insert into ambang_batas (konfigurasi_id, jenis_formasi, subtes_kode, nilai) values
    (k, 'umum', 'TWK', 65), (k, 'umum', 'TIU', 80), (k, 'umum', 'TKP', 166);
  update konfigurasi_ujian set status = 'aktif', berlaku_mulai = '2024-01-01' where id = k;
end $$;

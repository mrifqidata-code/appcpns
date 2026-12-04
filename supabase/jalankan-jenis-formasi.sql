-- Aman dijalankan berulang. Memastikan jenis formasi 'umum' ada (dipakai profil dan ambang batas).
insert into jenis_formasi (kode, nama) values ('umum', 'Formasi umum') on conflict (kode) do nothing;
select kode, nama from jenis_formasi order by kode;

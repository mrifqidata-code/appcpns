-- Aman dijalankan berulang. Memberi service_role (dipakai server aplikasi) akses ke semua tabel public.
grant usage on schema public to service_role;
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;
alter default privileges in schema public grant all on tables to service_role;
alter default privileges in schema public grant all on sequences to service_role;

insert into jenis_formasi (kode, nama) values ('umum', 'Formasi umum') on conflict (kode) do nothing;

-- Pemeriksaan: harus ada baris service_role dengan INSERT, dan satu baris 'umum'.
select grantee, privilege_type from information_schema.role_table_grants
 where table_schema = 'public' and table_name = 'jenis_formasi' and grantee = 'service_role' and privilege_type = 'INSERT';
select kode, nama from jenis_formasi order by kode;

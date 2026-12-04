-- Jalankan SEKALI di Supabase SQL Editor (bukan migrasi, karena pg_cron tidak ada di database tes).
-- Tiap 5 menit, menyelesaikan tryout yang ditinggalkan setelah waktunya habis dan menghitung skornya.
create extension if not exists pg_cron;
select cron.schedule('selesaikan-kadaluarsa', '*/5 * * * *', $$select selesaikan_kadaluarsa()$$);

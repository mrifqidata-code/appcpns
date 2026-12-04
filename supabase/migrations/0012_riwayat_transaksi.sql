-- Riwayat pembayaran milik satu pengguna, terbaru dulu. Transaksi menunggu yang sudah lewat 1 hari ditampilkan sebagai kedaluwarsa
-- (Midtrans membatalkannya di sisi mereka; barisnya di sini sengaja tidak diubah).
create function riwayat_transaksi(uid uuid, n int default 20) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('id', t.id, 'tier', p.tier, 'durasi', p.durasi, 'durasi_hari', p.durasi_hari,
      'nominal', t.nominal, 'metode', t.metode, 'dibuat', t.created_at, 'dibayar', t.dibayar_at,
      'status', case when t.status = 'menunggu' and t.created_at < now() - interval '1 day' then 'kedaluwarsa' else t.status::text end)
    order by t.created_at desc), '[]'::jsonb)
  from (select * from transaksi where user_id = uid order by created_at desc limit n) t
  join paket_langganan p on p.id = t.paket_id
$$;

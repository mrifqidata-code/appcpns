-- Midtrans menolak order_id yang sudah pernah dipakai, jadi tiap klik bayar membuat transaksi baru.
-- Transaksi lama yang tak dibayar tinggal kedaluwarsa di sisi Midtrans dan tetap berstatus menunggu di sini.
create or replace function buat_transaksi(uid uuid, p_paket uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p paket_langganan%rowtype; t transaksi%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into p from paket_langganan where id = p_paket and aktif;
  if not found then raise exception 'paket_tidak_tersedia'; end if;
  if p.durasi = 'musim' and (p.berakhir_pada is null or p.berakhir_pada <= now()) then raise exception 'paket_musim_belum_dibuka'; end if;
  insert into transaksi (user_id, paket_id, gateway, nominal) values (uid, p.id, 'midtrans', p.harga) returning * into t;
  update transaksi set gateway_ref = 'KC-' || t.id where id = t.id returning * into t;
  return jsonb_build_object('transaksi_id', t.id, 'order_id', t.gateway_ref, 'nominal', t.nominal,
    'nama', initcap(p.tier::text) || ' ' || case when p.durasi = 'bulan' then coalesce(p.durasi_hari, 30) || ' hari' else 'musim SKD' end);
end $$;

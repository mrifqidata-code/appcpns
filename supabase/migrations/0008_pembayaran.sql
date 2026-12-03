-- Langkah 7: pembayaran Midtrans. Aktivasi langganan hanya lewat proses_pembayaran (dipanggil webhook yang sudah diverifikasi tanda tangannya).

-- Membuat transaksi 'menunggu'. Nominal selalu dari harga paket di database, tidak pernah dari klien.
-- Transaksi menunggu untuk paket yang sama dipakai ulang supaya tombol bayar yang diklik berulang tidak membuat tumpukan.
create function buat_transaksi(uid uuid, p_paket uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare p paket_langganan%rowtype; t transaksi%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into p from paket_langganan where id = p_paket and aktif;
  if not found then raise exception 'paket_tidak_tersedia'; end if;
  if p.durasi = 'musim' and (p.berakhir_pada is null or p.berakhir_pada <= now()) then raise exception 'paket_musim_belum_dibuka'; end if;
  select * into t from transaksi where user_id = uid and paket_id = p.id and status = 'menunggu' and gateway = 'midtrans'
    and created_at > now() - interval '30 minutes' order by created_at desc limit 1;
  if not found then
    insert into transaksi (user_id, paket_id, gateway, nominal) values (uid, p.id, 'midtrans', p.harga) returning * into t;
    update transaksi set gateway_ref = 'KC-' || t.id where id = t.id returning * into t;
  end if;
  return jsonb_build_object('transaksi_id', t.id, 'order_id', t.gateway_ref, 'nominal', t.nominal,
    'nama', initcap(p.tier::text) || ' ' || case when p.durasi = 'bulan' then coalesce(p.durasi_hari, 30) || ' hari' else 'musim SKD' end);
end $$;

-- p_hasil: 'berhasil' | 'gagal' | 'kedaluwarsa'. Idempoten: webhook yang datang berulang tidak menggandakan langganan.
create function proses_pembayaran(p_order_id text, p_hasil text, p_nominal int, p_metode text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare t transaksi%rowtype; p paket_langganan%rowtype; v_mulai timestamptz; v_akhir timestamptz;
begin
  select * into t from transaksi where gateway = 'midtrans' and gateway_ref = p_order_id for update;
  if not found then raise exception 'transaksi_tidak_ditemukan'; end if;
  if p_nominal is distinct from t.nominal then raise exception 'nominal_tidak_cocok'; end if;
  if p_hasil not in ('berhasil', 'gagal', 'kedaluwarsa') then raise exception 'hasil_tidak_dikenal'; end if;
  if t.status = 'berhasil' then return jsonb_build_object('status', 'sudah_diproses'); end if;  -- tidak pernah turun dari berhasil
  if p_hasil <> 'berhasil' then
    update transaksi set status = p_hasil::status_transaksi, metode = coalesce(p_metode, metode) where id = t.id and status = 'menunggu';
    return jsonb_build_object('status', p_hasil);
  end if;
  select * into p from paket_langganan where id = t.paket_id;
  v_mulai := now();
  if p.durasi = 'bulan' then
    -- perpanjangan: sambung dari akhir langganan aktif tier yang sama
    select greatest(now(), coalesce(max(s.berakhir), now())) into v_mulai from subscription s join paket_langganan pl on pl.id = s.paket_id
      where s.user_id = t.user_id and s.status = 'aktif' and s.berakhir > now() and pl.tier = p.tier;
    v_akhir := v_mulai + make_interval(days => coalesce(p.durasi_hari, 30));
  else
    v_akhir := p.berakhir_pada;
    if v_akhir is null or v_akhir <= v_mulai then v_akhir := v_mulai + interval '120 days'; end if;  -- jaring pengaman bila admin lupa isi tanggal musim
  end if;
  update transaksi set status = 'berhasil', dibayar_at = now(), metode = coalesce(p_metode, metode) where id = t.id;
  insert into subscription (user_id, paket_id, transaksi_id, sumber, mulai, berakhir) values (t.user_id, t.paket_id, t.id, 'bayar', v_mulai, v_akhir);
  return jsonb_build_object('status', 'berhasil', 'berakhir', v_akhir);
end $$;

-- Status satu transaksi milik pengguna, untuk halaman setelah bayar.
create function status_transaksi_terakhir(uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(x) from (select status, created_at from transaksi where user_id = uid order by created_at desc limit 1) x
$$;


-- ===== 0006_hasil_gating =====
-- Langkah 5: ulasan hasil tryout, analitik Pro, daftar langganan. Gating tier dijaga di sini, bukan di UI.

-- Ulasan per soal setelah tryout selesai. Kunci dan jawaban boleh tampil; teks pembahasan hanya lewat buka_pembahasan (kuota Gratis).
create function pembahasan_attempt(uid uuid, p_attempt uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare a attempt%rowtype; gratis boolean := tier_pengguna(uid) = 'gratis';
begin
  select * into a from attempt where id = p_attempt and user_id = uid;
  if not found then raise exception 'attempt_tidak_ditemukan'; end if;
  if a.status = 'berjalan' then return jsonb_build_object('status', 'berjalan'); end if;
  return jsonb_build_object('status', 'ok', 'gratis', gratis,
    'sisa_jatah', case when gratis then greatest(0, pengaturan_int('preview_pembahasan_harian')
        - (select count(*) from pembahasan_dibuka where user_id = uid and tanggal = hari_ini_wib())) end,
    'soal', coalesce((select jsonb_agg(jsonb_build_object(
        'nomor', i.rn, 'soal_id', so.id, 'teks', so.teks, 'subtes', st.subtes_kode, 'sub_topik', st.nama,
        'opsi', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'teks', o.teks) order by o.label) from opsi_jawaban o where o.soal_id = so.id),
        'jawaban', j.opsi_id, 'kunci', kunci_soal(so.id),
        'ada_pembahasan', exists (select 1 from pembahasan where soal_id = so.id)) order by i.rn)
      from (select soal_id, row_number() over (order by urutan)::int rn from item_paket where paket_id = a.paket_id) i
      join soal so on so.id = i.soal_id join sub_topik st on st.id = so.sub_topik_id
      left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = so.id), '[]'::jsonb));
end $$;

-- Analitik: hanya tier Pro. Tier lain mendapat status 'terkunci' tanpa data.
create function analitik_pro(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  if tier_pengguna(uid) <> 'pro' then return jsonb_build_object('status', 'terkunci'); end if;
  return jsonb_build_object('status', 'ok',
    'tren', coalesce((select jsonb_agg(jsonb_build_object('attempt_id', a.id, 'paket', p.nama, 'ke', a.attempt_ke, 'selesai', a.selesai,
        'twk', s.skor_twk, 'tiu', s.skor_tiu, 'tkp', s.skor_tkp, 'total', s.total, 'lulus', s.lulus_ambang) order by a.selesai)
      from attempt a join skor_attempt s on s.attempt_id = a.id join paket_tryout p on p.id = a.paket_id
      where a.user_id = uid and a.status <> 'berjalan'), '[]'::jsonb),
    'sub_topik', coalesce((select jsonb_agg(jsonb_build_object('nama', nama, 'subtes', subtes, 'jumlah', n, 'persen', round(100 * nilai)::int) order by nilai, nama)
      from (select st.nama, st.subtes_kode subtes, count(*) n,
              -- TWK/TIU: proporsi benar; TKP: rata-rata skor opsi dari maksimum 5
              avg(case when st.subtes_kode = 'TKP' then coalesce(x.skor, 0) / 5.0 else case when x.benar then 1.0 else 0.0 end end) nilai
            from (select j.soal_id, o.benar, o.skor from jawaban_latihan j left join opsi_jawaban o on o.id = j.opsi_id and o.soal_id = j.soal_id where j.user_id = uid
                  union all
                  select ja.soal_id, o.benar, o.skor from jawaban_attempt ja join attempt a on a.id = ja.attempt_id and a.user_id = uid and a.status <> 'berjalan'
                  left join opsi_jawaban o on o.id = ja.opsi_id and o.soal_id = ja.soal_id) x
            join soal so on so.id = x.soal_id join sub_topik st on st.id = so.sub_topik_id
            group by st.nama, st.subtes_kode) t), '[]'::jsonb));
end $$;

-- Halaman paywall: tier aktif pengguna dan paket yang dijual.
create function daftar_langganan(uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('tier', tier_pengguna(uid),
    'berakhir', (select max(berakhir) from subscription where user_id = uid and status = 'aktif' and mulai <= now() and berakhir > now()),
    'paket', coalesce((select jsonb_agg(jsonb_build_object('id', id, 'tier', tier, 'durasi', durasi, 'durasi_hari', durasi_hari, 'berakhir_pada', berakhir_pada, 'harga', harga)
        order by tier, harga) from paket_langganan where aktif), '[]'::jsonb))
$$;

-- ===== 0007_cms =====
-- Langkah 6: CMS admin. Semua cek peran ada di sini; UI hanya memanggil.
-- super_admin lolos semua cek peran. Aturan review dua tahap tetap dijaga trigger di 0001.

create function punya_peran(uid uuid, variadic p text[]) returns boolean language sql stable as $$
  select exists (select 1 from peran_pengguna where user_id = uid and (peran = 'super_admin' or peran::text = any(p)))
$$;

-- Melempar 'tidak_berwenang' dan mencatat aktor untuk audit_log.
create function wajib_peran(uid uuid, variadic p text[] default '{}') returns void language plpgsql as $$
begin
  if not punya_peran(uid, variadic p) then raise exception 'tidak_berwenang'; end if;
  perform set_config('app.aktor_id', uid::text, true);
end $$;

create function peran_saya(uid uuid) returns text[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(peran::text order by peran::text), '{}') from peran_pengguna where user_id = uid
$$;

-- ───────── Soal ─────────
-- p_opsi: [{label, teks, benar, skor}]. Kolom yang tidak relevan untuk subtesnya dibuang (TWK/TIU pakai benar, TKP pakai skor).
create function cms_simpan_soal(uid uuid, p_id uuid, p_sub_topik uuid, p_teks text, p_kesulitan int, p_sumber text,
                                p_opsi jsonb, p_pembahasan text, p_rujukan text) returns uuid
language plpgsql security definer set search_path = public as $$
declare s soal%rowtype; v_id uuid; v_tkp boolean; o jsonb;
begin
  perform wajib_peran(uid, 'editor_konten');
  if coalesce(trim(p_teks), '') = '' then raise exception 'teks_kosong'; end if;
  select st.subtes_kode = 'TKP' into v_tkp from sub_topik st where st.id = p_sub_topik;
  if v_tkp is null then raise exception 'sub_topik_tidak_ada'; end if;
  if p_id is null then
    insert into soal (sub_topik_id, teks, kesulitan, sumber, penulis_id)
    values (p_sub_topik, p_teks, coalesce(p_kesulitan, 2), nullif(p_sumber, ''), uid) returning id into v_id;
  else
    select * into s from soal where id = p_id for update;
    if not found then raise exception 'soal_tidak_ada'; end if;
    if s.status not in ('draf', 'ditolak') then raise exception 'soal_tidak_bisa_diedit'; end if;
    v_id := p_id;
    -- soal ditolak yang diperbaiki masuk versi baru supaya reviewnya dihitung ulang
    update soal set sub_topik_id = p_sub_topik, teks = p_teks, kesulitan = coalesce(p_kesulitan, 2), sumber = nullif(p_sumber, ''),
      status = 'draf', versi = s.versi + case when s.status = 'ditolak' then 1 else 0 end where id = v_id;
  end if;
  delete from opsi_jawaban where soal_id = v_id;
  for o in select * from jsonb_array_elements(coalesce(p_opsi, '[]'::jsonb)) loop
    insert into opsi_jawaban (soal_id, label, teks, benar, skor)
    values (v_id, o ->> 'label', o ->> 'teks',
            case when v_tkp then false else coalesce((o ->> 'benar')::boolean, false) end,
            case when v_tkp then nullif(o ->> 'skor', '')::smallint end);
  end loop;
  if coalesce(trim(p_pembahasan), '') = '' then
    delete from pembahasan where soal_id = v_id;
  else
    insert into pembahasan (soal_id, teks, rujukan) values (v_id, p_pembahasan, nullif(p_rujukan, ''))
    on conflict (soal_id) do update set teks = excluded.teks, rujukan = excluded.rujukan;
  end if;
  return v_id;
end $$;

-- Draf lengkap diajukan ke review tahap 1. Kelengkapan dicek di sini supaya reviewer tidak menerima soal rusak.
create function cms_ajukan_soal(uid uuid, p_soal uuid) returns void
language plpgsql security definer set search_path = public as $$
declare s soal%rowtype; v_subtes text;
begin
  perform wajib_peran(uid, 'editor_konten');
  select * into s from soal where id = p_soal for update;
  if not found then raise exception 'soal_tidak_ada'; end if;
  if s.status <> 'draf' then raise exception 'soal_bukan_draf'; end if;
  select subtes_kode into v_subtes from sub_topik where id = s.sub_topik_id;
  if (select count(*) from opsi_jawaban where soal_id = s.id and coalesce(trim(teks), '') <> '') <> 5 then raise exception 'soal harus punya 5 opsi terisi'; end if;
  if v_subtes = 'TKP' then
    if (select count(distinct skor) from opsi_jawaban where soal_id = s.id and skor is not null) <> 5 then raise exception 'soal TKP harus punya skor 1-5 yang berbeda di tiap opsi'; end if;
  elsif (select count(*) from opsi_jawaban where soal_id = s.id and benar) <> 1 then raise exception 'soal harus punya tepat satu kunci'; end if;
  if not exists (select 1 from pembahasan where soal_id = s.id) then raise exception 'soal wajib punya pembahasan'; end if;
  update soal set status = 'review_1' where id = s.id;
end $$;

create function cms_review(uid uuid, p_soal uuid, p_tahap int, p_keputusan text, p_catatan text default null) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'reviewer');
  if p_keputusan = 'tolak' and coalesce(trim(p_catatan), '') = '' then raise exception 'catatan_wajib_saat_menolak'; end if;
  insert into review_soal (soal_id, tahap, soal_versi, reviewer_id, keputusan, catatan)
  values (p_soal, p_tahap, 0, uid, p_keputusan, nullif(p_catatan, ''));  -- soal_versi diisi trigger
end $$;

create function cms_daftar_soal(uid uuid, p_status text default null) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'editor_konten', 'reviewer');
  return coalesce((select jsonb_agg(jsonb_build_object('id', x.id, 'status', x.status, 'versi', x.versi, 'teks', left(x.teks, 140),
      'subtes', x.subtes, 'sub_topik', x.nama, 'milikku', x.penulis_id = uid) order by x.created_at desc)
    from (select so.*, st.subtes_kode subtes, st.nama from soal so join sub_topik st on st.id = so.sub_topik_id
          where p_status is null or so.status::text = p_status order by so.created_at desc limit 200) x), '[]'::jsonb);
end $$;

-- Antrean reviewer: soal orang lain. Tahap 2 hanya untuk reviewer yang bukan reviewer tahap 1 versi itu.
create function cms_antrean_review(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'reviewer');
  return coalesce((select jsonb_agg(jsonb_build_object('id', so.id, 'tahap', case when so.status = 'review_1' then 1 else 2 end,
      'versi', so.versi, 'teks', left(so.teks, 140), 'subtes', st.subtes_kode, 'sub_topik', st.nama) order by so.created_at)
    from soal so join sub_topik st on st.id = so.sub_topik_id
    where so.status in ('review_1', 'review_2') and so.penulis_id <> uid
      and not exists (select 1 from review_soal r where r.soal_id = so.id and r.soal_versi = so.versi and r.reviewer_id = uid)), '[]'::jsonb);
end $$;

create function cms_detail_soal(uid uuid, p_soal uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform wajib_peran(uid, 'editor_konten', 'reviewer');
  select jsonb_build_object('id', so.id, 'status', so.status, 'versi', so.versi, 'teks', so.teks, 'kesulitan', so.kesulitan, 'sumber', so.sumber,
      'sub_topik_id', so.sub_topik_id, 'subtes', st.subtes_kode, 'sub_topik', st.nama, 'milikku', so.penulis_id = uid,
      'opsi', (select coalesce(jsonb_agg(jsonb_build_object('label', o.label, 'teks', o.teks, 'benar', o.benar, 'skor', o.skor) order by o.label), '[]'::jsonb) from opsi_jawaban o where o.soal_id = so.id),
      'pembahasan', (select to_jsonb(p) - 'soal_id' from pembahasan p where p.soal_id = so.id),
      'review', (select coalesce(jsonb_agg(jsonb_build_object('tahap', rv.tahap, 'versi', rv.soal_versi, 'keputusan', rv.keputusan, 'catatan', rv.catatan, 'saya', rv.reviewer_id = uid) order by rv.created_at), '[]'::jsonb) from review_soal rv where rv.soal_id = so.id))
    into r from soal so join sub_topik st on st.id = so.sub_topik_id where so.id = p_soal;
  if r is null then raise exception 'soal_tidak_ada'; end if;
  return r;
end $$;

-- Soal yang disembunyikan karena laporan: valid -> perlu perbaikan (ditolak), tidak valid -> terbit lagi.
create function cms_tinjau_laporan(uid uuid, p_soal uuid, p_valid boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'reviewer');
  if not exists (select 1 from soal where id = p_soal and status = 'disembunyikan') then raise exception 'soal_tidak_disembunyikan'; end if;
  update laporan_soal set status = case when p_valid then 'valid' else 'tidak_valid' end where soal_id = p_soal and status = 'baru';
  update soal set status = case when p_valid then 'ditolak'::status_soal else 'terbit'::status_soal end where id = p_soal;
end $$;

-- ───────── Konfigurasi ujian (hanya super_admin) ─────────
create function cms_daftar_konfigurasi(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform wajib_peran(uid);
  return coalesce((select jsonb_agg(jsonb_build_object('id', k.id, 'versi', k.versi, 'status', k.status, 'berlaku_mulai', k.berlaku_mulai,
      'durasi_menit', k.durasi_menit, 'perlu_verifikasi', k.perlu_verifikasi, 'berlaku_sekarang', k.id = konfigurasi_aktif(),
      'jumlah_soal', (select sum(jumlah_soal) from konfigurasi_subtes where konfigurasi_id = k.id)) order by k.versi desc)
    from konfigurasi_ujian k), '[]'::jsonb);
end $$;

create function cms_detail_konfigurasi(uid uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform wajib_peran(uid);
  select jsonb_build_object('id', k.id, 'versi', k.versi, 'status', k.status, 'berlaku_mulai', k.berlaku_mulai, 'durasi_menit', k.durasi_menit,
      'durasi_menit_akses', k.durasi_menit_akses, 'perlu_verifikasi', k.perlu_verifikasi, 'sumber', k.sumber, 'catatan', k.catatan,
      'subtes', (select coalesce(jsonb_agg(to_jsonb(s) - 'konfigurasi_id' order by s.subtes_kode), '[]'::jsonb) from konfigurasi_subtes s where s.konfigurasi_id = k.id),
      'ambang', (select coalesce(jsonb_agg(to_jsonb(a) - 'konfigurasi_id' order by a.jenis_formasi, a.subtes_kode), '[]'::jsonb) from ambang_batas a where a.konfigurasi_id = k.id),
      'formasi', (select jsonb_agg(to_jsonb(f) order by f.kode) from jenis_formasi f))
    into r from konfigurasi_ujian k where k.id = p_id;
  if r is null then raise exception 'konfigurasi_tidak_ada'; end if;
  return r;
end $$;

-- Draf baru disalin dari versi aktif (atau versi yang ditunjuk), lalu diedit. Versi aktif tidak pernah diubah.
create function cms_buat_konfigurasi(uid uuid, p_dari uuid default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare src uuid := coalesce(p_dari, konfigurasi_aktif()); v uuid;
begin
  perform wajib_peran(uid);
  if src is null then raise exception 'konfigurasi_sumber_tidak_ada'; end if;
  insert into konfigurasi_ujian (durasi_menit, durasi_menit_akses, perlu_verifikasi, sumber, catatan, dibuat_oleh)
  select durasi_menit, durasi_menit_akses, perlu_verifikasi, sumber, catatan, uid from konfigurasi_ujian where id = src returning id into v;
  insert into konfigurasi_subtes select v, subtes_kode, jumlah_soal, mode_skor, bobot_benar, bobot_salah, bobot_kosong from konfigurasi_subtes where konfigurasi_id = src;
  insert into ambang_batas select v, jenis_formasi, subtes_kode, nilai from ambang_batas where konfigurasi_id = src;
  return v;
end $$;

-- p_data: {durasi_menit, durasi_menit_akses, perlu_verifikasi, sumber, catatan, berlaku_mulai, subtes:[...], ambang:[...]}. Hanya draf.
create function cms_simpan_konfigurasi(uid uuid, p_id uuid, p_data jsonb) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid);
  update konfigurasi_ujian set durasi_menit = (p_data ->> 'durasi_menit')::int, durasi_menit_akses = nullif(p_data ->> 'durasi_menit_akses', '')::int,
    perlu_verifikasi = coalesce((p_data ->> 'perlu_verifikasi')::boolean, false), sumber = nullif(p_data ->> 'sumber', ''),
    catatan = nullif(p_data ->> 'catatan', ''), berlaku_mulai = nullif(p_data ->> 'berlaku_mulai', '')::timestamptz where id = p_id;
  if not found then raise exception 'konfigurasi_tidak_ada'; end if;
  delete from konfigurasi_subtes where konfigurasi_id = p_id;
  insert into konfigurasi_subtes select p_id, x.subtes_kode, x.jumlah_soal, x.mode_skor, coalesce(x.bobot_benar, 0), coalesce(x.bobot_salah, 0), coalesce(x.bobot_kosong, 0)
    from jsonb_to_recordset(coalesce(p_data -> 'subtes', '[]')) as x(subtes_kode text, jumlah_soal int, mode_skor text, bobot_benar int, bobot_salah int, bobot_kosong int);
  delete from ambang_batas where konfigurasi_id = p_id;
  insert into ambang_batas select p_id, x.jenis_formasi, x.subtes_kode, x.nilai
    from jsonb_to_recordset(coalesce(p_data -> 'ambang', '[]')) as x(jenis_formasi text, subtes_kode text, nilai int);
end $$;

-- Trigger di 0001 memvalidasi kelengkapan dan mengunci versi setelah aktif.
create function cms_aktifkan_konfigurasi(uid uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid);
  update konfigurasi_ujian set status = 'aktif' where id = p_id and status = 'draf';
  if not found then raise exception 'konfigurasi_bukan_draf'; end if;
end $$;

create function cms_hapus_draf_konfigurasi(uid uuid, p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid);
  delete from konfigurasi_ujian where id = p_id;
end $$;

-- ===== 0008_pembayaran =====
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

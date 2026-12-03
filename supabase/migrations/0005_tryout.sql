-- Tryout mode CAT: mulai, soal per halaman tanpa kunci, simpan jawaban, selesai, skor terhadap ambang konfigurasi.
-- Durasi, jumlah soal, bobot, dan ambang batas semuanya dibaca dari konfigurasi yang tersimpan di attempt.

alter table jawaban_attempt add column klien_ts bigint not null default 0;  -- urutan di klien; retry lama tidak menimpa yang baru

create function hitung_skor_attempt(p_attempt uuid) returns void language plpgsql security definer set search_path = public as $$
declare
  a attempt%rowtype; v_jenis text; r record; v_detail jsonb := '{}';
  v_b int; v_s int; v_k int; v_jml int; v_sum int; v_skor int; v_amb int; v_total int := 0; v_lulus boolean := true;
  v_rata numeric;
begin
  select * into a from attempt where id = p_attempt;
  select coalesce(jenis_formasi, 'umum') into v_jenis from profil where user_id = a.user_id;
  v_jenis := coalesce(v_jenis, 'umum');
  if not exists (select 1 from ambang_batas where konfigurasi_id = a.konfigurasi_id and jenis_formasi = v_jenis) then v_jenis := 'umum'; end if;

  for r in select ks.* from konfigurasi_subtes ks join subtes s on s.kode = ks.subtes_kode
           where ks.konfigurasi_id = a.konfigurasi_id order by s.urutan loop
    with it as (
      select o.benar, o.skor, j.opsi_id
      from item_paket i
      join soal so on so.id = i.soal_id join sub_topik st on st.id = so.sub_topik_id
      left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = i.soal_id
      left join opsi_jawaban o on o.id = j.opsi_id
      where i.paket_id = a.paket_id and st.subtes_kode = r.subtes_kode)
    select count(*) filter (where opsi_id is not null and benar),
           count(*) filter (where opsi_id is not null and not coalesce(benar, false)),
           count(*) filter (where opsi_id is null),
           coalesce(sum(skor), 0), count(*)
      into v_b, v_s, v_k, v_sum, v_jml from it;
    v_skor := case r.mode_skor
      when 'benar_salah' then v_b * r.bobot_benar + v_s * r.bobot_salah + v_k * r.bobot_kosong
      else v_sum + v_k * r.bobot_kosong end;
    select nilai into v_amb from ambang_batas where konfigurasi_id = a.konfigurasi_id and jenis_formasi = v_jenis and subtes_kode = r.subtes_kode;
    v_detail := v_detail || jsonb_build_object(r.subtes_kode, jsonb_build_object(
      'skor', v_skor, 'ambang', v_amb, 'lulus', v_skor >= coalesce(v_amb, 0), 'jumlah', v_jml,
      'dijawab', v_jml - v_k, 'kosong', v_k,
      'benar', case when r.mode_skor = 'benar_salah' then v_b end,
      'salah', case when r.mode_skor = 'benar_salah' then v_s end));
    v_total := v_total + v_skor;
    v_lulus := v_lulus and v_skor >= coalesce(v_amb, 0);
  end loop;

  select avg(waktu_detik) into v_rata from jawaban_attempt where attempt_id = a.id and waktu_detik is not null;
  v_detail := jsonb_build_object('subtes', v_detail, 'jenis_formasi', v_jenis, 'rata_detik', round(v_rata, 1),
    'konfigurasi_versi', (select versi from konfigurasi_ujian where id = a.konfigurasi_id), 'mode_akses', a.mode_akses);

  insert into skor_attempt (attempt_id, skor_twk, skor_tiu, skor_tkp, total, lulus_ambang, detail)
  values (a.id, coalesce((v_detail #>> '{subtes,TWK,skor}')::int, 0), coalesce((v_detail #>> '{subtes,TIU,skor}')::int, 0),
          coalesce((v_detail #>> '{subtes,TKP,skor}')::int, 0), v_total, v_lulus, v_detail)
  on conflict (attempt_id) do update set skor_twk = excluded.skor_twk, skor_tiu = excluded.skor_tiu, skor_tkp = excluded.skor_tkp,
    total = excluded.total, lulus_ambang = excluded.lulus_ambang, detail = excluded.detail, dihitung_at = now();
end $$;

create function selesaikan_internal(p_attempt uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  update attempt set status = case when now() > batas_waktu then 'waktu_habis'::status_attempt else 'selesai'::status_attempt end,
                     selesai = least(now(), batas_waktu)
  where id = p_attempt and status = 'berjalan';
  if found then perform hitung_skor_attempt(p_attempt); end if;
end $$;

-- Gating tier dan jadwal: satu sumber untuk daftar paket dan mulai_tryout.
create function boleh_mulai(uid uuid, pk paket_tryout) returns text language plpgsql stable as $$
declare t tier_langganan := tier_pengguna(uid);
begin
  if pk.jadwal_buka is not null and now() < pk.jadwal_buka then return 'belum_buka'; end if;
  if pk.jadwal_tutup is not null and now() > pk.jadwal_tutup then return 'sudah_tutup'; end if;
  if t = 'gratis' then
    if pk.min_tier <> 'gratis' or (select count(*) from attempt where user_id = uid) >= pengaturan_int('tryout_gratis_maks') then return 'terkunci'; end if;
  elsif pk.min_tier > t then
    return 'terkunci';
  end if;
  return 'ok';
end $$;

create function mulai_tryout(uid uuid, p_paket uuid, p_akses boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pk paket_tryout%rowtype; v_gate text; run attempt%rowtype; kid uuid; kf konfigurasi_ujian%rowtype; dur int; n int; r record; v_id uuid;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into run from attempt where user_id = uid and status = 'berjalan';
  if found then
    if now() <= run.batas_waktu then return jsonb_build_object('status', 'lanjut', 'attempt_id', run.id); end if;
    perform selesaikan_internal(run.id);
  end if;
  select * into pk from paket_tryout where id = p_paket and status = 'terbit';
  if not found then return jsonb_build_object('status', 'tidak_tersedia'); end if;
  v_gate := boleh_mulai(uid, pk);
  if v_gate <> 'ok' then return jsonb_build_object('status', v_gate); end if;

  kid := coalesce(pk.konfigurasi_id, konfigurasi_aktif(now()));
  if kid is null then raise exception 'konfigurasi_tidak_ada'; end if;
  select * into kf from konfigurasi_ujian where id = kid;
  for r in select subtes_kode, jumlah_soal from konfigurasi_subtes where konfigurasi_id = kid loop
    select count(*) into n from item_paket i join soal s on s.id = i.soal_id join sub_topik st on st.id = s.sub_topik_id
     where i.paket_id = pk.id and st.subtes_kode = r.subtes_kode;
    if n <> r.jumlah_soal then raise exception 'paket_tidak_sesuai_konfigurasi'; end if;
  end loop;
  if (select count(*) from item_paket where paket_id = pk.id) <> (select sum(jumlah_soal) from konfigurasi_subtes where konfigurasi_id = kid) then
    raise exception 'paket_tidak_sesuai_konfigurasi';
  end if;

  dur := case when p_akses and kf.durasi_menit_akses is not null then kf.durasi_menit_akses else kf.durasi_menit end;
  insert into attempt (user_id, paket_id, konfigurasi_id, attempt_ke, mulai, batas_waktu, mode_akses)
  values (uid, pk.id, kid, (select coalesce(max(attempt_ke), 0) + 1 from attempt where user_id = uid and paket_id = pk.id),
          now(), now() + make_interval(mins => dur), p_akses and kf.durasi_menit_akses is not null)
  returning id into v_id;
  return jsonb_build_object('status', 'ok', 'attempt_id', v_id, 'durasi_detik', dur * 60);
end $$;

create function sisa_detik(p_batas timestamptz) returns int language sql stable as $$
  select greatest(0, ceil(extract(epoch from (p_batas - now()))))::int
$$;

-- Satu halaman soal tryout (default 10), tanpa kunci. Setelah waktu habis attempt diselesaikan dan 'waktu_habis' dilempar.
create function soal_attempt(uid uuid, p_attempt uuid, p_hal int, p_per int default 10) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a attempt%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into a from attempt where id = p_attempt and user_id = uid;
  if not found then raise exception 'attempt_tidak_ditemukan'; end if;
  if a.status <> 'berjalan' then return jsonb_build_object('status', 'selesai'); end if;
  -- dikembalikan sebagai status, bukan exception: exception akan membatalkan penyelesaian attempt
  if now() > a.batas_waktu then perform selesaikan_internal(a.id); return jsonb_build_object('status', 'waktu_habis'); end if;
  return jsonb_build_object('status', 'ok', 'sisa_detik', sisa_detik(a.batas_waktu), 'soal', coalesce((
    select jsonb_agg(x order by (x ->> 'nomor')::int) from (
      select jsonb_build_object('nomor', rn, 'soal_id', so.id, 'teks', so.teks, 'gambar_url', so.gambar_url,
        'subtes', st.subtes_kode, 'sub_topik', st.nama,
        'opsi', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'teks', o.teks) order by o.label) from opsi_jawaban o where o.soal_id = so.id),
        'opsi_id', j.opsi_id, 'ragu', coalesce(j.ragu, false)) x
      from (select soal_id, row_number() over (order by urutan)::int rn from item_paket where paket_id = a.paket_id) i
      join soal so on so.id = i.soal_id join sub_topik st on st.id = so.sub_topik_id
      left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = so.id
      where rn > (p_hal - 1) * p_per and rn <= p_hal * p_per) q), '[]'::jsonb));
end $$;

-- Ringkasan untuk panel nomor: sisa waktu, nomor yang dijawab dan ragu, rentang tiap subtes.
create function status_attempt(uid uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a attempt%rowtype;
begin
  select * into a from attempt where id = p_attempt and user_id = uid;
  if not found then raise exception 'attempt_tidak_ditemukan'; end if;
  if a.status = 'berjalan' and now() > a.batas_waktu then perform selesaikan_internal(a.id); select * into a from attempt where id = a.id; end if;
  return jsonb_build_object('status', a.status, 'sisa_detik', case when a.status = 'berjalan' then sisa_detik(a.batas_waktu) else 0 end,
    'total', (select count(*) from item_paket where paket_id = a.paket_id),
    'dijawab', coalesce((select jsonb_agg(rn order by rn) from (select row_number() over (order by i.urutan)::int rn, j.opsi_id
        from item_paket i left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = i.soal_id where i.paket_id = a.paket_id) z where opsi_id is not null), '[]'),
    'ragu', coalesce((select jsonb_agg(rn order by rn) from (select row_number() over (order by i.urutan)::int rn, j.ragu
        from item_paket i left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = i.soal_id where i.paket_id = a.paket_id) z where ragu), '[]'),
    'subtes', (select jsonb_agg(jsonb_build_object('kode', k, 'dari', mn, 'sampai', mx) order by mn)
        from (select st.subtes_kode k, min(rn) mn, max(rn) mx from (select soal_id, row_number() over (order by urutan)::int rn from item_paket where paket_id = a.paket_id) i
              join soal so on so.id = i.soal_id join sub_topik st on st.id = so.sub_topik_id group by st.subtes_kode) g));
end $$;

create function simpan_jawaban(uid uuid, p_attempt uuid, p_soal uuid, p_opsi uuid, p_ragu boolean, p_waktu int, p_ts bigint default 0) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a attempt%rowtype;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into a from attempt where id = p_attempt and user_id = uid;
  if not found then raise exception 'attempt_tidak_ditemukan'; end if;
  if a.status <> 'berjalan' or now() > a.batas_waktu + make_interval(secs => coalesce(pengaturan_int('toleransi_simpan_detik'), 0)) then
    perform selesaikan_internal(a.id);
    return jsonb_build_object('status', 'waktu_habis');
  end if;
  insert into jawaban_attempt (attempt_id, soal_id, opsi_id, ragu, waktu_detik, klien_ts)
  values (p_attempt, p_soal, p_opsi, coalesce(p_ragu, false), p_waktu, p_ts)
  on conflict (attempt_id, soal_id) do update set opsi_id = excluded.opsi_id, ragu = excluded.ragu,
    waktu_detik = excluded.waktu_detik, klien_ts = excluded.klien_ts
    where excluded.klien_ts >= jawaban_attempt.klien_ts;
  return jsonb_build_object('status', 'ok', 'sisa_detik', sisa_detik(a.batas_waktu));
end $$;

create function hasil_attempt(uid uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare a attempt%rowtype; s skor_attempt%rowtype;
begin
  select * into a from attempt where id = p_attempt and user_id = uid;
  if not found then raise exception 'attempt_tidak_ditemukan'; end if;
  if a.status = 'berjalan' then raise exception 'belum_selesai'; end if;
  select * into s from skor_attempt where attempt_id = a.id;
  return jsonb_build_object('attempt_id', a.id, 'status', a.status, 'paket', (select nama from paket_tryout where id = a.paket_id),
    'attempt_ke', a.attempt_ke, 'mulai', a.mulai, 'selesai', a.selesai,
    'skor_twk', s.skor_twk, 'skor_tiu', s.skor_tiu, 'skor_tkp', s.skor_tkp, 'total', s.total, 'lulus', s.lulus_ambang, 'detail', s.detail);
end $$;

create function selesaikan_tryout(uid uuid, p_attempt uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if not exists (select 1 from attempt where id = p_attempt and user_id = uid) then raise exception 'attempt_tidak_ditemukan'; end if;
  perform selesaikan_internal(p_attempt);
  return hasil_attempt(uid, p_attempt);
end $$;

-- Untuk dijadwalkan (cron): selesaikan attempt yang ditinggalkan setelah waktunya habis.
create function selesaikan_kadaluarsa() returns int language plpgsql security definer set search_path = public as $$
declare r record; n int := 0;
begin
  for r in select id from attempt where status = 'berjalan'
           and now() > batas_waktu + make_interval(secs => coalesce(pengaturan_int('toleransi_simpan_detik'), 0)) loop
    perform selesaikan_internal(r.id); n := n + 1;
  end loop;
  return n;
end $$;

create function daftar_paket(uid uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object(
    'id', p.id, 'nama', p.nama, 'tipe', p.tipe, 'min_tier', p.min_tier,
    'jumlah_soal', (select count(*) from item_paket where paket_id = p.id),
    'durasi_menit', (select durasi_menit from konfigurasi_ujian where id = coalesce(p.konfigurasi_id, konfigurasi_aktif())),
    'status', boleh_mulai(uid, p),
    'percobaan', (select count(*) from attempt where user_id = uid and paket_id = p.id),
    'berjalan', (select id from attempt where user_id = uid and paket_id = p.id and status = 'berjalan' and now() <= batas_waktu)
  ) order by p.nama), '[]'::jsonb)
  from paket_tryout p where p.status = 'terbit'
$$;

-- Gratis hanya melihat skor terakhir; Premium dan Pro semua riwayat.
create function riwayat_tryout(uid uuid, n int default 20) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(x), '[]'::jsonb) from (
    select jsonb_build_object('attempt_id', a.id, 'paket', p.nama, 'attempt_ke', a.attempt_ke, 'selesai', a.selesai,
                              'total', s.total, 'lulus', s.lulus_ambang) x
    from attempt a join paket_tryout p on p.id = a.paket_id join skor_attempt s on s.attempt_id = a.id
    where a.user_id = uid and a.status <> 'berjalan'
    order by a.selesai desc
    limit case when tier_pengguna(uid) = 'gratis' then 1 else n end) q
$$;

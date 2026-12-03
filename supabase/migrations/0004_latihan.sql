-- Latihan per sub-topik: pemilihan soal tanpa pengulangan, kuota harian, pembahasan bertingkat.
-- Soal yang dikirim ke klien tidak pernah memuat kunci; kunci baru keluar setelah soal dijawab.

alter table jawaban_latihan add column skor smallint;

create table soal_disajikan (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users(id) on delete cascade,
  soal_id uuid not null references soal(id),
  waktu timestamptz not null default now()
);
create index on soal_disajikan (user_id, waktu);
create index on soal_disajikan (user_id, soal_id);
alter table soal_disajikan enable row level security;

create function pengaturan_int(k text) returns int language sql stable as $$
  select (nilai #>> '{}')::int from pengaturan where kunci = k
$$;

create function hari_ini_wib() returns date language sql stable as $$
  select (now() at time zone 'Asia/Jakarta')::date
$$;

-- batas/sisa null = tanpa batas (Premium, Pro).
create function kuota_latihan(uid uuid)
returns table (tier tier_langganan, batas int, terpakai int, sisa int) language sql stable as $$
  with x as (
    select tier_pengguna(uid) t,
           (select count(*)::int from jawaban_latihan where user_id = uid and tanggal = hari_ini_wib()) n
  )
  select t,
         case when t = 'gratis' then pengaturan_int('kuota_gratis_harian') end,
         n,
         case when t = 'gratis' then greatest(pengaturan_int('kuota_gratis_harian') - n, 0) end
  from x
$$;

create function kunci_soal(p_soal uuid) returns jsonb language sql stable as $$
  select case when st.subtes_kode = 'TKP'
    then jsonb_build_object('skor', (select jsonb_object_agg(id::text, skor) from opsi_jawaban where soal_id = s.id))
    else jsonb_build_object('opsi_id', (select id from opsi_jawaban where soal_id = s.id and benar)) end
  from soal s join sub_topik st on st.id = s.sub_topik_id where s.id = p_soal
$$;

-- Soal baru dulu (acak), sesudah bank sub-topik habis diulang dari yang terlama dijawab.
create function ambil_soal_latihan(uid uuid, p_slug text, n int default 10)
returns table (soal_id uuid, teks text, gambar_url text, opsi jsonb)
language plpgsql security definer set search_path = public as $$
#variable_conflict use_column
declare k record; maks int := pengaturan_int('batas_latihan_per_jam'); lim int;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if (select count(*) from soal_disajikan where user_id = uid and waktu > now() - interval '1 hour') >= maks then
    raise exception 'batas_per_jam';
  end if;
  select * into k from kuota_latihan(uid);
  lim := least(n, coalesce(k.sisa, n), 20);
  if lim <= 0 then return; end if;
  return query
  with pilih as (
    select s.id from soal s join sub_topik st on st.id = s.sub_topik_id
    left join lateral (select max(dijawab_at) t from jawaban_latihan j where j.user_id = uid and j.soal_id = s.id) l on true
    where st.slug = p_slug and s.status = 'terbit'
    order by l.t nulls first, random() limit lim
  ), catat as (
    insert into soal_disajikan (user_id, soal_id) select uid, id from pilih returning soal_id
  )
  select s.id, s.teks, s.gambar_url,
         (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'teks', o.teks) order by o.label)
            from opsi_jawaban o where o.soal_id = s.id)
  from soal s join catat c on c.soal_id = s.id;
end $$;

create function jawab_latihan(uid uuid, p_soal uuid, p_opsi uuid, p_waktu int default null)
returns jsonb language plpgsql security definer set search_path = public as $$
declare k record; o opsi_jawaban%rowtype; tkp boolean; v_benar boolean; v_skor smallint; sisa int;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  select * into o from opsi_jawaban where id = p_opsi and soal_id = p_soal;
  if not found then raise exception 'opsi_tidak_valid'; end if;
  if not exists (select 1 from soal where id = p_soal and status = 'terbit') then raise exception 'soal_tidak_tersedia'; end if;
  if not exists (select 1 from soal_disajikan where user_id = uid and soal_id = p_soal) then raise exception 'soal_belum_disajikan'; end if;
  if (select count(*) from jawaban_latihan where user_id = uid and dijawab_at > now() - interval '1 hour') >= pengaturan_int('batas_latihan_per_jam') then
    raise exception 'batas_per_jam';
  end if;
  select * into k from kuota_latihan(uid);
  if k.sisa is not null and k.sisa <= 0 then return jsonb_build_object('status', 'kuota_habis'); end if;
  select st.subtes_kode = 'TKP' into tkp from soal s join sub_topik st on st.id = s.sub_topik_id where s.id = p_soal;
  if tkp then v_skor := o.skor; else v_benar := o.benar; end if;
  insert into jawaban_latihan (user_id, soal_id, opsi_id, benar, skor, waktu_detik) values (uid, p_soal, p_opsi, v_benar, v_skor, p_waktu);
  select * into k from kuota_latihan(uid);
  return jsonb_build_object('status', 'ok', 'benar', v_benar, 'skor', v_skor, 'kunci', kunci_soal(p_soal), 'sisa', k.sisa);
end $$;

-- Gratis: pembahasan penuh sejumlah pengaturan.preview_pembahasan_harian soal per hari, selebihnya cuplikan 2 baris.
-- Hanya soal yang sudah dijawab di latihan atau ada di tryout yang sudah selesai.
create function buka_pembahasan(uid uuid, p_soal uuid) returns jsonb
language plpgsql security definer set search_path = public as $$
declare pb pembahasan%rowtype; penuh boolean := false; sudah boolean; n int;
begin
  perform pg_advisory_xact_lock(hashtext(uid::text));
  if not exists (select 1 from jawaban_latihan where user_id = uid and soal_id = p_soal)
     and not exists (select 1 from attempt a join item_paket i on i.paket_id = a.paket_id
                     where a.user_id = uid and i.soal_id = p_soal and a.status <> 'berjalan') then
    return jsonb_build_object('status', 'belum_boleh');
  end if;
  select * into pb from pembahasan where soal_id = p_soal;
  if not found then return jsonb_build_object('status', 'tidak_ada'); end if;
  if tier_pengguna(uid) <> 'gratis' then
    penuh := true;
  else
    select exists (select 1 from pembahasan_dibuka where user_id = uid and soal_id = p_soal and tanggal = hari_ini_wib()) into sudah;
    select count(*) into n from pembahasan_dibuka where user_id = uid and tanggal = hari_ini_wib();
    if sudah then penuh := true;
    elsif n < pengaturan_int('preview_pembahasan_harian') then
      insert into pembahasan_dibuka (user_id, soal_id) values (uid, p_soal);
      penuh := true;
    end if;
  end if;
  if penuh then
    return jsonb_build_object('status', 'ok', 'teks', pb.teks, 'langkah', pb.langkah, 'rujukan', pb.rujukan, 'kunci', kunci_soal(p_soal));
  end if;
  return jsonb_build_object('status', 'terkunci', 'kunci', kunci_soal(p_soal),
    'cuplikan', concat_ws(E'\n', split_part(pb.teks, E'\n', 1), nullif(split_part(pb.teks, E'\n', 2), '')));
end $$;

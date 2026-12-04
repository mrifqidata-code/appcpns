-- CMS paket tryout. Jumlah soal per subtes selalu dibaca dari konfigurasi (milik paket, atau yang aktif).

-- Selisih komposisi paket terhadap konfigurasi: satu baris per subtes (jumlah ada, jumlah yang diminta).
create function komposisi_paket(p_paket uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('subtes', ks.subtes_kode, 'ada', (
      select count(*) from item_paket i join soal s on s.id = i.soal_id join sub_topik st on st.id = s.sub_topik_id
      where i.paket_id = pk.id and st.subtes_kode = ks.subtes_kode), 'target', ks.jumlah_soal) order by sb.urutan), '[]'::jsonb)
  from paket_tryout pk
  join konfigurasi_subtes ks on ks.konfigurasi_id = coalesce(pk.konfigurasi_id, konfigurasi_aktif(now()))
  join subtes sb on sb.kode = ks.subtes_kode
  where pk.id = p_paket
$$;

create function paket_sesuai(p_paket uuid) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(bool_and((x ->> 'ada')::int = (x ->> 'target')::int), false) and
         (select count(*) from item_paket where paket_id = p_paket) = coalesce(sum((x ->> 'target')::int), 0)
  from jsonb_array_elements(komposisi_paket(p_paket)) x
$$;

create function cms_daftar_paket(uid uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'editor_konten');
  return coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama, 'min_tier', p.min_tier, 'status', p.status,
      'jumlah_soal', (select count(*) from item_paket where paket_id = p.id), 'sesuai', paket_sesuai(p.id)) order by p.nama) from paket_tryout p), '[]'::jsonb);
end $$;

create function cms_detail_paket(uid uuid, p_id uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform wajib_peran(uid, 'editor_konten');
  select jsonb_build_object('id', p.id, 'nama', p.nama, 'min_tier', p.min_tier, 'status', p.status, 'jadwal_buka', p.jadwal_buka, 'jadwal_tutup', p.jadwal_tutup,
      'komposisi', komposisi_paket(p.id), 'sesuai', paket_sesuai(p.id)) into r from paket_tryout p where p.id = p_id;
  if r is null then raise exception 'paket_tidak_ditemukan'; end if;
  return r;
end $$;

-- Paket baru berstatus draf, diisi soal terbit sesuai jumlah per subtes di konfigurasi aktif.
-- Soal yang belum dipakai paket lain didahulukan supaya paket berikutnya tidak kembar.
create function cms_buat_paket(uid uuid, p_nama text, p_min_tier tier_langganan) returns uuid
language plpgsql security definer set search_path = public as $$
declare kid uuid := konfigurasi_aktif(now()); v uuid; r record; n int := 0; ada int;
begin
  perform wajib_peran(uid, 'editor_konten');
  if coalesce(trim(p_nama), '') = '' then raise exception 'nama_kosong'; end if;
  if kid is null then raise exception 'konfigurasi_tidak_ada'; end if;
  insert into paket_tryout (nama, min_tier) values (trim(p_nama), p_min_tier) returning id into v;
  for r in select ks.subtes_kode, ks.jumlah_soal from konfigurasi_subtes ks join subtes sb on sb.kode = ks.subtes_kode where ks.konfigurasi_id = kid order by sb.urutan loop
    insert into item_paket (paket_id, urutan, soal_id)
    select v, n + row_number() over (order by dipakai, so.created_at, so.id), so.id
    from (select so.id, so.created_at, exists (select 1 from item_paket i where i.soal_id = so.id and i.paket_id <> v) dipakai
          from soal so join sub_topik st on st.id = so.sub_topik_id where so.status = 'terbit' and st.subtes_kode = r.subtes_kode) so
    order by dipakai, so.created_at, so.id limit r.jumlah_soal;
    get diagnostics ada = row_count;
    if ada < r.jumlah_soal then raise exception 'soal_terbit_kurang_%', r.subtes_kode; end if;
    n := n + r.jumlah_soal;
  end loop;
  return v;
end $$;

create function cms_simpan_paket(uid uuid, p_id uuid, p_nama text, p_min_tier tier_langganan, p_buka timestamptz, p_tutup timestamptz, p_status text) returns void
language plpgsql security definer set search_path = public as $$
begin
  perform wajib_peran(uid, 'editor_konten');
  if p_status not in ('draf', 'terbit', 'arsip') then raise exception 'status_tidak_valid'; end if;
  if coalesce(trim(p_nama), '') = '' then raise exception 'nama_kosong'; end if;
  if p_buka is not null and p_tutup is not null and p_tutup <= p_buka then raise exception 'jadwal_tidak_valid'; end if;
  if p_status = 'terbit' and not paket_sesuai(p_id) then raise exception 'paket_tidak_sesuai_konfigurasi'; end if;
  update paket_tryout set nama = trim(p_nama), min_tier = p_min_tier, jadwal_buka = p_buka, jadwal_tutup = p_tutup, status = p_status::status_paket where id = p_id;
  if not found then raise exception 'paket_tidak_ditemukan'; end if;
end $$;

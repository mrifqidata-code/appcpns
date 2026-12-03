-- Profil otomatis untuk tiap akun baru, batas sesi aktif, dan batas permintaan OTP per nomor.

insert into pengaturan (kunci, nilai, keterangan) values
  ('otp_maks_per_jam', '5', 'Permintaan OTP per nomor HP per jam');

create function trg_user_baru() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profil (user_id, nama, no_hp, metode_login)
  values (new.id,
          coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
          new.phone,
          coalesce(new.raw_app_meta_data ->> 'provider', 'email'))
  on conflict (user_id) do nothing;
  return new;
end $$;
create trigger user_baru after insert on auth.users for each row execute function trg_user_baru();

-- Sisakan N sesi terbaru (pengaturan.sesi_aktif_maks), hapus yang lebih tua. Mengembalikan jumlah yang dikeluarkan.
create function batasi_sesi(uid uuid) returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  with dihapus as (
    delete from auth.sessions
    where user_id = uid and id not in (
      select id from auth.sessions where user_id = uid order by created_at desc
      limit (select (nilai #>> '{}')::int from pengaturan where kunci = 'sesi_aktif_maks'))
    returning 1)
  select count(*) into n from dihapus;
  return n;
end $$;

create table otp_permintaan (
  id bigint generated always as identity primary key,
  no_hp text not null,
  waktu timestamptz not null default now()
);
create index on otp_permintaan (no_hp, waktu);
alter table otp_permintaan enable row level security;

-- Catat satu permintaan OTP; false jika nomor sudah melewati batas per jam.
create function izinkan_otp(nomor text) returns boolean language plpgsql security definer set search_path = public as $$
declare maks int; n int;
begin
  select (nilai #>> '{}')::int into maks from pengaturan where kunci = 'otp_maks_per_jam';
  select count(*) into n from otp_permintaan where no_hp = nomor and waktu > now() - interval '1 hour';
  if n >= maks then return false; end if;
  insert into otp_permintaan (no_hp) values (nomor);
  return true;
end $$;

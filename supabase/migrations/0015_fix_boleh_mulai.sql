-- Pastikan Tryout SKD 1 bertier gratis dan perbaiki boleh_mulai:
-- hitung jumlah paket berbeda (bukan total attempt), serta izinkan
-- akun Gratis mengerjakan ulang paket gratis yang sudah pernah dibuka.

update public.paket_tryout
set min_tier = 'gratis'
where nama ilike 'Tryout SKD 1%';

create or replace function public.boleh_mulai(uid uuid, pk paket_tryout)
returns text
language plpgsql
stable
set search_path = public
as $$
declare t tier_langganan := tier_pengguna(uid);
begin
  if pk.jadwal_buka is not null and now() < pk.jadwal_buka then return 'belum_buka'; end if;
  if pk.jadwal_tutup is not null and now() > pk.jadwal_tutup then return 'sudah_tutup'; end if;
  if t = 'gratis' then
    if pk.min_tier <> 'gratis' then return 'terkunci'; end if;
    if not exists (select 1 from attempt where user_id = uid and paket_id = pk.id)
       and (select count(distinct paket_id) from attempt where user_id = uid) >= pengaturan_int('tryout_gratis_maks')
    then
      return 'terkunci';
    end if;
  elsif pk.min_tier > t then
    return 'terkunci';
  end if;
  return 'ok';
end $$;

revoke execute on function public.boleh_mulai(uuid, paket_tryout) from public, anon, authenticated;
grant execute on function public.boleh_mulai(uuid, paket_tryout) to service_role;

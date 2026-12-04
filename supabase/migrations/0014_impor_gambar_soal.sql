-- Impor massal kini boleh membawa gambar_url pada soal (alamat berkas statis /soal/... atau https).
create or replace function cms_impor_soal(uid uuid, p_baris jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b jsonb; n int := 0; hasil jsonb := '[]'::jsonb; st uuid; v uuid; g text;
begin
  perform wajib_peran(uid, 'editor_konten');
  if jsonb_array_length(p_baris) > 300 then raise exception 'terlalu_banyak_baris'; end if;
  for b in select * from jsonb_array_elements(p_baris) loop
    n := n + 1;
    begin
      select id into st from sub_topik where slug = b ->> 'sub_topik';
      if st is null then raise exception 'sub_topik_tidak_ada'; end if;
      if exists (select 1 from soal where teks = b ->> 'teks') then raise exception 'duplikat'; end if;
      g := nullif(trim(b ->> 'gambar_url'), '');
      if g is not null and g !~ '^(/soal/|https://)' then raise exception 'gambar_url_tidak_valid'; end if;
      v := cms_simpan_soal(uid, null, st, b ->> 'teks', nullif(b ->> 'kesulitan', '')::int, b ->> 'sumber', b -> 'opsi', b ->> 'pembahasan', b ->> 'rujukan');
      if g is not null then update soal set gambar_url = g where id = v; end if;
      hasil := hasil || jsonb_build_object('baris', n, 'ok', true);
    exception when others then
      hasil := hasil || jsonb_build_object('baris', n, 'ok', false, 'galat', sqlerrm);
    end;
  end loop;
  return hasil;
end $$;

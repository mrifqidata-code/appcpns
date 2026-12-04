-- Gambar soal dan impor massal. Gambar hanya boleh diubah saat soal masih draf atau ditolak (setelah terbit, ubah lewat versi baru).
create function cms_set_gambar(uid uuid, p_soal uuid, p_url text) returns void
language plpgsql security definer set search_path = public as $$
declare s soal%rowtype;
begin
  perform wajib_peran(uid, 'editor_konten');
  select * into s from soal where id = p_soal for update;
  if not found then raise exception 'soal_tidak_ada'; end if;
  if s.status not in ('draf', 'ditolak') then raise exception 'soal_tidak_bisa_diedit'; end if;
  update soal set gambar_url = nullif(trim(p_url), ''), status = 'draf' where id = p_soal;
end $$;

-- Impor banyak soal sekaligus sebagai draf. p_baris: [{sub_topik (slug), teks, kesulitan, sumber, opsi:[{label,teks,benar,skor}], pembahasan, rujukan}].
-- Tiap baris dicoba sendiri: yang gagal atau kembar dengan soal yang sudah ada dilaporkan, sisanya tetap masuk.
create function cms_impor_soal(uid uuid, p_baris jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare b jsonb; n int := 0; hasil jsonb := '[]'::jsonb; st uuid;
begin
  perform wajib_peran(uid, 'editor_konten');
  if jsonb_array_length(p_baris) > 300 then raise exception 'terlalu_banyak_baris'; end if;
  for b in select * from jsonb_array_elements(p_baris) loop
    n := n + 1;
    begin
      select id into st from sub_topik where slug = b ->> 'sub_topik';
      if st is null then raise exception 'sub_topik_tidak_ada'; end if;
      if exists (select 1 from soal where teks = b ->> 'teks') then raise exception 'duplikat'; end if;
      perform cms_simpan_soal(uid, null, st, b ->> 'teks', nullif(b ->> 'kesulitan', '')::int, b ->> 'sumber', b -> 'opsi', b ->> 'pembahasan', b ->> 'rujukan');
      hasil := hasil || jsonb_build_object('baris', n, 'ok', true);
    exception when others then
      hasil := hasil || jsonb_build_object('baris', n, 'ok', false, 'galat', sqlerrm);
    end;
  end loop;
  return hasil;
end $$;

-- Detail soal untuk CMS kini membawa gambar_url.
create or replace function cms_detail_soal(uid uuid, p_soal uuid) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare r jsonb;
begin
  perform wajib_peran(uid, 'editor_konten', 'reviewer');
  select jsonb_build_object('id', so.id, 'status', so.status, 'versi', so.versi, 'teks', so.teks, 'gambar_url', so.gambar_url, 'kesulitan', so.kesulitan, 'sumber', so.sumber,
      'sub_topik_id', so.sub_topik_id, 'subtes', st.subtes_kode, 'sub_topik', st.nama, 'milikku', so.penulis_id = uid,
      'opsi', (select coalesce(jsonb_agg(jsonb_build_object('label', o.label, 'teks', o.teks, 'benar', o.benar, 'skor', o.skor) order by o.label), '[]'::jsonb) from opsi_jawaban o where o.soal_id = so.id),
      'pembahasan', (select to_jsonb(p) - 'soal_id' from pembahasan p where p.soal_id = so.id),
      'review', (select coalesce(jsonb_agg(jsonb_build_object('tahap', rv.tahap, 'versi', rv.soal_versi, 'keputusan', rv.keputusan, 'catatan', rv.catatan, 'saya', rv.reviewer_id = uid) order by rv.created_at), '[]'::jsonb) from review_soal rv where rv.soal_id = so.id))
    into r from soal so join sub_topik st on st.id = so.sub_topik_id where so.id = p_soal;
  if r is null then raise exception 'soal_tidak_ada'; end if;
  return r;
end $$;

-- Ulasan hasil tryout kini membawa gambar_url.
create or replace function pembahasan_attempt(uid uuid, p_attempt uuid) returns jsonb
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
        'nomor', i.rn, 'soal_id', so.id, 'teks', so.teks, 'gambar_url', so.gambar_url, 'subtes', st.subtes_kode, 'sub_topik', st.nama,
        'opsi', (select jsonb_agg(jsonb_build_object('id', o.id, 'label', o.label, 'teks', o.teks) order by o.label) from opsi_jawaban o where o.soal_id = so.id),
        'jawaban', j.opsi_id, 'kunci', kunci_soal(so.id),
        'ada_pembahasan', exists (select 1 from pembahasan where soal_id = so.id)) order by i.rn)
      from (select soal_id, row_number() over (order by urutan)::int rn from item_paket where paket_id = a.paket_id) i
      join soal so on so.id = i.soal_id join sub_topik st on st.id = so.sub_topik_id
      left join jawaban_attempt j on j.attempt_id = a.id and j.soal_id = so.id), '[]'::jsonb));
end $$;

-- Wadah gambar soal. Publik untuk dibaca (gambar soal bukan rahasia); unggah hanya lewat server dengan service role.
insert into storage.buckets (id, name, public) values ('soal-gambar', 'soal-gambar', true) on conflict (id) do nothing;

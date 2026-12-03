-- Aksi massal untuk CMS: ajukan semua draf lengkap, setujui banyak soal sekaligus.
-- Semua aturan tetap dijaga fungsi dan trigger lama; soal yang tidak memenuhi syarat dilewati.
create function cms_ajukan_semua(uid uuid) returns int
language plpgsql security definer set search_path = public as $$
declare s uuid; n int := 0;
begin
  perform wajib_peran(uid, 'editor_konten');
  for s in select id from soal where status = 'draf' order by created_at loop
    begin perform cms_ajukan_soal(uid, s); n := n + 1;
    exception when others then null; end;
  end loop;
  return n;
end $$;

create function cms_setujui_massal(uid uuid, p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare s record; n int := 0;
begin
  perform wajib_peran(uid, 'reviewer');
  for s in select id, case when status = 'review_1' then 1 else 2 end tahap from soal
           where id = any(p_ids) and status in ('review_1', 'review_2') order by created_at loop
    begin perform cms_review(uid, s.id, s.tahap, 'setuju'); n := n + 1;
    exception when others then null; end;
  end loop;
  return n;
end $$;


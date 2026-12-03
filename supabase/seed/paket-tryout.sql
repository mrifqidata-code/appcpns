-- Jalankan SETELAH 110 soal berstatus terbit. Membuat satu paket tryout 110 soal (TWK, TIU, TKP) yang bisa dicoba tier Gratis.
do $$ declare p uuid; begin
  if (select count(*) from soal where status = 'terbit') < 110 then raise exception 'Soal terbit belum 110'; end if;
  insert into paket_tryout (nama, min_tier, status) values ('Tryout SKD 1', 'gratis', 'terbit') returning id into p;
  insert into item_paket (paket_id, urutan, soal_id)
  select p, row_number() over (order by case st.subtes_kode when 'TWK' then 1 when 'TIU' then 2 else 3 end, so.created_at, so.id), so.id
  from soal so join sub_topik st on st.id = so.sub_topik_id where so.status = 'terbit';
end $$;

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

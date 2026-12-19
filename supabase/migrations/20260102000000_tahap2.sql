-- Papan Asrama, tahap 2: pengingat otomatis, foto barang, langganan web push.
-- Dijalankan setelah 20260101000000_skema.sql.

/* ------------------------------------------------------------------ */
/* Notifikasi jenis piket                                              */
/* ------------------------------------------------------------------ */

alter table public.notifikasi drop constraint if exists notifikasi_jenis_check;
alter table public.notifikasi add constraint notifikasi_jenis_check
  check (jenis in ('paket', 'pengumuman', 'laporan', 'temuan', 'polling', 'ruang', 'piket'));

/* ------------------------------------------------------------------ */
/* Pengingat otomatis                                                  */
/* ------------------------------------------------------------------ */

-- Catatan pengingat yang sudah dikirim, supaya satu hal tidak diingatkan berulang.
create table public.pengingat_terkirim (
  jenis text not null,
  ref text not null,
  profil_id uuid not null references public.profil (id) on delete cascade,
  waktu timestamptz not null default now(),
  primary key (jenis, ref, profil_id)
);
alter table public.pengingat_terkirim enable row level security;
revoke all on public.pengingat_terkirim from anon, authenticated;

-- Membuat pengingat untuk: paket belum diambil 3 hari, pengumuman belum dibaca sehari,
-- dan piket besok (mulai pukul 16.00 WIB). Waktu mengikuti WIB (Asia/Jakarta).
-- Dipanggil tiap jam oleh pg_cron. p_sekarang hanya untuk pengujian.
create function public.buat_pengingat(p_sekarang timestamptz default now()) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_total int := 0; v_n int;
  v_lokal timestamp := p_sekarang at time zone 'Asia/Jakarta';
  v_besok int := (extract(isodow from (v_lokal::date + 1))::int - 1);
  v_tgl text := to_char(v_lokal::date + 1, 'YYYY-MM-DD');
begin
  -- 1. Paket belum diambil 3 hari.
  with kena as (
    select p.* from public.paket p
    where p.status = 'menunggu' and p.penerima_id is not null and p.tiba <= p_sekarang - interval '3 days'
  ), baru as (
    insert into public.pengingat_terkirim (jenis, ref, profil_id)
    select 'paket', k.id::text, k.penerima_id from kena k on conflict do nothing
    returning ref, profil_id
  )
  insert into public.notifikasi (asrama_id, untuk_profil, jenis, judul, isi, tab, target_id)
  select k.asrama_id, k.penerima_id, 'paket', 'Paketmu belum diambil',
         k.kurir || ' di rak ' || k.rak || ' sudah ' || floor(extract(epoch from (p_sekarang - k.tiba)) / 86400)::int
           || ' hari di pos. Kode ambil ' || k.kode || '. Batas ambil ' || to_char(k.batas at time zone 'Asia/Jakarta', 'DD/MM') || '.',
         'paket', k.id::text
  from kena k join baru b on b.ref = k.id::text and b.profil_id = k.penerima_id;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- 2. Pengumuman aktif yang belum dibaca setelah sehari (maksimal seminggu terakhir).
  with sasaran as (
    select p.id as pid, p.asrama_id, p.judul, pr.id as profil
    from public.pengumuman p
    join public.profil pr on pr.asrama_id = p.asrama_id and pr.aktif and pr.peran = 'penghuni'
    where p.waktu <= p_sekarang - interval '1 day' and p.waktu > p_sekarang - interval '7 days'
      and (p.kedaluwarsa is null or p.kedaluwarsa > p_sekarang)
      and (cardinality(p.lantai) = 0 or pr.lantai = any (p.lantai))
      and not exists (select 1 from public.sudah_dibaca s where s.pengumuman_id = p.id and s.profil_id = pr.id)
  ), baru as (
    insert into public.pengingat_terkirim (jenis, ref, profil_id)
    select 'baca', s.pid::text, s.profil from sasaran s on conflict do nothing
    returning ref, profil_id
  )
  insert into public.notifikasi (asrama_id, untuk_profil, jenis, judul, isi, tab, target_id)
  select s.asrama_id, s.profil, 'pengumuman', 'Pengumuman belum kamu baca', s.judul, 'pengumuman', s.pid::text
  from sasaran s join baru b on b.ref = s.pid::text and b.profil_id = s.profil;
  get diagnostics v_n = row_count; v_total := v_total + v_n;

  -- 3. Piket besok, mulai pukul 16.00 WIB.
  if extract(hour from v_lokal) >= 16 then
    with giliran as (
      select k.asrama_id, k.tugas, k.area, pr.id as profil
      from public.piket k
      cross join lateral unnest(k.nama) as n(nama)
      join public.profil pr on pr.asrama_id = k.asrama_id and pr.aktif and pr.nama = n.nama
      where k.hari = v_besok
    ), baru as (
      insert into public.pengingat_terkirim (jenis, ref, profil_id)
      select 'piket', v_tgl, g.profil from giliran g on conflict do nothing
      returning ref, profil_id
    )
    insert into public.notifikasi (asrama_id, untuk_profil, jenis, judul, isi, tab, target_id)
    select g.asrama_id, g.profil, 'piket', 'Besok giliran piketmu',
           g.tugas || case when g.area = '' then '' else ', ' || g.area end || '.', 'piket', null
    from giliran g join baru b on b.profil_id = g.profil;
    get diagnostics v_n = row_count; v_total := v_total + v_n;
  end if;

  return v_total;
end $$;
revoke all on function public.buat_pengingat(timestamptz) from public, anon, authenticated;

-- Jadwal tiap jam bila pg_cron tersedia (Supabase: Database > Extensions > pg_cron).
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('papan-pengingat', '0 * * * *', 'select public.buat_pengingat()');
  else
    raise notice 'pg_cron tidak tersedia. Jadwalkan select public.buat_pengingat() tiap jam dengan cara lain.';
  end if;
exception when others then
  raise notice 'Penjadwalan pg_cron dilewati: %. Aktifkan pg_cron lalu jalankan cron.schedule manual (lihat README).', sqlerrm;
end $$;

/* ------------------------------------------------------------------ */
/* Foto barang hilang dan temuan                                       */
/* ------------------------------------------------------------------ */

alter table public.barang add column foto_path text check (foto_path is null or length(foto_path) <= 200);
alter table public.temuan add column foto_path text check (foto_path is null or length(foto_path) <= 200);

-- Bucket privat. Batas 1,5 MB dan jenis berkas dijaga Storage, di luar batas yang dikompres klien.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('foto-barang', 'foto-barang', false, 1572864, array['image/jpeg', 'image/webp', 'image/png'])
on conflict (id) do update
  set public = false, file_size_limit = 1572864, allowed_mime_types = array['image/jpeg', 'image/webp', 'image/png'];

-- Jalur berkas: <asrama_id>/<nama>. Hanya anggota asrama itu yang boleh membaca dan mengunggah.
create policy foto_baca on storage.objects for select to authenticated
  using (bucket_id = 'foto-barang' and (storage.foldername(name))[1] = public.asrama_saya()::text);
create policy foto_unggah on storage.objects for insert to authenticated
  with check (bucket_id = 'foto-barang' and (storage.foldername(name))[1] = public.asrama_saya()::text);
create policy foto_hapus on storage.objects for delete to authenticated
  using (bucket_id = 'foto-barang' and (storage.foldername(name))[1] = public.asrama_saya()::text
         and (owner_id = auth.uid()::text or public.peran_saya() in ('pengelola', 'pos')));

/* ------------------------------------------------------------------ */
/* Langganan web push                                                  */
/* ------------------------------------------------------------------ */

create table public.langganan_push (
  id uuid primary key default gen_random_uuid(),
  profil_id uuid not null references public.profil (id) on delete cascade,
  endpoint text not null unique check (length(endpoint) <= 1000),
  p256dh text not null check (length(p256dh) <= 200),
  auth text not null check (length(auth) <= 100),
  dibuat timestamptz not null default now()
);
alter table public.langganan_push enable row level security;
create policy push_baca on public.langganan_push for select to authenticated using (profil_id = auth.uid());
create policy push_hapus on public.langganan_push for delete to authenticated using (profil_id = auth.uid());
revoke all on public.langganan_push from anon, authenticated;
grant select, delete on public.langganan_push to authenticated;

-- Perangkat yang dipakai bergantian: endpoint yang sama dipindah ke pengguna yang sedang masuk.
create function public.simpan_langganan(p_endpoint text, p_p256dh text, p_auth text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if public.asrama_saya() is null then raise exception 'Tidak diizinkan' using errcode = '42501'; end if;
  insert into public.langganan_push (profil_id, endpoint, p256dh, auth)
  values (auth.uid(), p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update set profil_id = auth.uid(), p256dh = excluded.p256dh, auth = excluded.auth;
end $$;
revoke all on function public.simpan_langganan(text, text, text) from public, anon, authenticated;
grant execute on function public.simpan_langganan(text, text, text) to authenticated;

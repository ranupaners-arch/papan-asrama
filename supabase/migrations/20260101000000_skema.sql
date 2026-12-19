-- Papan Asrama, tahap 1: skema, row level security, trigger notifikasi.
-- Jalankan lewat `supabase db push` atau tempel di SQL editor proyek Supabase milik pengelola.
-- Tidak berisi data. Data contoh ada di supabase/seed/data_contoh.sql dan dijalankan terpisah.
--
-- Prinsip:
--  * Semua tabel data membawa asrama_id (default asrama pengguna) dan dibatasi RLS per asrama.
--  * Peran (penghuni, pengelola, pos) dibaca dari tabel profil, bukan dari klien.
--  * Pengguna tidak bisa mengubah peran, asrama, atau status aktif miliknya sendiri.
--  * Hak tabel dicabut dari anon, lalu diberikan satu per satu ke authenticated.

create extension if not exists btree_gist;

/* ------------------------------------------------------------------ */
/* Asrama dan profil                                                   */
/* ------------------------------------------------------------------ */

create table public.asrama (
  id uuid primary key default gen_random_uuid(),
  nama text not null check (length(nama) between 1 and 120),
  kode_undangan text not null unique default upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8)),
  dibuat timestamptz not null default now()
);

create table public.profil (
  id uuid primary key references auth.users (id) on delete cascade,
  asrama_id uuid references public.asrama (id) on delete set null,
  nama text not null default '' check (length(nama) <= 80),
  kamar text check (kamar is null or length(kamar) <= 12),
  lantai int check (lantai is null or lantai between 1 and 20),
  peran text not null default 'penghuni' check (peran in ('penghuni', 'pengelola', 'pos')),
  aktif boolean not null default false,
  dibuat timestamptz not null default now()
);

-- Fungsi bantu. security definer supaya membaca profil tanpa memicu RLS berulang.
-- Mengembalikan null untuk pengguna yang belum bergabung atau dinonaktifkan,
-- sehingga semua kebijakan di bawah otomatis menolak mereka.
create function public.asrama_saya() returns uuid
language sql stable security definer set search_path = public as $$
  select asrama_id from public.profil where id = auth.uid() and aktif
$$;

create function public.peran_saya() returns text
language sql stable security definer set search_path = public as $$
  select peran from public.profil where id = auth.uid() and aktif
$$;

create function public.lantai_saya() returns int
language sql stable security definer set search_path = public as $$
  select lantai from public.profil where id = auth.uid() and aktif
$$;

create function public.nama_saya() returns text
language sql stable security definer set search_path = public as $$
  select nama from public.profil where id = auth.uid() and aktif
$$;

-- Profil dibuat otomatis saat akun baru muncul. Belum aktif sampai memakai kode undangan.
create function public.profil_baru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profil (id, nama) values (new.id, split_part(coalesce(new.email, ''), '@', 1))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger saat_akun_dibuat after insert on auth.users
for each row execute function public.profil_baru();

/* ------------------------------------------------------------------ */
/* Tabel data                                                          */
/* ------------------------------------------------------------------ */

create table public.pengumuman (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  judul text not null check (length(judul) between 1 and 200),
  isi text not null default '' check (length(isi) <= 6000),
  kategori text not null default 'umum' check (kategori in ('penting', 'fasilitas', 'keuangan', 'umum')),
  penulis text not null default '' check (length(penulis) <= 80),
  sematkan boolean not null default false,
  lantai int[] not null default '{}',
  tenggat timestamptz,
  kedaluwarsa timestamptz,
  dari_wa boolean not null default false,
  dibuat_oleh uuid default auth.uid() references public.profil (id) on delete set null,
  waktu timestamptz not null default now()
);

create table public.sudah_dibaca (
  pengumuman_id uuid not null references public.pengumuman (id) on delete cascade,
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  waktu timestamptz not null default now(),
  primary key (pengumuman_id, profil_id)
);

create table public.paket (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  penerima_id uuid references public.profil (id) on delete set null,
  penerima text not null check (length(penerima) <= 80),
  kamar text not null default '' check (length(kamar) <= 12),
  kurir text not null check (length(kurir) <= 40),
  resi text not null default '' check (length(resi) <= 40),
  rak text not null check (length(rak) <= 8),
  kode text not null check (length(kode) <= 16),
  tiba timestamptz not null default now(),
  batas timestamptz not null,
  status text not null default 'menunggu' check (status in ('menunggu', 'diambil')),
  diambil_pada timestamptz
);

create table public.laporan (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  judul text not null check (length(judul) between 1 and 200),
  lokasi text not null default '' check (length(lokasi) <= 120),
  lantai int not null check (lantai between 1 and 20),
  kategori text not null check (kategori in ('listrik', 'air', 'fasilitas')),
  urgensi text not null check (urgensi in ('rendah', 'sedang', 'tinggi')),
  deskripsi text not null default '' check (length(deskripsi) <= 3000),
  status text not null default 'baru' check (status in ('baru', 'ditangani', 'selesai')),
  pelapor_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  pelapor text not null default '' check (length(pelapor) <= 80),
  waktu timestamptz not null default now()
);

create table public.laporan_riwayat (
  id uuid primary key default gen_random_uuid(),
  laporan_id uuid not null references public.laporan (id) on delete cascade,
  status text not null check (status in ('baru', 'ditangani', 'selesai')),
  waktu timestamptz not null default now(),
  catatan text check (catatan is null or length(catatan) <= 500)
);

create table public.laporan_terdampak (
  laporan_id uuid not null references public.laporan (id) on delete cascade,
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  primary key (laporan_id, profil_id)
);

create table public.booking (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  ruang text not null check (ruang in ('belajar', 'dapur', 'lapangan', 'musholla')),
  mulai timestamptz not null,
  selesai timestamptz not null,
  nama text not null check (length(nama) between 1 and 80),
  keperluan text not null default '' check (length(keperluan) <= 200),
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  check (selesai > mulai),
  -- Dua booking di ruang yang sama tidak boleh bertumpuk, dijaga di database.
  exclude using gist (asrama_id with =, ruang with =, tstzrange(mulai, selesai) with &&)
);

create table public.barang (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  nama text not null check (length(nama) between 1 and 120),
  jenis text not null default 'Lainnya' check (length(jenis) <= 40),
  ciri text not null default '' check (length(ciri) <= 1000),
  lokasi text not null default '' check (length(lokasi) <= 160),
  waktu_hilang timestamptz not null default now(),
  dilaporkan timestamptz not null default now(),
  pelapor_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  pelapor text not null default '' check (length(pelapor) <= 80),
  kontak text not null default '' check (length(kontak) <= 120),
  status text not null default 'dicari' check (status in ('dicari', 'ketemu')),
  ketemu_pada timestamptz,
  catatan_ketemu text check (catatan_ketemu is null or length(catatan_ketemu) <= 500)
);

create table public.temuan (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  nama text not null check (length(nama) between 1 and 120),
  jenis text not null default 'Lainnya' check (length(jenis) <= 40),
  ciri text not null default '' check (length(ciri) <= 1000),
  lokasi_temu text not null default '' check (length(lokasi_temu) <= 160),
  lokasi_simpan text not null default '' check (length(lokasi_simpan) <= 160),
  waktu_temu timestamptz not null default now(),
  penemu text not null default '' check (length(penemu) <= 120),
  status text not null default 'disimpan' check (status in ('disimpan', 'diklaim', 'diserahkan')),
  percobaan int not null default 0,
  klaim_oleh text,
  klaim_barang_id uuid references public.barang (id) on delete set null,
  kode_klaim text,
  diserahkan_pada timestamptz
);

-- Ciri pembeda dipisah ke tabel sendiri. Hanya petugas pos yang boleh membacanya.
create table public.temuan_rahasia (
  temuan_id uuid primary key references public.temuan (id) on delete cascade,
  ciri_rahasia text not null default '' check (length(ciri_rahasia) <= 1000)
);

create table public.kegiatan (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  judul text not null check (length(judul) between 1 and 200),
  deskripsi text not null default '' check (length(deskripsi) <= 3000),
  lokasi text not null default '' check (length(lokasi) <= 160),
  mulai timestamptz not null,
  durasi_menit int not null default 60 check (durasi_menit between 5 and 1440),
  penyelenggara text not null default '' check (length(penyelenggara) <= 120),
  kuota int not null default 0 check (kuota >= 0)
);

create table public.kegiatan_peserta (
  kegiatan_id uuid not null references public.kegiatan (id) on delete cascade,
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  primary key (kegiatan_id, profil_id)
);

-- Satu baris per hari (0 = Senin sampai 6 = Minggu), pola tetap tiap minggu.
create table public.piket (
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  hari int not null check (hari between 0 and 6),
  tugas text not null default '' check (length(tugas) <= 120),
  area text not null default '' check (length(area) <= 120),
  nama text[] not null default '{}',
  primary key (asrama_id, hari)
);

create table public.piket_selesai (
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  kunci text not null check (length(kunci) <= 160),
  profil_id uuid default auth.uid() references public.profil (id) on delete set null,
  primary key (asrama_id, kunci)
);

create table public.polling (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null default public.asrama_saya() references public.asrama (id) on delete cascade,
  pertanyaan text not null check (length(pertanyaan) between 1 and 300),
  konteks text not null default '' check (length(konteks) <= 1000),
  berakhir timestamptz not null
);

create table public.polling_opsi (
  id uuid primary key default gen_random_uuid(),
  polling_id uuid not null references public.polling (id) on delete cascade,
  teks text not null check (length(teks) between 1 and 120),
  urut int not null default 0
);

create table public.suara (
  polling_id uuid not null references public.polling (id) on delete cascade,
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  opsi_id uuid not null references public.polling_opsi (id) on delete cascade,
  waktu timestamptz not null default now(),
  primary key (polling_id, profil_id)
);

create table public.notifikasi (
  id uuid primary key default gen_random_uuid(),
  asrama_id uuid not null references public.asrama (id) on delete cascade,
  -- Isi untuk satu orang, atau kosongkan dan isi untuk_peran untuk satu golongan.
  untuk_profil uuid references public.profil (id) on delete cascade,
  untuk_peran text[] not null default '{}',
  lantai int[] not null default '{}',
  jenis text not null check (jenis in ('paket', 'pengumuman', 'laporan', 'temuan', 'polling', 'ruang')),
  judul text not null,
  isi text not null default '',
  tab text not null,
  target_id text,
  waktu timestamptz not null default now()
);

create table public.notifikasi_dibaca (
  notif_id uuid not null references public.notifikasi (id) on delete cascade,
  profil_id uuid not null default auth.uid() references public.profil (id) on delete cascade,
  primary key (notif_id, profil_id)
);

create index on public.pengumuman (asrama_id, waktu desc);
create index on public.paket (asrama_id, penerima_id);
create index on public.laporan (asrama_id, waktu desc);
create index on public.booking (asrama_id, mulai);
create index on public.barang (asrama_id, dilaporkan desc);
create index on public.temuan (asrama_id, waktu_temu desc);
create index on public.notifikasi (asrama_id, waktu desc);
create index on public.notifikasi (untuk_profil);

/* ------------------------------------------------------------------ */
/* Notifikasi: hanya dibuat oleh trigger, tidak oleh klien             */
/* ------------------------------------------------------------------ */

create function public.kirim_notif(
  p_asrama uuid, p_profil uuid, p_peran text[], p_lantai int[],
  p_jenis text, p_judul text, p_isi text, p_tab text, p_target text
) returns void
language sql security definer set search_path = public as $$
  insert into public.notifikasi (asrama_id, untuk_profil, untuk_peran, lantai, jenis, judul, isi, tab, target_id)
  values (p_asrama, p_profil, coalesce(p_peran, '{}'), coalesce(p_lantai, '{}'), p_jenis, p_judul, p_isi, p_tab, p_target)
$$;

create function public.notif_pengumuman() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.kirim_notif(
    new.asrama_id, null, '{penghuni}', new.lantai, 'pengumuman',
    case when new.kategori = 'penting' then 'Pengumuman penting' else 'Pengumuman baru' end,
    new.judul, 'pengumuman', new.id::text);
  return new;
end $$;
create trigger notif_saat_pengumuman after insert on public.pengumuman
for each row execute function public.notif_pengumuman();

create function public.notif_paket() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.penerima_id is not null then
    perform public.kirim_notif(
      new.asrama_id, new.penerima_id, '{}', '{}', 'paket', 'Paket baru di pos satpam',
      new.kurir || ' untuk ' || new.penerima || ', rak ' || new.rak || ', kode ambil ' || new.kode || '.',
      'paket', new.id::text);
  end if;
  return new;
end $$;
create trigger notif_saat_paket after insert on public.paket
for each row execute function public.notif_paket();

create function public.laporan_baru() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.laporan_riwayat (laporan_id, status, waktu) values (new.id, 'baru', new.waktu);
  insert into public.laporan_terdampak (laporan_id, profil_id) values (new.id, new.pelapor_id);
  perform public.kirim_notif(
    new.asrama_id, null, '{pengelola}', '{}', 'laporan', 'Laporan baru: ' || new.judul,
    'Urgensi ' || new.urgensi || ', ' || new.lokasi || '. Belum ada petugas yang menangani.',
    'kerusakan', new.id::text);
  return new;
end $$;
create trigger saat_laporan_dibuat after insert on public.laporan
for each row execute function public.laporan_baru();

create function public.notif_temuan() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  perform public.kirim_notif(
    new.asrama_id, null, '{penghuni}', '{}', 'temuan', 'Ada barang temuan baru',
    new.nama || ', disimpan di ' || new.lokasi_simpan || '. Cek apakah milikmu.', 'barang', new.id::text);
  return new;
end $$;
create trigger notif_saat_temuan after insert on public.temuan
for each row execute function public.notif_temuan();

-- Kuota kegiatan dijaga di database supaya dua orang tidak merebut kursi terakhir bersamaan.
create function public.jaga_kuota() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_kuota int; v_isi int;
begin
  select kuota into v_kuota from public.kegiatan where id = new.kegiatan_id for update;
  select count(*) into v_isi from public.kegiatan_peserta where kegiatan_id = new.kegiatan_id;
  if v_kuota > 0 and v_isi >= v_kuota then
    raise exception 'Kuota kegiatan sudah penuh' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger kuota_kegiatan before insert on public.kegiatan_peserta
for each row execute function public.jaga_kuota();

-- Suara hanya sah untuk opsi milik polling itu dan sebelum polling berakhir.
create function public.jaga_suara() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.polling_opsi o where o.id = new.opsi_id and o.polling_id = new.polling_id) then
    raise exception 'Pilihan tidak termasuk polling ini' using errcode = 'P0001';
  end if;
  if exists (select 1 from public.polling p where p.id = new.polling_id and p.berakhir <= now()) then
    raise exception 'Polling sudah berakhir' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger suara_sah before insert on public.suara
for each row execute function public.jaga_suara();

/* ------------------------------------------------------------------ */
/* Fungsi (RPC)                                                        */
/* ------------------------------------------------------------------ */

-- Bergabung ke asrama dengan kode undangan. Satu-satunya jalan penghuni baru menjadi aktif.
create function public.gabung_asrama(p_kode text, p_nama text, p_kamar text, p_lantai int) returns void
language plpgsql security definer set search_path = public as $$
declare v_asrama uuid; v_profil public.profil;
begin
  if auth.uid() is null then raise exception 'Masuk dulu' using errcode = '42501'; end if;
  select * into v_profil from public.profil where id = auth.uid();
  if not found then raise exception 'Profil tidak ditemukan' using errcode = 'P0001'; end if;
  if v_profil.asrama_id is not null then raise exception 'Kamu sudah tergabung di sebuah asrama' using errcode = 'P0001'; end if;
  select id into v_asrama from public.asrama where upper(kode_undangan) = upper(trim(p_kode));
  if v_asrama is null then raise exception 'Kode undangan tidak dikenal' using errcode = 'P0001'; end if;
  if length(trim(coalesce(p_nama, ''))) < 2 then raise exception 'Nama minimal 2 huruf' using errcode = 'P0001'; end if;
  if p_lantai is null or p_lantai not between 1 and 20 then raise exception 'Lantai tidak valid' using errcode = 'P0001'; end if;
  update public.profil
     set asrama_id = v_asrama, nama = trim(p_nama), kamar = nullif(trim(coalesce(p_kamar, '')), ''),
         lantai = p_lantai, aktif = true, peran = 'penghuni'
   where id = auth.uid();
end $$;

-- Jumlah per kelompok. Penghuni boleh tahu angkanya, bukan siapa orangnya.
create function public.jumlah_baca() returns table (pengumuman_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select s.pengumuman_id, count(*) from public.sudah_dibaca s
  join public.pengumuman p on p.id = s.pengumuman_id
  where p.asrama_id = public.asrama_saya() group by s.pengumuman_id
$$;

create function public.jumlah_terdampak() returns table (laporan_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select t.laporan_id, count(*) from public.laporan_terdampak t
  join public.laporan l on l.id = t.laporan_id
  where l.asrama_id = public.asrama_saya() group by t.laporan_id
$$;

create function public.jumlah_peserta() returns table (kegiatan_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select k.kegiatan_id, count(*) from public.kegiatan_peserta k
  join public.kegiatan g on g.id = k.kegiatan_id
  where g.asrama_id = public.asrama_saya() group by k.kegiatan_id
$$;

create function public.hasil_suara() returns table (opsi_id uuid, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select s.opsi_id, count(*) from public.suara s
  join public.polling p on p.id = s.polling_id
  where p.asrama_id = public.asrama_saya() group by s.opsi_id
$$;

create function public.jumlah_per_lantai() returns table (lantai int, jumlah bigint)
language sql stable security definer set search_path = public as $$
  select pr.lantai, count(*) from public.profil pr
  where pr.asrama_id = public.asrama_saya() and pr.aktif and pr.peran = 'penghuni' and pr.lantai is not null
  group by pr.lantai
$$;

-- Status laporan hanya diubah pengelola lewat fungsi ini, supaya riwayat dan notifikasi ikut tercatat.
create function public.ubah_status_laporan(p_id uuid, p_status text, p_catatan text default null) returns void
language plpgsql security definer set search_path = public as $$
declare v_l public.laporan; v_label text;
begin
  if public.peran_saya() is distinct from 'pengelola' then
    raise exception 'Hanya pengelola yang boleh mengubah status laporan' using errcode = '42501';
  end if;
  if p_status not in ('baru', 'ditangani', 'selesai') then raise exception 'Status tidak valid' using errcode = 'P0001'; end if;
  select * into v_l from public.laporan where id = p_id and asrama_id = public.asrama_saya() for update;
  if not found then raise exception 'Laporan tidak ditemukan' using errcode = 'P0001'; end if;
  if v_l.status = p_status then return; end if;
  update public.laporan set status = p_status where id = p_id;
  insert into public.laporan_riwayat (laporan_id, status, catatan) values (p_id, p_status, nullif(trim(coalesce(p_catatan, '')), ''));
  v_label := case p_status when 'baru' then 'dibuka lagi' when 'ditangani' then 'sedang ditangani' else 'selesai' end;
  insert into public.notifikasi (asrama_id, untuk_profil, jenis, judul, isi, tab, target_id)
  select v_l.asrama_id, t.profil_id, 'laporan', 'Status laporan berubah: ' || v_label,
         v_l.judul || case when nullif(trim(coalesce(p_catatan, '')), '') is null then '' else '. ' || trim(p_catatan) end,
         'kerusakan', p_id::text
  from public.laporan_terdampak t where t.laporan_id = p_id;
end $$;

-- Tukar giliran piket. Pengelola bebas, penghuni hanya bila salah satu nama adalah namanya.
create function public.tukar_piket(p_hari_a int, p_nama_a text, p_hari_b int, p_nama_b text) returns void
language plpgsql security definer set search_path = public as $$
declare v_asrama uuid := public.asrama_saya(); na text[]; nb text[]; ia int; ib int;
begin
  if v_asrama is null then raise exception 'Tidak diizinkan' using errcode = '42501'; end if;
  if public.peran_saya() <> 'pengelola' and public.nama_saya() not in (p_nama_a, p_nama_b) then
    raise exception 'Kamu hanya bisa menukar giliranmu sendiri' using errcode = '42501';
  end if;
  select nama into na from public.piket where asrama_id = v_asrama and hari = p_hari_a for update;
  select nama into nb from public.piket where asrama_id = v_asrama and hari = p_hari_b for update;
  ia := array_position(na, p_nama_a);
  ib := array_position(nb, p_nama_b);
  if ia is null or ib is null then raise exception 'Giliran tidak ditemukan' using errcode = 'P0001'; end if;
  if p_hari_a = p_hari_b then
    na[ia] := p_nama_b; na[ib] := p_nama_a;
    update public.piket set nama = na where asrama_id = v_asrama and hari = p_hari_a;
  else
    na[ia] := p_nama_b; nb[ib] := p_nama_a;
    update public.piket set nama = na where asrama_id = v_asrama and hari = p_hari_a;
    update public.piket set nama = nb where asrama_id = v_asrama and hari = p_hari_b;
  end if;
  delete from public.piket_selesai
   where asrama_id = v_asrama
     and ((split_part(kunci, '|', 2) = p_hari_a::text and split_part(kunci, '|', 3) in (p_nama_a, p_nama_b))
       or (split_part(kunci, '|', 2) = p_hari_b::text and split_part(kunci, '|', 3) in (p_nama_a, p_nama_b)));
end $$;

-- Pemecah kata untuk memeriksa klaim. Sama dengan token() di src/lib/asrama.ts.
create function public.pecah_kata(t text) returns text[]
language sql immutable set search_path = public as $$
  select coalesce(array_agg(distinct w), '{}') from (
    select case when length(x) > 5 and x like '%nya' then left(x, length(x) - 3) else x end as w
    from regexp_split_to_table(
      regexp_replace(regexp_replace(lower(normalize(coalesce(t, ''), NFD)), '[\u0300-\u036f]', '', 'g'), '[^a-z0-9\s]', ' ', 'g'),
      '\s+') x
  ) s
  where length(w) > 1 and w <> all (string_to_array(
    'yang di dan ada dengan warna merek ciri tertinggal sebuah kecil besar atau dari ke pada untuk saya aku punya milik barang bagian sisi terlihat sekitar dekat hilang ditemukan ketemu seperti cukup agak sangat tulisan bertuliskan', ' '))
$$;

-- Klaim barang temuan. Pemeriksaan ciri rahasia terjadi di sini, ciri itu tidak pernah dikirim ke klien.
create function public.klaim_temuan(p_temuan uuid, p_barang uuid, p_jawaban text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_t public.temuan; v_rahasia text; r text[]; k text[]; v_cocok int; v_perlu int; v_lolos boolean;
  v_kode text; v_maks constant int := 3; v_barang uuid;
begin
  if public.asrama_saya() is null then raise exception 'Tidak diizinkan' using errcode = '42501'; end if;
  select * into v_t from public.temuan where id = p_temuan and asrama_id = public.asrama_saya() for update;
  if not found then raise exception 'Barang temuan tidak ditemukan' using errcode = 'P0001'; end if;
  if v_t.status <> 'disimpan' then raise exception 'Barang ini sudah diklaim atau diserahkan' using errcode = 'P0001'; end if;
  if v_t.percobaan >= v_maks then
    return jsonb_build_object('lolos', false, 'sisa', 0);
  end if;
  select ciri_rahasia into v_rahasia from public.temuan_rahasia where temuan_id = p_temuan;
  r := public.pecah_kata(v_rahasia);
  k := public.pecah_kata(p_jawaban);
  select count(*) into v_cocok from unnest(r) t where t = any (k);
  v_perlu := case when cardinality(r) <= 2 then cardinality(r) else greatest(2, ceil(cardinality(r) * 0.5)::int) end;
  v_lolos := cardinality(r) > 0 and v_cocok >= v_perlu;
  select id into v_barang from public.barang where id = p_barang and pelapor_id = auth.uid();
  if v_lolos then
    v_kode := chr(65 + floor(random() * 24)::int) || chr(65 + floor(random() * 24)::int) || '-' || (1000 + floor(random() * 9000)::int)::text;
    update public.temuan
       set status = 'diklaim', percobaan = percobaan + 1, klaim_oleh = public.nama_saya(),
           klaim_barang_id = v_barang, kode_klaim = v_kode
     where id = p_temuan;
    perform public.kirim_notif(v_t.asrama_id, null, '{pos}', '{}', 'temuan', 'Klaim barang temuan lolos verifikasi',
      public.nama_saya() || ' mengklaim ' || v_t.nama || '. Serahkan dengan kode ' || v_kode || '.', 'barang', p_temuan::text);
    return jsonb_build_object('lolos', true, 'kode', v_kode, 'sisa', v_maks);
  end if;
  update public.temuan set percobaan = percobaan + 1 where id = p_temuan;
  return jsonb_build_object('lolos', false, 'sisa', v_maks - (v_t.percobaan + 1));
end $$;

-- Petugas pos menyerahkan barang. Laporan hilang yang terkait otomatis menjadi ketemu.
create function public.serahkan_temuan(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v_t public.temuan;
begin
  if public.peran_saya() is distinct from 'pos' then
    raise exception 'Hanya petugas pos yang boleh menyerahkan barang' using errcode = '42501';
  end if;
  select * into v_t from public.temuan where id = p_id and asrama_id = public.asrama_saya() for update;
  if not found then raise exception 'Barang temuan tidak ditemukan' using errcode = 'P0001'; end if;
  update public.temuan set status = 'diserahkan', diserahkan_pada = now() where id = p_id;
  if v_t.klaim_barang_id is not null then
    update public.barang
       set status = 'ketemu', ketemu_pada = now(), catatan_ketemu = 'Diserahkan petugas pos setelah klaim terverifikasi.'
     where id = v_t.klaim_barang_id;
  end if;
end $$;

/* ------------------------------------------------------------------ */
/* Row level security                                                  */
/* ------------------------------------------------------------------ */

alter table public.asrama enable row level security;
alter table public.profil enable row level security;
alter table public.pengumuman enable row level security;
alter table public.sudah_dibaca enable row level security;
alter table public.paket enable row level security;
alter table public.laporan enable row level security;
alter table public.laporan_riwayat enable row level security;
alter table public.laporan_terdampak enable row level security;
alter table public.booking enable row level security;
alter table public.barang enable row level security;
alter table public.temuan enable row level security;
alter table public.temuan_rahasia enable row level security;
alter table public.kegiatan enable row level security;
alter table public.kegiatan_peserta enable row level security;
alter table public.piket enable row level security;
alter table public.piket_selesai enable row level security;
alter table public.polling enable row level security;
alter table public.polling_opsi enable row level security;
alter table public.suara enable row level security;
alter table public.notifikasi enable row level security;
alter table public.notifikasi_dibaca enable row level security;

-- asrama: anggota melihat asramanya. Kode undangan hanya terlihat pengelola lewat kolom ini juga,
-- jadi dicabut dari penghuni lewat hak kolom di bagian bawah.
create policy asrama_baca on public.asrama for select to authenticated using (id = public.asrama_saya());

-- profil: sendiri. Pengelola dan pos melihat seluruh penghuni asramanya (untuk daftar nama dan penerima paket).
create policy profil_baca on public.profil for select to authenticated
  using (id = auth.uid() or (asrama_id = public.asrama_saya() and public.peran_saya() in ('pengelola', 'pos')));
create policy profil_ubah on public.profil for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- pengumuman: semua anggota baca, pengelola kelola.
create policy pengumuman_baca on public.pengumuman for select to authenticated using (asrama_id = public.asrama_saya());
create policy pengumuman_tulis on public.pengumuman for insert to authenticated
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');
create policy pengumuman_ubah on public.pengumuman for update to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');
create policy pengumuman_hapus on public.pengumuman for delete to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');

-- sudah_dibaca: penghuni mencatat dirinya, pengelola melihat siapa saja yang sudah baca.
create policy baca_lihat on public.sudah_dibaca for select to authenticated
  using (profil_id = auth.uid() or (public.peran_saya() = 'pengelola' and exists (
    select 1 from public.pengumuman p where p.id = pengumuman_id and p.asrama_id = public.asrama_saya())));
create policy baca_catat on public.sudah_dibaca for insert to authenticated
  with check (profil_id = auth.uid() and exists (
    select 1 from public.pengumuman p where p.id = pengumuman_id and p.asrama_id = public.asrama_saya()));

-- paket: penghuni hanya melihat paketnya. Pengelola dan pos melihat semua. Hanya pos yang menulis.
create policy paket_baca on public.paket for select to authenticated
  using (asrama_id = public.asrama_saya() and (public.peran_saya() in ('pos', 'pengelola') or penerima_id = auth.uid()));
create policy paket_tulis on public.paket for insert to authenticated
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');
create policy paket_ubah on public.paket for update to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');
create policy paket_hapus on public.paket for delete to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');

-- laporan: semua anggota baca dan membuat atas nama sendiri. Status lewat ubah_status_laporan().
create policy laporan_baca on public.laporan for select to authenticated using (asrama_id = public.asrama_saya());
create policy laporan_tulis on public.laporan for insert to authenticated
  with check (asrama_id = public.asrama_saya() and pelapor_id = auth.uid() and status = 'baru');
create policy laporan_hapus on public.laporan for delete to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');

create policy riwayat_baca on public.laporan_riwayat for select to authenticated
  using (exists (select 1 from public.laporan l where l.id = laporan_id and l.asrama_id = public.asrama_saya()));

create policy terdampak_baca on public.laporan_terdampak for select to authenticated using (profil_id = auth.uid());
create policy terdampak_catat on public.laporan_terdampak for insert to authenticated
  with check (profil_id = auth.uid() and exists (
    select 1 from public.laporan l where l.id = laporan_id and l.asrama_id = public.asrama_saya()));
create policy terdampak_batal on public.laporan_terdampak for delete to authenticated using (profil_id = auth.uid());

-- booking: semua melihat jadwal. Membuat atas nama sendiri. Membatalkan milik sendiri atau pengelola.
create policy booking_baca on public.booking for select to authenticated using (asrama_id = public.asrama_saya());
create policy booking_tulis on public.booking for insert to authenticated
  with check (asrama_id = public.asrama_saya() and profil_id = auth.uid());
create policy booking_batal on public.booking for delete to authenticated
  using (asrama_id = public.asrama_saya() and (profil_id = auth.uid() or public.peran_saya() = 'pengelola'));

-- barang hilang: semua baca, pelapor atau pengelola yang mengubah.
create policy barang_baca on public.barang for select to authenticated using (asrama_id = public.asrama_saya());
create policy barang_tulis on public.barang for insert to authenticated
  with check (asrama_id = public.asrama_saya() and pelapor_id = auth.uid() and status = 'dicari');
create policy barang_ubah on public.barang for update to authenticated
  using (asrama_id = public.asrama_saya() and (pelapor_id = auth.uid() or public.peran_saya() = 'pengelola'))
  with check (asrama_id = public.asrama_saya() and (pelapor_id = auth.uid() or public.peran_saya() = 'pengelola'));
create policy barang_hapus on public.barang for delete to authenticated
  using (asrama_id = public.asrama_saya() and (pelapor_id = auth.uid() or public.peran_saya() = 'pengelola'));

-- barang temuan: semua baca kolom umum, pos kelola. Klaim dan serah lewat fungsi.
create policy temuan_baca on public.temuan for select to authenticated using (asrama_id = public.asrama_saya());
create policy temuan_tulis on public.temuan for insert to authenticated
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');
create policy temuan_ubah on public.temuan for update to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');
create policy temuan_hapus on public.temuan for delete to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pos');

-- ciri pembeda: HANYA petugas pos. Pengelola, penghuni, dan penemu lain tidak bisa membaca.
create policy rahasia_pos on public.temuan_rahasia for all to authenticated
  using (public.peran_saya() = 'pos' and exists (
    select 1 from public.temuan t where t.id = temuan_id and t.asrama_id = public.asrama_saya()))
  with check (public.peran_saya() = 'pos' and exists (
    select 1 from public.temuan t where t.id = temuan_id and t.asrama_id = public.asrama_saya()));

-- kegiatan: semua baca, pengelola kelola. Peserta mendaftarkan diri sendiri.
create policy kegiatan_baca on public.kegiatan for select to authenticated using (asrama_id = public.asrama_saya());
create policy kegiatan_tulis on public.kegiatan for all to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');

create policy peserta_baca on public.kegiatan_peserta for select to authenticated using (profil_id = auth.uid());
create policy peserta_daftar on public.kegiatan_peserta for insert to authenticated
  with check (profil_id = auth.uid() and exists (
    select 1 from public.kegiatan k where k.id = kegiatan_id and k.asrama_id = public.asrama_saya()));
create policy peserta_batal on public.kegiatan_peserta for delete to authenticated using (profil_id = auth.uid());

-- piket: semua baca, pengelola atur. Tukar lewat tukar_piket(). Centang selesai: milik sendiri atau pengelola.
create policy piket_baca on public.piket for select to authenticated using (asrama_id = public.asrama_saya());
create policy piket_tulis on public.piket for all to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');

create policy selesai_baca on public.piket_selesai for select to authenticated using (asrama_id = public.asrama_saya());
create policy selesai_catat on public.piket_selesai for insert to authenticated
  with check (asrama_id = public.asrama_saya() and profil_id = auth.uid()
    and (public.peran_saya() = 'pengelola' or split_part(kunci, '|', 3) = public.nama_saya()));
create policy selesai_batal on public.piket_selesai for delete to authenticated
  using (asrama_id = public.asrama_saya()
    and (public.peran_saya() = 'pengelola' or split_part(kunci, '|', 3) = public.nama_saya()));

-- polling: semua baca, pengelola kelola. Suara milik sendiri, satu per polling.
create policy polling_baca on public.polling for select to authenticated using (asrama_id = public.asrama_saya());
create policy polling_tulis on public.polling for all to authenticated
  using (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola')
  with check (asrama_id = public.asrama_saya() and public.peran_saya() = 'pengelola');
create policy opsi_baca on public.polling_opsi for select to authenticated
  using (exists (select 1 from public.polling p where p.id = polling_id and p.asrama_id = public.asrama_saya()));
create policy opsi_tulis on public.polling_opsi for all to authenticated
  using (public.peran_saya() = 'pengelola' and exists (
    select 1 from public.polling p where p.id = polling_id and p.asrama_id = public.asrama_saya()))
  with check (public.peran_saya() = 'pengelola' and exists (
    select 1 from public.polling p where p.id = polling_id and p.asrama_id = public.asrama_saya()));
create policy suara_baca on public.suara for select to authenticated using (profil_id = auth.uid());
create policy suara_catat on public.suara for insert to authenticated
  with check (profil_id = auth.uid() and exists (
    select 1 from public.polling p where p.id = polling_id and p.asrama_id = public.asrama_saya()));

-- notifikasi: milik sendiri, atau siaran untuk peran dan lantai sendiri. Klien tidak bisa menulis.
create policy notif_baca on public.notifikasi for select to authenticated
  using (asrama_id = public.asrama_saya() and (
    untuk_profil = auth.uid()
    or (untuk_profil is null
        and public.peran_saya() = any (untuk_peran)
        and (cardinality(lantai) = 0 or public.lantai_saya() = any (lantai)))));
create policy notif_dibaca_baca on public.notifikasi_dibaca for select to authenticated using (profil_id = auth.uid());
create policy notif_dibaca_catat on public.notifikasi_dibaca for insert to authenticated with check (profil_id = auth.uid());
create policy notif_dibaca_hapus on public.notifikasi_dibaca for delete to authenticated using (profil_id = auth.uid());

/* ------------------------------------------------------------------ */
/* Hak akses. Mulai dari nol, beri sesedikit mungkin.                  */
/* ------------------------------------------------------------------ */

revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;

grant select on public.profil to authenticated;
-- Pengguna hanya boleh mengubah data dirinya, bukan peran, asrama, atau status aktif.
grant update (nama, kamar, lantai) on public.profil to authenticated;
-- Kode undangan hanya untuk pengelola (diambil lewat fungsi di tahap 3), tidak ikut dibaca penghuni.
grant select (id, nama, dibuat) on public.asrama to authenticated;

grant select, insert, update, delete on
  public.pengumuman, public.paket, public.barang, public.temuan, public.temuan_rahasia,
  public.kegiatan, public.piket, public.polling, public.polling_opsi to authenticated;
grant select, insert, delete on
  public.laporan, public.laporan_terdampak, public.booking, public.kegiatan_peserta,
  public.piket_selesai, public.notifikasi_dibaca to authenticated;
grant select, insert on public.sudah_dibaca, public.suara to authenticated;
grant select on public.laporan_riwayat, public.notifikasi to authenticated;

-- Fungsi yang boleh dipanggil dari klien. kirim_notif, pecah_kata, dan trigger tetap tertutup.
grant execute on function
  public.asrama_saya(), public.peran_saya(), public.lantai_saya(), public.nama_saya(),
  public.gabung_asrama(text, text, text, int),
  public.jumlah_baca(), public.jumlah_terdampak(), public.jumlah_peserta(), public.hasil_suara(), public.jumlah_per_lantai(),
  public.ubah_status_laporan(uuid, text, text), public.tukar_piket(int, text, int, text),
  public.klaim_temuan(uuid, uuid, text), public.serahkan_temuan(uuid)
to authenticated;

/* ------------------------------------------------------------------ */
/* Realtime: klien menyegarkan papan saat tabel ini berubah (RLS tetap berlaku). */
/* ------------------------------------------------------------------ */

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    alter publication supabase_realtime add table
      public.pengumuman, public.sudah_dibaca, public.paket, public.laporan, public.laporan_riwayat,
      public.laporan_terdampak, public.booking, public.barang, public.temuan, public.kegiatan,
      public.kegiatan_peserta, public.piket, public.piket_selesai, public.polling, public.polling_opsi,
      public.suara, public.notifikasi, public.profil;
  end if;
end $$;

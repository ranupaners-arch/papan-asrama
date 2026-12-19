-- Papan Asrama, tahap 3: kelola penghuni dan kode undangan, pembatasan percobaan kode.
-- Dijalankan setelah 20260102000000_tahap2.sql.

/* ------------------------------------------------------------------ */
/* Pembatasan tebak kode undangan                                      */
/* ------------------------------------------------------------------ */

create table public.gabung_percobaan (
  profil_id uuid not null references public.profil (id) on delete cascade,
  waktu timestamptz not null default now()
);
create index on public.gabung_percobaan (profil_id, waktu);
alter table public.gabung_percobaan enable row level security;
revoke all on public.gabung_percobaan from anon, authenticated;

-- Kode yang salah dikembalikan sebagai teks (bukan galat) supaya percobaan tetap tercatat.
-- Maksimal 8 percobaan salah per jam per akun.
drop function public.gabung_asrama(text, text, text, int);
create function public.gabung_asrama(p_kode text, p_nama text, p_kamar text, p_lantai int) returns text
language plpgsql security definer set search_path = public as $$
declare v_asrama uuid; v_profil public.profil;
begin
  if auth.uid() is null then raise exception 'Masuk dulu' using errcode = '42501'; end if;
  select * into v_profil from public.profil where id = auth.uid();
  if not found then raise exception 'Profil tidak ditemukan' using errcode = 'P0001'; end if;
  if v_profil.asrama_id is not null then raise exception 'Kamu sudah tergabung di sebuah asrama' using errcode = 'P0001'; end if;
  if (select count(*) from public.gabung_percobaan where profil_id = auth.uid() and waktu > now() - interval '1 hour') >= 8 then
    raise exception 'Terlalu banyak kode yang salah. Coba lagi satu jam lagi.' using errcode = 'P0001';
  end if;
  if length(trim(coalesce(p_nama, ''))) < 2 then raise exception 'Nama minimal 2 huruf' using errcode = 'P0001'; end if;
  if p_lantai is null or p_lantai not between 1 and 20 then raise exception 'Lantai tidak valid' using errcode = 'P0001'; end if;
  select id into v_asrama from public.asrama where upper(kode_undangan) = upper(trim(p_kode));
  if v_asrama is null then
    insert into public.gabung_percobaan (profil_id) values (auth.uid());
    return 'Kode undangan tidak dikenal';
  end if;
  update public.profil
     set asrama_id = v_asrama, nama = trim(p_nama), kamar = nullif(trim(coalesce(p_kamar, '')), ''),
         lantai = p_lantai, aktif = true, peran = 'penghuni'
   where id = auth.uid();
  return null;
end $$;
revoke all on function public.gabung_asrama(text, text, text, int) from public, anon, authenticated;
grant execute on function public.gabung_asrama(text, text, text, int) to authenticated;

/* ------------------------------------------------------------------ */
/* Kelola penghuni (pengelola)                                         */
/* ------------------------------------------------------------------ */

create function public.kode_undangan_saya() returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if public.peran_saya() is distinct from 'pengelola' then
    raise exception 'Hanya pengelola' using errcode = '42501';
  end if;
  return (select kode_undangan from public.asrama where id = public.asrama_saya());
end $$;

create function public.putar_kode_undangan() returns text
language plpgsql security definer set search_path = public as $$
declare v_kode text;
begin
  if public.peran_saya() is distinct from 'pengelola' then
    raise exception 'Hanya pengelola' using errcode = '42501';
  end if;
  update public.asrama
     set kode_undangan = upper(substr(md5(random()::text || clock_timestamp()::text), 1, 8))
   where id = public.asrama_saya()
  returning kode_undangan into v_kode;
  return v_kode;
end $$;

-- Mengubah penghuni: aktif atau nonaktif, peran (penghuni atau pos), kamar, lantai.
-- Pengelola tidak bisa mengubah dirinya atau pengelola lain, dan tidak bisa mengangkat pengelola baru
-- (itu dilakukan pemilik lewat SQL).
create function public.ubah_penghuni(p_id uuid, p_aktif boolean, p_peran text, p_kamar text, p_lantai int) returns void
language plpgsql security definer set search_path = public as $$
declare v_t public.profil;
begin
  if public.peran_saya() is distinct from 'pengelola' then
    raise exception 'Hanya pengelola' using errcode = '42501';
  end if;
  select * into v_t from public.profil where id = p_id and asrama_id = public.asrama_saya() for update;
  if not found then raise exception 'Penghuni tidak ditemukan' using errcode = 'P0001'; end if;
  if v_t.id = auth.uid() then raise exception 'Kamu tidak bisa mengubah akunmu sendiri di sini' using errcode = 'P0001'; end if;
  if v_t.peran = 'pengelola' then raise exception 'Akun pengelola tidak bisa diubah dari aplikasi' using errcode = 'P0001'; end if;
  if p_peran not in ('penghuni', 'pos') then raise exception 'Peran tidak valid' using errcode = 'P0001'; end if;
  if p_lantai is null or p_lantai not between 1 and 20 then raise exception 'Lantai tidak valid' using errcode = 'P0001'; end if;
  update public.profil
     set aktif = p_aktif, peran = p_peran, kamar = nullif(trim(coalesce(p_kamar, '')), ''), lantai = p_lantai
   where id = p_id;
  if not p_aktif then
    delete from public.langganan_push where profil_id = p_id;
  end if;
end $$;

revoke all on function public.kode_undangan_saya(), public.putar_kode_undangan(), public.ubah_penghuni(uuid, boolean, text, text, int) from public, anon, authenticated;
grant execute on function public.kode_undangan_saya(), public.putar_kode_undangan(), public.ubah_penghuni(uuid, boolean, text, text, int) to authenticated;

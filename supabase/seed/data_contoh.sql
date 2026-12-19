-- DATA CONTOH untuk percobaan. Semua nama fiktif.
-- Jalankan HANYA di proyek Supabase untuk demo atau staging, jangan di proyek asrama asli.
-- Membuat asrama terpisah bernama "(contoh)", jadi tidak tercampur dengan asrama sungguhan.
--
-- Cara: tempel di SQL editor Supabase. Isi v_email dengan email akunmu yang sudah pernah masuk
-- bila ingin langsung bergabung sebagai penghuni contoh (Salsa, kamar 308) dan punya paket contoh.
do $$
declare
  v_email text := '';  -- contoh: 'akunku@gmail.com'. Kosongkan bila tidak perlu.
  v_asrama uuid;
  v_user uuid;
  v_pol uuid;
  v_kode text;
begin
  insert into public.asrama (nama) values ('Asrama Kenanga (contoh)') returning id, kode_undangan into v_asrama, v_kode;

  insert into public.pengumuman (asrama_id, judul, isi, kategori, penulis, sematkan, lantai, tenggat, kedaluwarsa, waktu) values
    (v_asrama, 'Listrik lantai 1 padam sementara besok, 09.00 sampai 11.00',
     E'Teknisi mengganti panel utama lantai 1. Cabut charger dan laptop sebelum jam 09.00.\n\nLantai 2 dan 3 tidak terdampak.',
     'penting', 'Pak Heru, pengurus', true, '{1}', now() + interval '1 day', now() + interval '1 day 3 hours', now() - interval '3 hours'),
    (v_asrama, 'Iuran kas bulan ini jatuh tempo minggu depan',
     'Bayar ke bendahara di pos satpam atau transfer. Bukti bayar cukup difoto.',
     'keuangan', 'Bu Sari, bendahara', false, '{}', now() + interval '5 days', now() + interval '6 days', now() - interval '1 day'),
    (v_asrama, 'Jam tenang diperpanjang selama pekan ujian',
     'Jam tenang mulai 21.00 sampai 05.00 sampai ujian selesai.', 'umum', 'Pak Heru, pengurus', false, '{}', null, null, now() - interval '2 days');

  insert into public.piket (asrama_id, hari, tugas, area, nama) values
    (v_asrama, 0, 'Sapu dan pel', 'Selasar lantai 1', '{Raka,Gilang}'),
    (v_asrama, 1, 'Buang sampah', 'Tempat sampah belakang', '{Intan,Eko}'),
    (v_asrama, 2, 'Bersihkan dapur', 'Dapur lantai 1', '{Salsa,Rahma}'),
    (v_asrama, 3, 'Kamar mandi', 'Lantai 2', '{Nadia,Citra}'),
    (v_asrama, 4, 'Sapu dan pel', 'Selasar lantai 3', '{Dika,Nabila}'),
    (v_asrama, 5, 'Kerja bakti', 'Halaman', '{Fikri,Yuni,Rendi}'),
    (v_asrama, 6, 'Libur piket', '-', '{}');

  insert into public.kegiatan (asrama_id, judul, deskripsi, lokasi, mulai, durasi_menit, penyelenggara, kuota) values
    (v_asrama, 'Nonton bareng final futsal', 'Bawa camilan sendiri.', 'Ruang tamu lantai 1', now() + interval '2 days', 120, 'Seksi olahraga', 30),
    (v_asrama, 'Kerja bakti halaman', 'Bawa sapu dan sarung tangan.', 'Halaman depan', now() + interval '4 days', 90, 'Pak Heru', 0);

  insert into public.polling (asrama_id, pertanyaan, konteks, berakhir) values
    (v_asrama, 'Kerja bakti bulan ini hari apa?', 'Dipilih hari dengan suara terbanyak.', now() + interval '3 days')
  returning id into v_pol;
  insert into public.polling_opsi (polling_id, teks, urut) values (v_pol, 'Sabtu pagi', 1), (v_pol, 'Minggu pagi', 2);

  if v_email <> '' then
    select id into v_user from auth.users where lower(email) = lower(v_email);
    if v_user is null then
      raise notice 'Email % belum pernah masuk. Masuk dulu ke aplikasi, lalu jalankan ulang bagian ini.', v_email;
    else
      update public.profil set asrama_id = v_asrama, nama = 'Salsa', kamar = '308', lantai = 3, peran = 'penghuni', aktif = true where id = v_user;
      insert into public.paket (asrama_id, penerima_id, penerima, kamar, kurir, resi, rak, kode, batas)
      values (v_asrama, v_user, 'Salsa', '308', 'Shopee Express', 'SPX0001', 'B3', 'B3-4821', now() + interval '7 days');
      insert into public.barang (asrama_id, nama, jenis, ciri, lokasi, pelapor_id, pelapor, kontak)
      values (v_asrama, 'Payung lipat hitam', 'Perlengkapan', 'Ada tali merah di gagang', 'Selasar lantai 3', v_user, 'Salsa', 'Kamar 308');
    end if;
  end if;

  raise notice 'Asrama contoh dibuat. Kode undangan: %', v_kode;
end $$;

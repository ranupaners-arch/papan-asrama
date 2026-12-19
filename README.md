# Papan Asrama

Papan kendali kehidupan Asrama Kenanga (nama fiktif), proyek Cosmo Hacks 2026, tema tech for student and community life.

**Pengumuman tidak tenggelam, paket tidak hilang di pos, laporan kerusakan tidak diulang 20 kali di grup WhatsApp.** WhatsApp tetap untuk ngobrol, ini papan resminya.

Semua nama dan data adalah contoh fiktif. Tidak ada data penghuni asli.

![Tampilan desktop Papan Asrama](docs/tampilan-desktop.png)

| Desktop | HP |
| --- | --- |
| ![Halaman Hari ini di desktop](docs/tampilan-desktop.png) | ![Halaman Hari ini di HP](docs/tampilan-mobile.png) |

## Dua mode

| | Mode demo (bawaan) | Mode asli |
| --- | --- | --- |
| Aktif bila | `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` kosong | keduanya terisi di `.env.local` |
| Data | data contoh di `localStorage`, satu perangkat satu penghuni | Supabase, dipakai bersama |
| Login | tidak ada | tautan ke email (magic link) atau email dan kata sandi |
| Peran | pengalih peran untuk demo juri | dari tabel `profil`, ditegakkan row level security. Pengalih peran disembunyikan |

Mode demo tetap jalan tanpa internet dan dipakai untuk alur juri di bawah.

## Menjalankan


Butuh Node.js 20 atau lebih baru.

```bash
npm install
npm run dev        # http://localhost:5173
```

Build produksi dan cek hasilnya:

```bash
npm run build      # tsc --noEmit lalu vite build
npm run preview    # http://localhost:4173
```

## Pembeda: mekanisme yang terlihat

| Masalah di grup WA | Yang dilakukan papan |
| --- | --- |
| Pengumuman penting tertimbun obrolan | **Tempel dari WhatsApp**: pengelola menempel teks mentah, papan membuang obrolan, memilih pesan yang mirip pengumuman, lalu membuat kartu dengan kategori, audiens lantai, tenggat, dan hitung mundur. Aturan kata kunci di sisi klien (`src/lib/wa.ts`), tanpa AI dan tanpa server. |
| Tidak tahu siapa yang sudah baca | **Sudah baca**: penghuni menekan "Sudah saya baca". Pengelola melihat "41 dari 48", persen, dan daftar nama yang belum membaca, lalu bisa kirim pengingat. |
| Laporan sama dikirim berkali-kali | **Laporan anti duplikat**: saat mengetik laporan, papan mencari laporan terbuka yang serupa (kategori, lantai, kata). Penghuni cukup menekan "Saya juga mengalami", angka terdampak naik (12 jadi 13). Status baru, ditangani, selesai, dengan notifikasi ke penghuni. |
| Barang hilang dan temuan tidak ketemu | **Cocok otomatis**: barang hilang dicocokkan dengan temuan dari nama, ciri, jenis, dan lokasi (skor persen). Klaim memakai ciri pembeda yang disembunyikan dari publik, hanya petugas yang melihatnya. Tiga kali salah, klaim terkunci. |
| Paket menumpuk di pos | **Paket**: rak, kode ambil, batas waktu ambil, tanda lewat batas. Petugas pos menyerahkan paket setelah kode cocok. |
| Semua orang melihat semua tombol | **Pengalih peran** Penghuni, Pengelola, Petugas pos. Tiap peran hanya melihat aksi yang relevan. |
| Pengumuman lama menumpuk | **Kedaluwarsa otomatis** setelah tenggat lewat, masuk **arsip** yang bisa dicari. Tab **Hari ini** merangkum apa yang perlu dilakukan sekarang sesuai peran. |

## Fitur

Peran (pengalih di sidebar, di HP di bawah topbar, bukan login):

| | Penghuni (Salsa, kamar 308) | Pengelola (Pak Heru) | Petugas pos (Pak Wahyu) |
| --- | --- | --- | --- |
| Pengumuman | Sudah baca | Tempel WA, tulis manual, sematkan, hapus, lihat pembaca | Lihat |
| Paket | Lihat paket dan kode sendiri | Pantau semua dan yang lewat batas | Catat paket, tandai diambil |
| Kerusakan | Lapor, "Saya juga mengalami" | Ubah status dengan catatan | Lihat |
| Barang | Lapor hilang, klaim temuan | Pantau, hapus | Catat temuan, lihat ciri rahasia, serahkan |
| Ruang, polling, kegiatan | Booking, memilih, ikut | Batalkan booking apa pun | Lihat jadwal |

- **Hari ini** (halaman pembuka): ringkasan angka, daftar "perlu kamu lakukan" menurut peran (dengan tombol langsung), dan jadwal hari ini (piket, kegiatan, booking, tenggat, polling).
- **Ringkasan di halaman Hari ini**: sapaan dengan piket hari ini dan kegiatan terdekat, lalu empat angka (pengumuman aktif, paket, laporan terbuka, barang dicari) yang berubah menurut peran dan bisa diklik.
- **Pengumuman**: kategori dan filter, sematan, audiens lantai, tenggat dengan hitung mundur, sudah dibaca, arsip dengan pencarian. Pengumuman untuk lantai lain diredam di tampilan penghuni dan tidak dihitung "belum dibaca".
- **Paket**: rak, kode ambil (hanya terlihat pemilik), batas ambil, riwayat, verifikasi kode saat penyerahan atau "penerima lupa kode, cek KTM". Nama paket penghuni lain tidak ditampilkan ke penghuni.
- **Kerusakan**: kategori listrik, air, fasilitas, urgensi, lokasi per lantai, langkah status, riwayat, jumlah terdampak.
- **Barang**: hilang (form lengkap, status, catatan ketemu) dan ditemukan (lokasi temu dan simpan, ciri umum dan ciri rahasia), saran pencocokan di atas daftar dan di tiap kartu.
- **Jadwal piket**: 7 hari, giliran hari ini dengan centang dan progres, tukar giliran dengan pratinjau.
- **Kegiatan**: hitung mundur, kuota, ikut dan batal (RSVP), dan **polling warga** dengan persen langsung, satu perangkat satu suara.
- **Ruang bersama**: ruang belajar, dapur, lapangan, musholla. Pilih ruang, hari, jam, durasi, nama. Slot terpakai terkunci, bentrok ditolak dengan pesan jelas, jadwal semua ruang per hari ditampilkan.
- **Tata tertib**: jam penting, aturan ringkas (akordeon), kontak pengelola, satpam, bendahara, klinik, dan darurat (tombol telepon).
- **Lonceng notifikasi**: paket baru, pengumuman, status laporan, temuan, dengan tanda belum dibaca. Isinya mengikuti peran.
- **Pencarian global** (`/` atau `Ctrl/Cmd+K`): pengumuman termasuk arsip, piket, kegiatan, barang hilang dan temuan, laporan, dan paket (penghuni hanya melihat paketnya sendiri).
- Toast untuk setiap aksi, mode gelap dan terang, responsif sampai lebar HP.
- Data tersimpan di `localStorage`. Tombol "Kembalikan data contoh" di bawah halaman mengulang dari awal. Tanggal data contoh dihitung dari hari ini, jadi papan selalu terlihat hidup.

## Alur demo juri (sekitar 2 menit)

Mulai dari data contoh segar (**Kembalikan data contoh** di bagian bawah halaman).

1. **Pengumuman WA tenggelam** (0:00). Pilih peran **Pengelola**. Buka tab **Pengumuman**, klik **Tempel dari WhatsApp**, lalu klik contoh **Air mati, 6 pesan**. Itu salinan grup yang penuh obrolan, pengumuman penting terselip di tengah.
2. **Tempel jadi kartu** (0:20). Papan menyatakan "Dari 6 pesan, 1 dikenali sebagai pengumuman". Kartu terbentuk: kategori Penting, audiens Lantai 2 dan 3, tenggat dengan hitung mundur, disematkan. Klik **Posting kartu**. Kartu muncul paling atas.
3. **Sudah dibaca 41 dari 48** (0:40). Di kartu "Simulasi evakuasi kebakaran" tertulis **40 dari 48**. Ganti peran ke **Penghuni**, buka lonceng (notifikasi belum dibaca), lalu tekan **Sudah saya baca** di tab **Hari ini** atau di kartunya. Kembali ke **Pengelola**: **41 dari 48**, dengan daftar nama yang belum membaca di detail kartu.
4. **Laporan air lantai 3 jadi 13 terdampak** (1:00). Sebagai **Penghuni**, buka **Kerusakan**. Laporan "Air tidak mengalir di kamar mandi lantai 3" menunjukkan **12 terdampak**. Tekan **Saya juga mengalami**, jadi **13**. Untuk menunjukkan anti duplikat: **Lapor kerusakan**, kategori Air, lantai 3, lokasi "Kamar mandi lantai 3", ketik "Air tidak mengalir di keran dan shower". Papan menawarkan bergabung ke laporan yang sudah ada. Ganti ke **Pengelola**, tekan **Mulai tangani** lalu **Ya, tangani**: status jadi ditangani dan penghuni dapat notifikasi.
5. **Paket rak B3 kode ambil** (1:20). Sebagai **Penghuni**, buka **Paket**: Shopee Express di **rak B3**, kode ambil **B3-4821**, batas ambil 7 hari. Ganti ke **Petugas pos**, klik **Tandai diambil** pada paket Salsa, ketik `B3-4821`. Paket pindah ke "Sudah diambil".
6. **Payung hilang cocok temuan** (1:40). Sebagai **Penghuni**, buka **Barang**. Di atas daftar ada saran pencocokan: payung lipat hitam yang dilaporkan hilang cocok dengan temuan di pos satpam (sekitar 90%). Klik **Cek dan klaim** (atau buka sub-tab **Barang ditemukan**), tulis "ada tali merah di gagang dan inisial S". Klaim lolos dan muncul kode klaim. Ciri pembedanya tidak pernah tampil di papan publik. Ganti ke **Petugas pos**, buka **Barang**, sub-tab **Barang ditemukan**, tekan **Tandai diserahkan**: laporan hilangnya otomatis jadi "Sudah ketemu".
7. **Penutup** (1:55). "WhatsApp tetap untuk ngobrol, ini papan resminya."

Tambahan bila ada waktu: pesan ruang belajar jam 19.00 hari ini (bentrok ditolak karena sudah dipesan), isi polling kerja bakti dan lihat persennya berubah, ketik `payung` di pencarian, buka tab **Tata tertib**, dan ganti ke mode gelap.

## Struktur kode

```
src/
  main.tsx            provider dan impor CSS
  App.tsx             susunan halaman, tab, peran, aksi dan konfirmasi
  types.ts            tipe data
  lib/
    store.tsx         reducer, localStorage, pembuatan notifikasi
    seed.ts           data contoh Asrama Kenanga (tanggal dihitung dari hari ini)
    wa.ts             pengurai teks WhatsApp (aturan, tanpa AI)
    asrama.ts         penghuni contoh, pencocokan barang, cek klaim, laporan serupa, bentrok ruang
    time.ts, search.ts, hooks.ts
  components/         Topbar, Navigasi (sidebar dan navigasi bawah), Ringkasan, PeranSwitch, Lonceng, Modal, Toast, Konfirmasi, Form, Badges, Icons, Kecil
  features/           HariIni, Pengumuman (+Modal, TempelWA), Paket, Kerusakan, BarangTemuan (+Barang), Piket,
                      Kegiatan (+Polling), Ruang, Info, HasilCari
  styles/             tokens (warna, tipografi, jarak), motion, base, komponen, fitur, baru, shell
```

## Keputusan teknis

- **Stack: Vite, React 19, TypeScript, CSS biasa.** Rancangan awal memakai TanStack Start dan Supabase. Diganti karena demo tidak butuh server, akun, atau database: setup lebih cepat, tidak ada kunci rahasia, dan demo jalan tanpa internet. Untuk data bersama antar-perangkat, ganti `src/lib/store.tsx` (muat dan simpan) dengan Supabase.
- **Gerak** memakai token dan potongan dari skill transitions-dev: modal, toast, tabs sliding, angka berubah halus, centang sukses, goyang saat galat, dan animasi masuk berjenjang. Semuanya mematuhi `prefers-reduced-motion`.
- **Tampilan** diperiksa lewat kode dan pengukuran kontras; belum dirender di browser pada sesi ini (tidak ada browser terpasang dan unduhan diblokir). Yang sudah diuji: build lolos, logika pengurai WA, pencocokan, cek klaim, dan deteksi laporan serupa dijalankan di Node, dan semua panel dirender di server untuk ketiga peran tanpa galat. Cek visual di HP dan desktop (terutama deretan 9 tab, lonceng, dan grid slot ruang) masih perlu dilakukan sebelum demo. Prinsipnya mengikuti skill better-interface: kontras pasangan warna utama diukur (minimal 4.5:1) pada kedua tema, status tidak hanya dibedakan warna (selalu ada ikon dan teks), area sentuh minimal 40px, fokus keyboard terlihat, modal punya jebakan fokus dan tutup dengan Esc, tab bisa dioperasikan dengan panah.
- **Papan kendali, bukan CRUD.** Fitur hasil riset portal penghuni (paket, laporan, booking, polling, RSVP, temuan, tata tertib, notifikasi) digabung dengan lima mekanisme yang membedakan: tempel WA jadi kartu, sudah dibaca, laporan anti duplikat, pencocokan hilang dan temuan, dan peran. Yang sengaja tidak dibuat: pembayaran, feed atau chat bebas, chatbot, login lengkap.
- **Pengurai WA berbasis aturan.** Pesan dipisah lewat pola `[tanggal jam] Nama:`, dinilai (kata kunci, jam, hari, nada resmi, panjang), pesan terbaik dibersihkan (salam, emoji, format `*tebal*`), lalu kategori, lantai, dan tenggat ditebak (hari, `tgl 25`, `21 Des`, `besok`, `jam 08.00 sampai 12.00`, `paling lambat`). Hasilnya selalu bisa disunting sebelum diposting.
- **Hitungan sudah baca** disimpan sebagai angka per pengumuman (contoh data), ditambah satu bila perangkat ini menekan tombolnya. Daftar nama yang belum membaca diturunkan secara deterministik dari daftar 48 penghuni contoh, tidak disimpan.
- **Pencocokan** memberi skor: kemiripan nama dan ciri (Dice atas kata, tanpa kata umum) 50, jenis sama 20, lokasi berdekatan 25. Saran muncul mulai skor 55. Klaim lolos bila separuh kata ciri rahasia (minimal dua) disebut pemilik.
- Tanpa font dari internet: memakai Inter jika terpasang, selain itu font sistem.

## Batasan

- Belum ada login. Pengalih peran hanya saklar lokal untuk demo, jadi hak akses tidak ditegakkan di sisi server.
- Satu perangkat mewakili satu penghuni (Salsa, kamar 308, lantai 3). "Satu orang satu suara" dan "sudah dibaca" berlaku per perangkat, bukan per akun.
- Notifikasi hanya dalam aplikasi, tidak ada push atau pesan WhatsApp keluar. Tombol "Ingatkan" hanya menampilkan toast.
- Pengurai WA mengenali pola umum Bahasa Indonesia. Teks yang sangat tidak biasa perlu disunting manual di pratinjau.
- Data per browser, belum dibagikan antar-perangkat.
- Pengelola belum bisa membuat polling baru. Dua polling contoh sudah tersedia.
- Piket memakai pola tetap per minggu. Tukar giliran berlaku untuk semua minggu.
- Referensi tampilan: affectUI dipakai untuk pola empty state dan segmented control. Mobbin tidak tersedia di sesi ini, jadi tidak dipakai.

## Tampilan dan navigasi (status terakhir)

- Layar lebar (960px ke atas): sidebar hijau tua berisi merek, pengalih peran, dan sembilan bagian. Topbar berisi pencarian, lonceng, dan mode gelap.
- HP dan tablet: topbar, pengalih peran, lalu navigasi bawah lima tombol (Hari ini, Pengumuman, Jadwal piket, Barang, Lainnya). Bagian lain ada di lembar "Lainnya". Untuk petugas pos, tombol utamanya Hari ini, Paket, Barang, Pengumuman.
- Palet hijau asrama dengan aksen kuning kunyit di atas latar krem. Gaya kerangka ada di `src/styles/shell.css`.
- Sudah dicek lewat screenshot Playwright di lebar 320, 360, 390, 768, 1024, dan 1280, mode terang dan gelap, semua bagian, modal, toast, dan lonceng. Screenshot di `docs/`.

## Mode asli: Supabase (tahap 1)

Yang sudah ada: skema dan RLS (`supabase/migrations/20260101000000_skema.sql`), login, peran dari profil, data bersama dengan pembaruan realtime, notifikasi dalam aplikasi dari trigger database, dan seed contoh terpisah. Yang belum: foto, push, pengingat otomatis, WhatsApp berbantuan AI (tahap 2), dan layar kelola penghuni, ekspor, arsip unduhan (tahap 3).

### Peran dan hak akses

| Tabel atau fungsi | Penghuni | Pengelola | Petugas pos |
| --- | --- | --- | --- |
| pengumuman | baca | baca, tulis, hapus | baca |
| sudah_dibaca | catat dirinya, lihat hitungan | lihat siapa yang sudah baca | catat dirinya |
| paket | hanya miliknya | baca semua | baca dan tulis semua |
| laporan | baca, buat, "saya juga" | ubah status lewat `ubah_status_laporan` | baca, buat |
| barang hilang | baca, kelola miliknya | kelola semua | baca |
| temuan | baca ciri umum, klaim lewat `klaim_temuan` | baca ciri umum | kelola, serah lewat `serahkan_temuan` |
| `temuan_rahasia` (ciri pembeda) | tidak bisa | tidak bisa | baca dan tulis |
| booking, polling, kegiatan, piket | pakai fitur, ubah miliknya | kelola | pakai fitur |
| profil | hanya dirinya | semua penghuni asrama | semua penghuni asrama |

Peran, asrama, dan status aktif tidak bisa diubah dari aplikasi, hanya lewat SQL oleh pemilik proyek. Ciri pembeda barang temuan tidak pernah dikirim ke klien non-pos: pemeriksaan klaim terjadi di fungsi server. Tumpang tindih booking dan kuota kegiatan dijaga database.

### Menyiapkan proyek Supabase (dikerjakan pemilik)

1. Buat proyek di supabase.com. Kunci apa pun diisi sendiri lewat dashboard, jangan ditempel di chat atau commit.
2. SQL editor: tempel isi `supabase/migrations/20260101000000_skema.sql`, jalankan. (Atau `supabase link` lalu `supabase db push`.)
3. Authentication > URL Configuration: isi Site URL dengan alamat aplikasi, dan tambahkan `http://localhost:5173` ke Redirect URLs untuk pengembangan. Authentication > Providers > Email aktif.
4. Salin `.env.example` menjadi `.env.local`, isi `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY` (kunci anon atau publishable dari Project Settings > API). Jangan pernah mengisi kunci `service_role`.
5. Buat asrama dan pengelola pertama: ikuti `supabase/seed/jadikan_pengelola.sql.example`. Penghuni lain bergabung lewat kode undangan (`select kode_undangan from asrama` di SQL editor), lalu pengelola menaikkan peran pos dengan SQL yang sama.
6. Opsional, untuk percobaan: `supabase/seed/data_contoh.sql` membuat asrama terpisah bernama "Asrama Kenanga (contoh)". Jalankan hanya di proyek demo atau staging, bukan di proyek asrama asli.
7. `npm run dev`, buka alamat lokal, masuk dengan email.

### Deploy: Cloudflare Pages (dikerjakan pemilik, belum dijalankan)

Tidak ada yang sudah dideploy dari proyek ini.

1. Dashboard Cloudflare > Workers & Pages > Create > Pages > Connect to Git, pilih repo.
2. Build command `npm run build`, output directory `dist`, Node 20 atau lebih baru.
3. Settings > Environment variables (Production): `VITE_SUPABASE_URL` dan `VITE_SUPABASE_ANON_KEY`.
4. Setelah URL Pages terbit, masukkan ke Supabase > Authentication > URL Configuration (Site URL dan Redirect URLs).
5. Tanpa Git: `npm run build` lalu `npx wrangler pages deploy dist` setelah `wrangler login`.

`public/_headers` memasang header keamanan dasar di Cloudflare Pages.

### Menguji

```bash
npm run test:db   # 17 uji skema, RLS, RPC, trigger, seed (Postgres PGlite, tanpa Supabase sungguhan)
npx playwright test   # demo desktop dan HP, gerbang login mode asli; screenshot ke docs/e2e-*.png
```

Uji klien terhadap Supabase sungguhan belum dijalankan: sandbox ini tidak punya proyek Supabase. Yang teruji adalah SQL-nya (PGlite), kode klien lewat TypeScript dan build, dan tampilan gerbang login. Lapisan `src/lib/remote.tsx` (pemetaan baris ke tampilan dan aksi ke tulis) perlu dicoba sekali di proyek staging sebelum dipakai asrama.

### Keputusan dan batasan tahap 1

- Tampilan dan komponen tidak dirombak. `useBoard()` tetap mengembalikan bentuk data yang sama. `src/lib/store.tsx` (demo) dan `src/lib/remote.tsx` (Supabase) menyediakan konteks yang sama. Aksi diterapkan dulu ke tampilan lalu dikonfirmasi server, dan galat ditampilkan sebagai toast.
- `SAYA` di `src/lib/asrama.ts` kini diisi dari profil saat login (mode asli), bukan konstanta Salsa.
- Kode undangan sudah dipakai untuk bergabung, karena tanpa itu siapa saja yang tahu alamat aplikasi bisa masuk. Layar pengelola untuk membuat, memutar kode, dan menonaktifkan penghuni belum ada (tahap 3), sementara lewat SQL.
- Belum ada layar untuk pengelola mengatur piket, kegiatan, dan polling baru. Isinya diatur lewat SQL atau seed sampai ada layarnya.
- "Milik saya" untuk barang hilang masih dicocokkan lewat nama panggilan. Dua penghuni bernama sama bisa saling melihat laporan sebagai miliknya (RLS tetap mencegah mengubahnya).
- Pengingat "paket belum diambil" dan "belum dibaca" di aplikasi masih tombol toast, belum otomatis.

## Tahap 2: terasa hidup

Migrasi tambahan: `supabase/migrations/20260102000000_tahap2.sql` (jalankan setelah skema tahap 1).

### Notifikasi
- **Dalam aplikasi, realtime**: dibuat trigger database saat paket tiba, pengumuman diposting (hormati lantai sasaran), status laporan berubah, ada temuan baru. Klien tidak bisa membuat notifikasi sendiri.
- **Web push**: tombol "Aktifkan notifikasi HP ini" di profil (mode asli). Butuh langkah pemilik:
  1. `npx web-push generate-vapid-keys`. Kunci publik ke `VITE_VAPID_PUBLIC_KEY` (`.env.local` dan variabel Cloudflare Pages).
  2. `supabase secrets set VAPID_PUBLIC_KEY=... VAPID_PRIVATE_KEY=... VAPID_SUBJECT=mailto:emailmu PUSH_WEBHOOK_SECRET=<string acak panjang>` (isi sendiri di terminal, jangan di chat).
  3. `supabase functions deploy kirim-push --no-verify-jwt` (webhook tidak membawa JWT pengguna, pengamannya header rahasia).
  4. Dashboard Supabase > Database > Webhooks: buat webhook INSERT pada `public.notifikasi` ke fungsi `kirim-push`, tambah header HTTP `x-webhook-secret` berisi nilai yang sama.
  Isi push untuk paket dan temuan dibuat umum (tanpa kode ambil atau kode klaim) karena tampil di layar kunci. Di iPhone, push hanya jalan setelah aplikasi dipasang ke layar utama.

### Pengingat otomatis
`public.buat_pengingat()` membuat notifikasi: paket belum diambil 3 hari, pengumuman aktif belum dibaca setelah sehari (maksimal seminggu terakhir), dan piket besok (mulai pukul 16.00 WIB). Tiap hal hanya diingatkan sekali per orang (`pengingat_terkirim`). Waktu mengikuti WIB. Migrasi menjadwalkannya tiap jam lewat `pg_cron` bila ekstensinya aktif. Bila migrasi mencetak peringatan, aktifkan pg_cron di Database > Extensions, lalu jalankan `select cron.schedule('papan-pengingat', '0 * * * *', 'select public.buat_pengingat()');`. Tombol "Ingatkan" pengelola di detail pengumuman masih toast saja.

### Foto barang hilang dan temuan
Kolom foto opsional di form lapor hilang dan lapor temuan (mode asli). Foto dikecilkan di browser (maks 1280 px, JPEG, di bawah 1,5 MB), disimpan di bucket privat `foto-barang` pada jalur `<asrama>/<acak>.jpg`, dan ditampilkan lewat tautan bertanda tangan 1 jam. Batas ukuran dan jenis berkas juga dijaga bucket. Hanya anggota asrama itu yang bisa membaca atau mengunggah. Petugas pos diingatkan jangan memotret ciri pembeda. Foto yang gagal disimpan tidak otomatis dibersihkan, dan penghapusan laporan belum menghapus berkasnya.

### Tempel WhatsApp dibantu AI
Tombol "Rapikan dengan AI" di dialog Tempel dari WhatsApp (pengelola, mode asli) memanggil edge function `supabase/functions/urai-wa`. Layar sunting tetap ada sebelum posting. Bila AI gagal atau belum disiapkan, aturan klien (`src/lib/wa.ts`) tetap dipakai. Nomor telepon dan email disamarkan sebelum teks dikirim. Keluaran model divalidasi ulang (`validasi.ts`) dan tidak dipercaya mentah.

**Asumsi yang perlu dikonfirmasi pemilik:** saya tidak menemukan dokumentasi publik KukerKey, jadi fungsi ini mengasumsikan API gaya OpenAI `POST {BASE_URL}/chat/completions` dengan header Bearer. Bila KukerKey berbeda, cukup ubah satu blok `fetch` di `index.ts`. Siapkan sendiri:
`supabase secrets set KUKERKEY_API_KEY=... KUKERKEY_BASE_URL=... KUKERKEY_MODEL=...` lalu `supabase functions deploy urai-wa`.

### Menguji tahap 2
```bash
npm run test:db   # 22 uji: ditambah pengingat, kebijakan foto, langganan push, kode undangan, kelola penghuni
npm run test:fn   # penyaring keluaran AI dan penyamaran kontak
npm run test:e2e  # Playwright
```
Belum teruji tanpa Supabase dan layanan sungguhan: unggah foto sungguhan, pengiriman push, panggilan ke KukerKey, dan jadwal pg_cron. SQL-nya teruji di PGlite (storage ditiru secukupnya), fungsi edge hanya lolos pemeriksaan logika murni.

## Tahap 3: siap asrama beneran

Migrasi tambahan: `supabase/migrations/20260103000000_tahap3.sql` (jalankan setelah tahap 2).

### Satu asrama, satu ruang
- Semua data membawa `asrama_id` dan dibatasi RLS per asrama. Penghuni asrama lain tidak melihat apa pun (diuji).
- **Kode undangan**: pengelola membuka tab **Kelola**, melihat, menyalin, atau membuat kode baru (kode lama langsung mati). Penghuni baru masuk dengan email, memasukkan kode, mengisi nama, kamar, dan lantai.
- **Anti tebak kode**: maksimal 8 kode salah per jam per akun, dicatat di database.
- **Daftar penghuni** (tab Kelola, mode asli): cari, saring aktif atau nonaktif, ubah kamar dan lantai, jadikan petugas pos atau penghuni, nonaktifkan dan aktifkan lagi. Akun nonaktif langsung kehilangan akses data (RLS), langganan push-nya dicabut, dan layarnya berubah jadi "Akunmu sedang nonaktif" saat tab dibuka lagi. Pengelola tidak bisa mengubah dirinya atau pengelola lain, dan tidak bisa mengangkat pengelola baru: itu tetap lewat SQL oleh pemilik.
- "Menambah penghuni" dilakukan lewat kode undangan, bukan pengelola membuatkan akun.

### Laporan bulanan dan arsip
- **Laporan bulanan** (tab Kelola, juga di demo): pilih bulan dari 12 bulan terakhir. Isinya pengumuman, laporan kerusakan (masuk, selesai, rata-rata jam penyelesaian, per kategori), paket (tiba, diambil, lewat batas, rata-rata lama ambil), barang dan temuan, kegiatan. Unduh sebagai CSV (UTF-8 dengan BOM untuk Excel) atau cetak ke PDF dari dialog cetak browser. Sel yang diawali `=`, `+`, `-`, `@` diberi tanda petik supaya tidak dijalankan Excel sebagai rumus.
- **Arsip pengumuman**: sudah bisa dicari. Sekarang bisa diunduh (seluruh arsip atau hanya hasil pencarian) sebagai CSV.
- Semua baris dibaca dari data yang sudah dimuat klien tanpa batas jumlah. Untuk asrama dengan arsip bertahun-tahun, tambahkan paginasi atau ekspor sisi server.

### Pengujian
```bash
npm run build
npm run test:db     # skema, RLS, RPC, trigger, pengingat, storage, kode undangan (PGlite)
npm run test:fn     # penyaring AI, laporan bulanan, CSV
npm run test:e2e    # Playwright: demo, gerbang login, dan alur asli (desktop 1280 dan HP 390)
```
Playwright memakai Chromium bawaan dan menyimpan tangkapan layar ke `docs/e2e-*.png`.

**Alur asli di Playwright** memakai Supabase tiruan (`e2e/fakeSupabase.ts`, lewat `page.route`) dengan sesi yang disuntikkan. Ia menguji lapisan klien: pemetaan data, gerbang sesi, peran dari profil, pengalih peran tersembunyi, tab Kelola hanya untuk pengelola, tulis ke database, unduhan CSV, layar gabung dan nonaktif. Ia **tidak** menguji RLS atau SQL (itu tugas `test:db`) dan **tidak** menggantikan percobaan di Supabase staging sungguhan. Ujinya sempat menangkap satu galat nyata: keadaan awal tanpa data piket membuat layar kosong crash, sudah diperbaiki.

### Status
- Selesai di kode: tahap 1, 2, dan 3 sesuai prompt.
- Belum terbukti di layanan sungguhan: seluruh jalur Supabase asli (login email, realtime, storage, edge function, push, pg_cron). Langkah staging: jalankan tiga migrasi, isi `.env.local`, masuk dengan emailmu, angkat jadi pengelola lewat `supabase/seed/jadikan_pengelola.sql.example`, lalu jalan-jalan sebagai tiap peran.
- Belum ada: tombol "Ingatkan" masih toast. Foto yatim tidak dibersihkan otomatis. Paginasi data besar. Ubah pilihan polling setelah dibuat, dan pembuatan piket per minggu yang berbeda (pola tetap tiap minggu).

## Mengatur piket, kegiatan, dan polling (pengelola)

Tanpa SQL lagi. Pengelola melihat tombol tambahan, penghuni dan petugas pos tidak (dan database menolak tulisan mereka lewat RLS):
- **Jadwal piket**: tombol **Atur** di tiap hari. Isi tugas, area, dan daftar petugas (satu nama per baris). Pola berlaku tiap minggu. Di mode asli, nama yang tidak sama persis dengan nama profil penghuni aktif diberi peringatan, karena pengingat piket dan tukar giliran mencocokkan nama.
- **Kegiatan**: **Tambah kegiatan**, **Ubah**, **Hapus**. Kuota 0 berarti tanpa batas (sebelumnya kuota 0 membuat kartu menampilkan angka rusak, sudah diperbaiki).
- **Polling**: **Buat polling** (2 sampai 6 pilihan, batas waktu) dan **Hapus polling**. Pilihan tidak bisa diubah setelah dibuat supaya suara tetap adil.
- Hari piket tanpa petugas kini tampil sebagai "Belum ada petugas" di Ringkasan dan tidak merusak progres.
- Uji: `e2e/atur.spec.ts` (demo dan alur asli, desktop dan HP).

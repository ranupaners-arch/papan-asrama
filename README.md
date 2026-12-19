# Papan Asrama

Papan kendali kehidupan Asrama Kenanga (nama fiktif). **Pengumuman tidak tenggelam, paket tidak hilang di pos, laporan kerusakan tidak diulang 20 kali di grup WhatsApp.** WhatsApp tetap untuk ngobrol, ini papan resminya.

Semua nama dan data adalah contoh fiktif. Tidak ada data penghuni asli.

![Halaman login](docs/login.png)
![Dashboard pengelola](docs/dashboard-pengelola.png)

## Fullstack: login, role, Postgres

Versi ini sudah fullstack. Login pakai **Better Auth** (email + password), database **Postgres** lewat **Drizzle ORM**, server **Hono** yang melayani API sekaligus build Vite. Data tidak lagi di localStorage.

Satu akun satu role, nempel di tabel `user`, tidak bisa diganti sendiri:

| Role | Bisa apa |
| --- | --- |
| `penghuni` | Baca pengumuman, lapor kerusakan, lapor barang hilang, klaim temuan, booking ruang, ikut kegiatan, polling. Role awal semua akun baru. |
| `pengelola` | Semua aksi pengelola: posting/hapus/sematkan pengumuman, ubah status laporan, hapus barang, reset data contoh, dan menaikkan role user lain. |
| `pos` | Catat paket, tandai paket diambil, catat barang temuan, serahkan temuan. |

Aturan role diperiksa di server pada `POST /api/aksi`, bukan cuma tombol disembunyikan. Pendaftaran publik boleh, tapi role awal selalu `penghuni` (field role tidak bisa diisi dari form daftar). Hanya pengelola yang bisa mengubah role orang lain lewat `PATCH /api/admin/users/:id/role`.

### Menjalankan dengan Postgres (Docker)

```bash
cp .env.example .env        # sesuaikan DATABASE_URL dan BETTER_AUTH_SECRET
docker compose up -d        # Postgres 17 di localhost:5433
npm install
npm run db:migrate          # buat tabel dari folder drizzle/
npm run db:seed             # akun demo + data contoh papan
npm run build
npm start                   # http://localhost:8787
```

### Menjalankan tanpa Docker (PGlite lokal)

Kalau `DATABASE_URL` kosong, server memakai PGlite (Postgres yang jalan di proses Node, data di folder `.pglite`). Skema dan query sama persis, cukup buat coba-coba:

```bash
npm install
npm run db:migrate
npm run db:seed
npm run build
npm start
```

### Pengembangan

Dua terminal: `npm run dev:server` (API di 8787) dan `npm run dev` (Vite di 5173, `/api` diproksi ke server).

### Akun demo

Password demo `papan-demo-123` (ganti lewat env `SEED_PASSWORD` saat seed, dan hapus akun demo sebelum dipakai beneran):

- `salsa@asrama.local` penghuni
- `heru@asrama.local` pengelola
- `wahyu@asrama.local` petugas pos

### Struktur

- `server/index.ts` Hono: `/api/auth/*` Better Auth, `GET /api/board`, `POST /api/aksi` dengan izin per role, endpoint admin user, static `dist/`.
- `server/schema.ts` skema Drizzle: tabel auth plus satu tabel per entitas (pengumuman, paket, laporan_kerusakan, barang_hilang, barang_temuan, kegiatan, polling, booking_ruang, notifikasi, piket, keadaan_user). Payload entitas di kolom jsonb `data` supaya perilaku fitur lama utuh.
- `server/board.ts` menyusun dan menyimpan BoardState dari database, keadaan per user (sudah baca, saya terdampak, ikut kegiatan, pilihan polling, notif dibaca) dipisah di `keadaan_user`.
- `src/lib/reducer.ts` logika aksi yang sama dipakai klien (optimistis) dan server (resmi).
- `drizzle/` migrasi SQL hasil `npm run db:generate`.

---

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

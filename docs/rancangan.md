# Rancangan kecil, Papan Pengumuman Asrama buat Cosmo Hacks

Mulai 19 Des 2026 jam 23.00 WIB, tema tech for student and community life.
Syarat hadiah: update divisi dan negara di Devpost, gabung Discord (sudah).

## Masalahnya
Info asrama nyebar di grup chat, ketumpuk, susah dicari lagi. Jadwal piket, kegiatan, barang hilang, semua campur.

## Solusinya
Satu papan pengumuman digital:
- Kategori: pengumuman, jadwal piket, kegiatan, barang hilang
- Pengurus posting, penghuni lihat dan cari
- Jadwal piket per minggu, siapa giliran hari ini kelihatan
- Barang hilang ada status, masih dicari atau sudah ketemu
- Pengumuman penting disematkan di atas

## Demo buat juri
1. Buka papan, pengumuman penting di atas
2. Lihat jadwal piket minggu ini
3. Posting barang hilang, muncul di kategori
4. Tandai sudah ketemu, status berubah

## Stack
TanStack Start, Supabase. Data contoh, jangan data asli penghuni.

## Urutan bangun
1. Papan dan kategori
2. Jadwal piket
3. Posting barang hilang dan status
4. Halaman demo, video, tulisan Devpost

## Pembaruan: papan kendali (sesi lanjutan)
Dikritik terlalu mirip CRUD, jadi ditambah fitur portal penghuni (paket, laporan kerusakan, booking ruang, polling, RSVP, barang temuan, tata tertib, notifikasi) dan lima pembeda: tempel WhatsApp jadi kartu, sudah dibaca (41 dari 48), laporan anti duplikat (saya juga mengalami), pencocokan hilang dan temuan dengan klaim privat, serta pengalih peran. Pengumuman kedaluwarsa otomatis ke arsip, tab "Hari ini" jadi pembuka.
Tidak dibuat: pembayaran, chat bebas, chatbot, login. Detail, alur demo 2 menit, dan batasan ada di README.

## Status (tahap lanjutan)
Tahap 1 (Supabase, login, peran, RLS, seed terpisah), tahap 2 (notifikasi realtime dan push, pengingat otomatis, foto, tempel WhatsApp dengan AI) dan tahap 3 (kode undangan, kelola penghuni, laporan bulanan, arsip unduh, uji Playwright) sudah ditulis. Detail, cara menyiapkan Supabase dan Cloudflare Pages, serta daftar yang belum terbukti di layanan sungguhan ada di README. Belum ada deploy dan tidak ada kunci di repo.

# Cara kerja agent di proyek ini

Ikuti pola harness: konteks jelas, alat terdaftar, izin tegas, sesi bisa dilanjutkan.

## Konteks
- Baca .kiro/steering/product.md dan docs/rancangan.md sebelum mengubah kode.
- Baca skill di .agents/skills yang relevan sebelum kerja: grill-with-docs untuk rancangan, better-interface untuk mutu tampilan, transitions-dev untuk gerak.
- Jangan mengarang fitur di luar rancangan dan perintah terakhir. Kalau ragu, pilih yang paling ringan buat demo.

## Alat
- MCP terdaftar di .kiro/settings/mcp.json: github, cloudflare, context7, affectui, mobbin.
- context7 untuk dokumentasi library terbaru. mobbin dan affectui untuk referensi tampilan. github dan cloudflare hanya kalau memang dibutuhkan.
- Kalau MCP minta login, berhenti dan laporkan. Jangan minta token ditulis di chat atau file.

## Izin
- Boleh: baca dan ubah file di folder proyek ini, install dependency proyek, jalankan build dan preview lokal.
- Tidak boleh tanpa izin pemilik: push, deploy, hapus data, ubah file di luar folder proyek, simpan secret.
- Setiap selesai satu tahap, build harus lolos. Kalau gagal, perbaiki dulu sebelum lanjut.

## Sesi
- Tulis keputusan penting dan status terakhir di README atau docs supaya sesi berikutnya bisa lanjut tanpa mengulang.
- Produk harus matang, bukan simple dan jelek. Kritik hasil sendiri sebelum bilang selesai: tampilan, alur demo 2 menit, keadaan kosong, responsif HP.

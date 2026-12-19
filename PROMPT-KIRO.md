# Prompt buat Kiro CLI

Jalankan dari folder ini setelah login Kiro.

Baca docs/rancangan.md dan .kiro/steering/product.md dulu.
Pakai skill yang ada di .agents/skills, terutama grill-with-docs buat memastikan rancangan, better-interface buat mutu tampilan, dan transitions-dev buat gerak transisinya.
Pakai MCP yang terdaftar di .kiro/settings/mcp.json kalau relevan: context7 buat dokumentasi library terbaru, mobbin dan affectui buat referensi tampilan, github dan cloudflare kalau memang dibutuhkan. Kalau ada MCP yang minta login, berhenti dan laporkan, jangan minta token ditulis di chat atau file.

Bangun Papan Pengumuman Asrama sampai bisa didemo:
1. Papan dengan kategori pengumuman, jadwal piket, kegiatan, barang hilang, plus pencarian.
2. Pengumuman penting disematkan di atas.
3. Jadwal piket per minggu, giliran hari ini kelihatan jelas.
4. Posting barang hilang, lalu bisa ditandai sudah ketemu dan statusnya berubah.
5. Data contoh yang terasa nyata, bukan data asli penghuni.

Selesai itu, jalankan build dan perbaiki sampai lolos. Tulis README berisi cara install, cara jalan, dan alur demo buat juri. Jangan push ke mana pun dan jangan deploy tanpa izin Ranupane.

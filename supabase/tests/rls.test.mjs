// Uji skema dan row level security memakai Postgres bawaan (PGlite), tanpa Supabase sungguhan.
// Jalankan: npm run test:db
// auth.users, auth.uid(), dan peran anon/authenticated ditiruan seperlunya di sini.
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PGlite } from '@electric-sql/pglite'
import { btree_gist } from '@electric-sql/pglite/contrib/btree_gist'

const db = new PGlite({ extensions: { btree_gist } })
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth;
  create table auth.users (id uuid primary key default gen_random_uuid(), email text);
  create function auth.uid() returns uuid language sql stable as $$
    select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create publication supabase_realtime;
  grant usage on schema auth, public to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`)
// Tiruan skema storage Supabase secukupnya untuk menguji kebijakan foto.
await db.exec(`
  create schema storage;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text references storage.buckets (id), name text, owner_id text);
  alter table storage.objects enable row level security;
  create function storage.foldername(n text) returns text[] language sql immutable as $$ select (string_to_array(n, '/'))[1:array_length(string_to_array(n, '/'), 1) - 1] $$;
  grant usage on schema storage to authenticated, anon;
  grant select, insert, delete on storage.objects to authenticated;
  grant execute on function storage.foldername(text) to authenticated, anon;
`)
for (const f of ['20260101000000_skema.sql', '20260102000000_tahap2.sql', '20260103000000_tahap3.sql']) {
  await db.exec(readFileSync(new URL(`../migrations/${f}`, import.meta.url), 'utf8'))
}

const U = {}
async function akun(kunci, email) {
  const r = await db.query('insert into auth.users (email) values ($1) returning id', [email])
  U[kunci] = r.rows[0].id
}
for (const [k, e] of [['heru', 'heru@contoh.id'], ['wahyu', 'wahyu@contoh.id'], ['salsa', 'salsa@contoh.id'], ['raka', 'raka@contoh.id'], ['nonaktif', 'x@contoh.id'], ['asing', 'asing@lain.id'], ['baru', 'baru@contoh.id']]) await akun(k, e)

const A1 = (await db.query(`insert into asrama (nama, kode_undangan) values ('Kenanga (contoh)', 'KENANGA1') returning id`)).rows[0].id
const A2 = (await db.query(`insert into asrama (nama, kode_undangan) values ('Asrama Lain', 'LAIN0001') returning id`)).rows[0].id
const prof = (k, asrama, nama, kamar, lantai, peran, aktif = true) =>
  db.query('update profil set asrama_id=$2, nama=$3, kamar=$4, lantai=$5, peran=$6, aktif=$7 where id=$1', [U[k], asrama, nama, kamar, lantai, peran, aktif])
await prof('heru', A1, 'Pak Heru', null, null, 'pengelola')
await prof('wahyu', A1, 'Pak Wahyu', null, null, 'pos')
await prof('salsa', A1, 'Salsa', '308', 3, 'penghuni')
await prof('raka', A1, 'Raka', '108', 1, 'penghuni')
await prof('nonaktif', A1, 'Mantan', '101', 1, 'penghuni', false)
await prof('asing', A2, 'Orang Asing', '1', 1, 'pengelola')

/** Jalankan sebagai pengguna tertentu (atau anon bila kunci null), lalu kembali ke superuser. */
async function sebagai(kunci, fn) {
  await db.exec(kunci ? `set role authenticated; select set_config('request.jwt.claim.sub', '${U[kunci]}', false);` : `set role anon; select set_config('request.jwt.claim.sub', '', false);`)
  try {
    return await fn((sql, p) => db.query(sql, p))
  } finally {
    await db.exec(`reset role; select set_config('request.jwt.claim.sub', '', false);`)
  }
}
const ditolak = (kunci, sql, p) => sebagai(kunci, (q) => assert.rejects(() => q(sql, p)))
const hitung = (kunci, sql, p) => sebagai(kunci, async (q) => (await q(sql, p)).rows.length)

test('profil dibuat otomatis dan belum aktif', async () => {
  const r = await db.query('select aktif, peran, asrama_id from profil where id = $1', [U.baru])
  assert.deepEqual(r.rows[0], { aktif: false, peran: 'penghuni', asrama_id: null })
})

test('pengguna tidak bisa menaikkan peran atau pindah asrama sendiri', async () => {
  await ditolak('salsa', `update profil set peran = 'pengelola' where id = '${U.salsa}'`)
  await ditolak('salsa', `update profil set asrama_id = '${A2}' where id = '${U.salsa}'`)
  await ditolak('baru', `update profil set aktif = true where id = '${U.baru}'`)
  await sebagai('salsa', (q) => q(`update profil set kamar = '309' where id = '${U.salsa}'`))
  assert.equal((await db.query('select kamar from profil where id=$1', [U.salsa])).rows[0].kamar, '309')
  await db.query(`update profil set kamar='308' where id=$1`, [U.salsa])
})

test('anon tidak bisa membaca apa pun', async () => {
  await ditolak(null, 'select * from pengumuman')
  await ditolak(null, 'select * from profil')
})

test('pengumuman: hanya pengelola yang menulis, penghuni membaca, notifikasi menghormati lantai', async () => {
  await ditolak('salsa', `insert into pengumuman (judul) values ('Palsu')`)
  await sebagai('heru', (q) => q(`insert into pengumuman (judul, kategori, lantai, penulis) values ('Listrik padam', 'penting', '{1}', 'Pak Heru')`))
  assert.equal(await hitung('salsa', 'select 1 from pengumuman'), 1)
  assert.equal(await hitung('asing', 'select 1 from pengumuman'), 0, 'asrama lain tidak melihat')
  assert.equal(await hitung('nonaktif', 'select 1 from pengumuman'), 0, 'penghuni nonaktif tidak melihat')
  assert.equal(await hitung('raka', 'select 1 from notifikasi'), 1, 'lantai 1 diberi tahu')
  assert.equal(await hitung('salsa', 'select 1 from notifikasi'), 0, 'lantai 3 tidak diberi tahu')
  const id = (await db.query('select id from pengumuman')).rows[0].id
  await ditolak('salsa', `delete from pengumuman where id = '${id}'`).catch(() => {})
  assert.equal((await db.query('select count(*)::int n from pengumuman')).rows[0].n, 1)
})

test('sudah dibaca: penghuni mencatat dirinya, hitungan terlihat, daftar nama hanya pengelola', async () => {
  const id = (await db.query('select id from pengumuman')).rows[0].id
  await sebagai('salsa', (q) => q('insert into sudah_dibaca (pengumuman_id) values ($1)', [id]))
  await sebagai('raka', (q) => q('insert into sudah_dibaca (pengumuman_id) values ($1)', [id]))
  await ditolak('salsa', 'insert into sudah_dibaca (pengumuman_id, profil_id) values ($1, $2)', [id, U.raka])
  assert.equal(Number((await sebagai('salsa', (q) => q('select * from jumlah_baca()'))).rows[0].jumlah), 2)
  assert.equal(await hitung('salsa', 'select 1 from sudah_dibaca'), 1, 'penghuni hanya melihat catatannya')
  assert.equal(await hitung('heru', 'select 1 from sudah_dibaca'), 2, 'pengelola melihat semua')
})

test('paket: penghuni hanya melihat miliknya, hanya pos yang mencatat', async () => {
  await ditolak('heru', `insert into paket (penerima_id, penerima, kurir, rak, kode, batas) values ('${U.salsa}', 'Salsa', 'JNE', 'B3', 'B3-1', now())`)
  await ditolak('salsa', `insert into paket (penerima_id, penerima, kurir, rak, kode, batas) values ('${U.salsa}', 'Salsa', 'JNE', 'B3', 'B3-1', now())`)
  await sebagai('wahyu', async (q) => {
    await q(`insert into paket (penerima_id, penerima, kamar, kurir, rak, kode, batas) values ($1, 'Salsa', '308', 'Shopee Express', 'B3', 'B3-4821', now() + interval '7 days')`, [U.salsa])
    await q(`insert into paket (penerima_id, penerima, kamar, kurir, rak, kode, batas) values ($1, 'Raka', '108', 'JNE', 'A1', 'A1-1111', now() + interval '7 days')`, [U.raka])
  })
  assert.equal(await hitung('salsa', 'select 1 from paket'), 1)
  assert.equal(await hitung('raka', 'select 1 from paket'), 1)
  assert.equal(await hitung('wahyu', 'select 1 from paket'), 2)
  assert.equal(await hitung('heru', 'select 1 from paket'), 2)
  const n = await sebagai('salsa', (q) => q(`select judul from notifikasi where jenis = 'paket'`))
  assert.equal(n.rows.length, 1, 'hanya penerima yang diberi tahu')
  await ditolak('salsa', `update paket set status = 'diambil' where penerima_id = '${U.salsa}'`).catch(() => {})
  assert.equal((await db.query(`select count(*)::int n from paket where status = 'diambil'`)).rows[0].n, 0)
})

test('ciri pembeda temuan hanya terbaca petugas pos, klaim diperiksa di server', async () => {
  const t = await sebagai('wahyu', async (q) => {
    const r = await q(`insert into temuan (nama, jenis, ciri, lokasi_temu, lokasi_simpan, penemu) values ('Payung lipat hitam', 'Perlengkapan', 'Payung hitam', 'Selasar lantai 3', 'Pos satpam', 'Pak Wahyu') returning id`)
    await q('insert into temuan_rahasia (temuan_id, ciri_rahasia) values ($1, $2)', [r.rows[0].id, 'tali merah di gagang, inisial S'])
    return r.rows[0].id
  })
  assert.equal(await hitung('wahyu', 'select 1 from temuan_rahasia'), 1)
  assert.equal(await hitung('salsa', 'select 1 from temuan_rahasia'), 0)
  assert.equal(await hitung('heru', 'select 1 from temuan_rahasia'), 0, 'pengelola juga tidak melihat')
  assert.equal(await hitung('salsa', 'select 1 from temuan'), 1, 'ciri umum terlihat')
  await ditolak('salsa', `insert into temuan_rahasia (temuan_id, ciri_rahasia) values ('${t}', 'x')`)

  const barang = (await sebagai('salsa', (q) => q(`insert into barang (nama, jenis, pelapor) values ('Payung', 'Perlengkapan', 'Salsa') returning id`))).rows[0].id

  const salah = await sebagai('salsa', (q) => q('select klaim_temuan($1, $2, $3) h', [t, barang, 'warnanya biru']))
  assert.deepEqual(salah.rows[0].h, { lolos: false, sisa: 2 })
  const benar = await sebagai('salsa', (q) => q('select klaim_temuan($1, $2, $3) h', [t, barang, 'Ada tali merah di gagangnya dan inisial S']))
  assert.equal(benar.rows[0].h.lolos, true)
  assert.match(benar.rows[0].h.kode, /^[A-Z]{2}-\d{4}$/)
  assert.equal(await hitung('wahyu', `select 1 from notifikasi where jenis = 'temuan' and judul like 'Klaim%'`), 1)

  await ditolak('salsa', 'select serahkan_temuan($1)', [t])
  await sebagai('wahyu', (q) => q('select serahkan_temuan($1)', [t]))
  assert.equal((await db.query('select status from barang where id = $1', [barang])).rows[0].status, 'ketemu')
})

test('klaim terkunci setelah tiga kali salah', async () => {
  const t = (await sebagai('wahyu', async (q) => {
    const r = await q(`insert into temuan (nama, lokasi_simpan) values ('Dompet cokelat', 'Pos satpam') returning id`)
    await q('insert into temuan_rahasia values ($1, $2)', [r.rows[0].id, 'stiker kucing'])
    return r
  })).rows[0].id
  for (let i = 0; i < 3; i++) await sebagai('raka', (q) => q('select klaim_temuan($1, null, $2)', [t, 'tidak tahu']))
  const r = await sebagai('raka', (q) => q('select klaim_temuan($1, null, $2) h', [t, 'stiker kucing']))
  assert.deepEqual(r.rows[0].h, { lolos: false, sisa: 0 })
})

test('booking: tumpang tindih ditolak database, batal hanya milik sendiri atau pengelola', async () => {
  const b = await sebagai('salsa', (q) => q(`insert into booking (ruang, mulai, selesai, nama) values ('belajar', '2030-01-01 19:00+00', '2030-01-01 21:00+00', 'Salsa') returning id`))
  await assert.rejects(() => sebagai('raka', (q) => q(`insert into booking (ruang, mulai, selesai, nama) values ('belajar', '2030-01-01 20:00+00', '2030-01-01 22:00+00', 'Raka')`)), /exclusion|conflicting/i)
  await sebagai('raka', (q) => q(`insert into booking (ruang, mulai, selesai, nama) values ('belajar', '2030-01-01 21:00+00', '2030-01-01 22:00+00', 'Raka')`))
  await sebagai('raka', (q) => q('delete from booking where id = $1', [b.rows[0].id]))
  assert.equal((await db.query('select count(*)::int n from booking where id = $1', [b.rows[0].id])).rows[0].n, 1, 'bukan milik Raka')
  await sebagai('heru', (q) => q('delete from booking where id = $1', [b.rows[0].id]))
  assert.equal((await db.query('select count(*)::int n from booking where id = $1', [b.rows[0].id])).rows[0].n, 0)
})

test('laporan: riwayat otomatis, saya juga mengalami, status hanya pengelola, notifikasi ke terdampak', async () => {
  const l = (await sebagai('salsa', (q) => q(`insert into laporan (judul, lokasi, lantai, kategori, urgensi) values ('Air mati', 'Kamar mandi lt 3', 3, 'air', 'tinggi') returning id`))).rows[0].id
  assert.equal(await hitung('heru', `select 1 from notifikasi where jenis = 'laporan'`), 1)
  await sebagai('raka', (q) => q('insert into laporan_terdampak (laporan_id) values ($1)', [l]))
  assert.equal(Number((await sebagai('salsa', (q) => q('select * from jumlah_terdampak()'))).rows[0].jumlah), 2)
  await ditolak('salsa', 'select ubah_status_laporan($1, $2)', [l, 'selesai'])
  await ditolak('salsa', `update laporan set status = 'selesai' where id = '${l}'`).catch(() => {})
  assert.equal((await db.query('select status from laporan where id=$1', [l])).rows[0].status, 'baru')
  await sebagai('heru', (q) => q(`select ubah_status_laporan($1, 'ditangani', 'Teknisi datang sore')`, [l]))
  assert.equal(await hitung('salsa', `select 1 from notifikasi where judul like 'Status laporan berubah%'`), 1)
  assert.equal(await hitung('raka', `select 1 from notifikasi where judul like 'Status laporan berubah%'`), 1)
  assert.equal(await hitung('salsa', 'select 1 from laporan_riwayat'), 2)
})

test('piket: tukar hanya giliran sendiri kecuali pengelola', async () => {
  await db.query(`insert into piket (asrama_id, hari, tugas, nama) values ($1, 0, 'Dapur', '{Salsa,Dika}'), ($1, 2, 'Sampah', '{Raka,Gilang}')`, [A1])
  await ditolak('raka', `select tukar_piket(0, 'Dika', 2, 'Gilang')`)
  await sebagai('salsa', (q) => q(`select tukar_piket(0, 'Salsa', 2, 'Raka')`))
  const r = await db.query('select hari, nama from piket order by hari')
  assert.deepEqual(r.rows.map((x) => x.nama), [['Raka', 'Dika'], ['Salsa', 'Gilang']])
  await sebagai('salsa', (q) => q(`insert into piket_selesai (kunci) values ('2030-01-01|2|Salsa')`))
  await ditolak('salsa', `insert into piket_selesai (kunci) values ('2030-01-01|2|Gilang')`)
})

test('polling: satu suara per orang, opsi harus milik polling, polling berakhir menolak suara', async () => {
  const p = (await sebagai('heru', (q) => q(`insert into polling (pertanyaan, berakhir) values ('Kerja bakti?', now() + interval '1 day') returning id`))).rows[0].id
  const o = (await sebagai('heru', (q) => q(`insert into polling_opsi (polling_id, teks) values ($1, 'Sabtu'), ($1, 'Minggu') returning id`, [p]))).rows
  await ditolak('salsa', `insert into polling (pertanyaan, berakhir) values ('x', now())`)
  await sebagai('salsa', (q) => q('insert into suara (polling_id, opsi_id) values ($1, $2)', [p, o[0].id]))
  await ditolak('salsa', 'insert into suara (polling_id, opsi_id) values ($1, $2)', [p, o[1].id])
  await sebagai('raka', (q) => q('insert into suara (polling_id, opsi_id) values ($1, $2)', [p, o[0].id]))
  const h = await sebagai('raka', (q) => q('select * from hasil_suara()'))
  assert.equal(Number(h.rows.find((x) => x.opsi_id === o[0].id).jumlah), 2)
  const lama = (await db.query(`insert into polling (asrama_id, pertanyaan, berakhir) values ($1, 'Lama', now() - interval '1 day') returning id`, [A1])).rows[0].id
  const ol = (await db.query(`insert into polling_opsi (polling_id, teks) values ($1, 'a') returning id`, [lama])).rows[0].id
  await ditolak('salsa', 'insert into suara (polling_id, opsi_id) values ($1, $2)', [lama, ol])
})

test('kegiatan: kuota dijaga database', async () => {
  const k = (await sebagai('heru', (q) => q(`insert into kegiatan (judul, mulai, kuota) values ('Nonton bareng', now() + interval '2 days', 1) returning id`))).rows[0].id
  await sebagai('salsa', (q) => q('insert into kegiatan_peserta (kegiatan_id) values ($1)', [k]))
  await assert.rejects(() => sebagai('raka', (q) => q('insert into kegiatan_peserta (kegiatan_id) values ($1)', [k])), /Kuota/)
  await ditolak('salsa', `insert into kegiatan (judul, mulai) values ('x', now())`)
})

test('gabung asrama: kode benar mengaktifkan, kode salah ditolak, tidak bisa dua kali', async () => {
  const salah = await sebagai('baru', (q) => q(`select gabung_asrama('SALAH', 'Baru', '1', 1) h`))
  assert.equal(salah.rows[0].h, 'Kode undangan tidak dikenal')
  assert.equal(await hitung('baru', 'select 1 from pengumuman'), 0)
  await sebagai('baru', (q) => q(`select gabung_asrama('kenanga1', 'Bima', '315', 3)`))
  const r = await db.query('select aktif, peran, asrama_id, lantai from profil where id = $1', [U.baru])
  assert.deepEqual(r.rows[0], { aktif: true, peran: 'penghuni', asrama_id: A1, lantai: 3 })
  assert.equal(await hitung('baru', 'select 1 from pengumuman'), 1)
  await assert.rejects(() => sebagai('baru', (q) => q(`select gabung_asrama('LAIN0001', 'Bima', '315', 3)`)), /sudah tergabung/)
  assert.equal(await hitung('baru', 'select 1 from asrama'), 1)
  await ditolak('baru', 'select kode_undangan from asrama')
})

test('penghuni tidak melihat profil orang lain, pengelola dan pos melihat', async () => {
  assert.equal(await hitung('salsa', 'select 1 from profil'), 1)
  assert.ok((await hitung('heru', 'select 1 from profil')) >= 5)
  assert.equal((await sebagai('salsa', (q) => q('select * from jumlah_per_lantai()'))).rows.length > 0, true)
})

test('realtime: tabel utama terdaftar di publikasi', async () => {
  const r = await db.query(`select tablename from pg_publication_tables where pubname = 'supabase_realtime'`)
  const nama = r.rows.map((x) => x.tablename)
  for (const t of ['pengumuman', 'paket', 'laporan', 'notifikasi', 'booking']) assert.ok(nama.includes(t), t)
  assert.ok(!nama.includes('temuan_rahasia'), 'ciri rahasia tidak boleh disiarkan')
})

test('seed data contoh jalan dan terpisah dari asrama asli', async () => {
  await db.query(`insert into auth.users (email) values ('seed@contoh.id')`)
  const sql = readFileSync(new URL('../seed/data_contoh.sql', import.meta.url), 'utf8').replace("v_email text := '';", "v_email text := 'seed@contoh.id';")
  await db.exec(sql)
  const r = await db.query(`select count(*)::int n from pengumuman p join asrama a on a.id = p.asrama_id where a.nama = 'Asrama Kenanga (contoh)'`)
  assert.equal(r.rows[0].n, 3)
  assert.equal((await db.query('select count(*)::int n from pengumuman where asrama_id = $1', [A1])).rows[0].n, 1, 'asrama lain tidak tersentuh')
  assert.equal((await db.query(`select count(*)::int n from paket p join profil f on f.id = p.penerima_id where f.nama = 'Salsa' and p.asrama_id <> '${A1}' and p.kode = 'B3-4821'`)).rows[0].n, 1)
})

test('pengingat: paket 3 hari, pengumuman belum dibaca, piket besok, tanpa duplikat', async () => {
  const A = (await db.query(`insert into asrama (nama) values ('Uji Pengingat') returning id`)).rows[0].id
  await db.query(`insert into auth.users (email) values ('p1@x.id'), ('p2@x.id')`)
  const [p1, p2] = (await db.query(`select id from auth.users where email in ('p1@x.id','p2@x.id') order by email`)).rows.map((r) => r.id)
  await db.query(`update profil set asrama_id=$1, nama='Dewi', lantai=2, aktif=true where id=$2`, [A, p1])
  await db.query(`update profil set asrama_id=$1, nama='Eko', lantai=3, aktif=true where id=$2`, [A, p2])
  // Selasa 7 Jan 2031 17.00 WIB = 10.00 UTC. Besok Rabu = hari indeks 2.
  const sekarang = '2031-01-07T10:00:00Z'
  await db.query(`insert into piket (asrama_id, hari, tugas, area, nama) values ($1, 2, 'Dapur', 'Lantai 1', '{Dewi,Orang Lain}')`, [A])
  await db.query(`insert into paket (asrama_id, penerima_id, penerima, kurir, rak, kode, tiba, batas) values ($1, $2, 'Dewi', 'JNE', 'A1', 'A1-1', '2031-01-03T00:00:00Z', '2031-01-10T00:00:00Z'), ($1, $2, 'Dewi', 'J&T', 'A2', 'A2-2', '2031-01-06T00:00:00Z', '2031-01-13T00:00:00Z')`, [A, p1])
  const pg = (await db.query(`insert into pengumuman (asrama_id, judul, lantai, waktu) values ($1, 'Lama belum dibaca', '{2}', '2031-01-05T00:00:00Z'), ($1, 'Untuk lantai 3', '{3}', '2031-01-05T00:00:00Z'), ($1, 'Baru saja', '{}', '2031-01-07T05:00:00Z') returning id, judul`, [A])).rows
  await db.query(`insert into sudah_dibaca (pengumuman_id, profil_id) values ($1, $2)`, [pg.find((x) => x.judul === 'Untuk lantai 3').id, p2])

  await db.query(`select buat_pengingat($1) n`, [sekarang])
  const notif = (await db.query(`select judul, untuk_profil from notifikasi where asrama_id = $1 and judul in ('Paketmu belum diambil', 'Pengumuman belum kamu baca', 'Besok giliran piketmu')`, [A])).rows
  assert.equal(notif.length, 3)
  assert.ok(notif.every((x) => x.untuk_profil === p1), 'hanya Dewi yang diingatkan')
  const n2 = Number((await db.query(`select buat_pengingat($1) n`, [sekarang])).rows[0].n)
  assert.equal(n2, 0, 'tidak diulang')
  // Sebelum pukul 16.00 WIB piket belum diingatkan.
  await db.query(`delete from pengingat_terkirim where jenis = 'piket'`)
  assert.equal(Number((await db.query(`select buat_pengingat('2031-01-07T05:00:00Z') n`)).rows[0].n), 0)
  await ditolak('salsa', 'select buat_pengingat()')
  await ditolak('salsa', 'select * from pengingat_terkirim')
})

test('foto: bucket privat dengan batas ukuran, jalur per asrama', async () => {
  const b = (await db.query(`select public, file_size_limit, allowed_mime_types from storage.buckets where id = 'foto-barang'`)).rows[0]
  assert.equal(b.public, false)
  assert.equal(Number(b.file_size_limit), 1572864)
  assert.ok(!b.allowed_mime_types.includes('image/svg+xml'))
  await sebagai('salsa', (q) => q(`insert into storage.objects (bucket_id, name, owner_id) values ('foto-barang', $1, $2)`, [`${A1}/a.jpg`, U.salsa]))
  await ditolak('salsa', `insert into storage.objects (bucket_id, name, owner_id) values ('foto-barang', '${A2}/b.jpg', '${U.salsa}')`)
  assert.equal(await hitung('raka', `select 1 from storage.objects where name like '%a.jpg'`), 1, 'se-asrama boleh melihat')
  assert.equal(await hitung('asing', `select 1 from storage.objects where name like '%a.jpg'`), 0, 'asrama lain tidak')
  await sebagai('raka', (q) => q(`delete from storage.objects where name = '${A1}/a.jpg'`))
  assert.equal((await db.query(`select count(*)::int n from storage.objects`)).rows[0].n, 1, 'bukan pemilik tidak bisa menghapus')
  await sebagai('heru', (q) => q(`delete from storage.objects where name = '${A1}/a.jpg'`))
  assert.equal((await db.query(`select count(*)::int n from storage.objects`)).rows[0].n, 0)
})

test('langganan push: milik sendiri, endpoint berpindah ke pengguna yang masuk', async () => {
  await sebagai('salsa', (q) => q(`select simpan_langganan('https://push.example/abc', 'k', 'a')`))
  await sebagai('raka', (q) => q(`select simpan_langganan('https://push.example/abc', 'k2', 'a2')`))
  assert.equal(await hitung('salsa', 'select 1 from langganan_push'), 0)
  assert.equal(await hitung('raka', 'select 1 from langganan_push'), 1)
  await ditolak('nonaktif', `select simpan_langganan('https://push.example/zzz', 'k', 'a')`)
  await ditolak('salsa', `insert into langganan_push (profil_id, endpoint, p256dh, auth) values ('${U.salsa}', 'x', 'k', 'a')`)
})

test('gabung: tebak kode dibatasi 8 kali per jam', async () => {
  await db.query(`insert into auth.users (email) values ('penebak@x.id')`)
  U.penebak = (await db.query(`select id from auth.users where email = 'penebak@x.id'`)).rows[0].id
  for (let i = 0; i < 8; i++) {
    const r = await sebagai('penebak', (q) => q(`select gabung_asrama('TEBAK${i}', 'Budi', '1', 1) h`))
    assert.equal(r.rows[0].h, 'Kode undangan tidak dikenal')
  }
  await assert.rejects(() => sebagai('penebak', (q) => q(`select gabung_asrama('kenanga1', 'Budi', '1', 1)`)), /Terlalu banyak/)
  assert.equal((await db.query('select asrama_id from profil where id = $1', [U.penebak])).rows[0].asrama_id, null)
})

test('kelola penghuni: kode, nonaktifkan, ubah peran, batasan', async () => {
  await ditolak('salsa', 'select kode_undangan_saya()')
  await ditolak('wahyu', 'select putar_kode_undangan()')
  const kode = (await sebagai('heru', (q) => q('select kode_undangan_saya() k'))).rows[0].k
  assert.equal(kode, 'KENANGA1')
  const baru = (await sebagai('heru', (q) => q('select putar_kode_undangan() k'))).rows[0].k
  assert.match(baru, /^[0-9A-F]{8}$/)
  // Kode lama tidak berlaku lagi.
  await db.query(`insert into auth.users (email) values ('lama@x.id')`)
  U.lama = (await db.query(`select id from auth.users where email = 'lama@x.id'`)).rows[0].id
  const lama = await sebagai('lama', (q) => q(`select gabung_asrama('KENANGA1', 'Lama', '1', 1) h`))
  assert.equal(lama.rows[0].h, 'Kode undangan tidak dikenal')
  await db.query(`update asrama set kode_undangan = 'KENANGA1' where id = $1`, [A1])

  await ditolak('salsa', 'select ubah_penghuni($1, false, $2, $3, 3)', [U.raka, 'penghuni', '108'])
  await assert.rejects(() => sebagai('heru', (q) => q('select ubah_penghuni($1, true, $2, $3, 1)', [U.heru, 'penghuni', null])), /sendiri|pengelola/i)
  await assert.rejects(() => sebagai('heru', (q) => q('select ubah_penghuni($1, true, $2, $3, 1)', [U.asing, 'penghuni', null])), /tidak ditemukan/)
  await assert.rejects(() => sebagai('heru', (q) => q('select ubah_penghuni($1, true, $2, $3, 1)', [U.raka, 'pengelola', '108'])), /Peran tidak valid/)

  await sebagai('salsa', (q) => q(`select simpan_langganan('https://push.example/salsa', 'k', 'a')`))
  await sebagai('heru', (q) => q('select ubah_penghuni($1, false, $2, $3, 3)', [U.salsa, 'penghuni', '308']))
  assert.equal(await hitung('salsa', 'select 1 from pengumuman'), 0, 'nonaktif tidak melihat apa pun')
  assert.equal((await db.query('select count(*)::int n from langganan_push where profil_id = $1', [U.salsa])).rows[0].n, 0, 'push dicabut')
  await sebagai('heru', (q) => q('select ubah_penghuni($1, true, $2, $3, 3)', [U.salsa, 'pos', '308']))
  assert.equal((await db.query('select peran, aktif from profil where id = $1', [U.salsa])).rows[0].peran, 'pos')
  await db.query(`update profil set peran = 'penghuni' where id = $1`, [U.salsa])
})

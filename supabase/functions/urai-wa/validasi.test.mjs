import assert from 'node:assert/strict'
import { test } from 'node:test'
import { saring, sensorKontak } from './validasi.ts'

const NOW = Date.parse('2031-01-07T03:00:00Z')

test('sensorKontak menghapus nomor dan email', () => {
  const t = sensorKontak('Hubungi 0812-3456-7890 atau +62 812 3456 7890, email heru@kampus.ac.id, rek 1234567890')
  assert.ok(!/\d{6}/.test(t), t)
  assert.ok(!t.includes('@'))
})

test('saring menerima hasil wajar dan merapikannya', () => {
  const h = saring({ judul: ' Air  mati hari Sabtu ', isi: 'Air dimatikan 08.00 sampai 12.00.', kategori: 'penting', lantai: [3, 2, 2, 99, 'x'], tenggat: '2031-01-11T08:00:00+07:00', kedaluwarsa: '2031-01-11T12:00:00+07:00', sematkan: true, penulis: 'Pak Heru' }, NOW)
  assert.equal(h.judul, 'Air mati hari Sabtu')
  assert.deepEqual(h.lantai, [2, 3])
  assert.equal(h.tenggat, '2031-01-11T01:00:00.000Z')
  assert.equal(h.sematkan, true)
})

test('saring membuang data tidak masuk akal', () => {
  assert.equal(saring(null), null)
  assert.equal(saring({ judul: 'x', isi: 'y' }), null)
  const h = saring({ judul: 'Judul cukup', isi: 'Isi cukup panjang', kategori: 'aneh', tenggat: '1999-01-01', sematkan: true, lantai: 'semua' }, NOW)
  assert.equal(h.kategori, 'umum')
  assert.equal(h.tenggat, null)
  assert.equal(h.sematkan, false)
  assert.deepEqual(h.lantai, [])
  assert.equal(h.penulis, 'Pengurus asrama')
})

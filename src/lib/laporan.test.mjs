import assert from 'node:assert/strict'
import { test } from 'node:test'
import { barisLaporan, laporanBulanan } from './laporan.ts'
import { keCsv, sel } from './csv.ts'

const t = (s) => new Date(s).getTime()
const kosong = { pengumuman: [], piket: [], piketSelesai: [], kegiatan: [], barang: [], dibaca: [], paket: [], laporan: [], booking: [], polling: [], temuan: [], notif: [] }

test('laporan bulanan menghitung hanya yang jatuh di bulan itu', () => {
  const s = {
    ...kosong,
    pengumuman: [
      { waktu: t('2031-03-05T10:00:00'), kategori: 'penting', dariWA: true },
      { waktu: t('2031-03-20T10:00:00'), kategori: 'umum' },
      { waktu: t('2031-04-01T00:00:00'), kategori: 'penting' },
    ],
    laporan: [
      { waktu: t('2031-03-02T08:00:00'), kategori: 'air', terdampak: 12, riwayat: [{ status: 'baru', waktu: t('2031-03-02T08:00:00') }, { status: 'selesai', waktu: t('2031-03-02T20:00:00') }] },
      { waktu: t('2031-02-27T08:00:00'), kategori: 'listrik', terdampak: 3, riwayat: [{ status: 'selesai', waktu: t('2031-03-03T08:00:00') }] },
    ],
    paket: [
      { tiba: t('2031-03-10T08:00:00'), batas: t('2031-03-17T17:00:00'), diambilPada: t('2031-03-12T08:00:00') },
      { tiba: t('2031-03-11T08:00:00'), batas: t('2031-03-18T17:00:00'), diambilPada: t('2031-03-25T08:00:00') },
    ],
    barang: [{ dilaporkan: t('2031-03-09T08:00:00'), ketemuPada: t('2031-03-10T08:00:00') }],
    kegiatan: [{ mulai: t('2031-03-15T08:00:00'), terdaftar: 7 }],
  }
  const l = laporanBulanan(s, 2031, 2, t('2031-05-01T00:00:00'))
  assert.deepEqual(l.pengumuman, { total: 2, penting: 1, dariWA: 1 })
  assert.equal(l.laporan.masuk, 1)
  assert.equal(l.laporan.ditutup, 2)
  assert.equal(l.laporan.rataJamSelesai, (12 + 24 * 4) / 2)
  assert.equal(l.laporan.perKategori.air, 1)
  assert.equal(l.paket.masuk, 2)
  assert.equal(l.paket.lewatBatas, 1)
  assert.equal(l.barang.hilang, 1)
  assert.equal(l.kegiatan.peserta, 7)
  assert.equal(barisLaporan(l).length, 20)
})

test('bulan tanpa data tidak menghasilkan NaN', () => {
  const l = laporanBulanan(kosong, 2031, 0)
  assert.equal(l.laporan.rataJamSelesai, null)
  assert.ok(barisLaporan(l).every((b) => !String(b[2]).includes('NaN')))
})

test('csv: kutip, rumus, dan BOM', () => {
  assert.equal(sel('a,b'), '"a,b"')
  assert.equal(sel('Kata "x"'), '"Kata ""x"""')
  assert.equal(sel('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"')
  assert.equal(sel(-5), '-5')
  assert.equal(sel('-5 hari'), "'-5 hari")
  assert.ok(keCsv([['a']]).startsWith('\ufeff'))
})

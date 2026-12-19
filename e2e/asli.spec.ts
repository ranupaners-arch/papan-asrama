import { expect, test, type Page } from '@playwright/test'
import { pasangFake } from './fakeSupabase'
import { bukaTab } from './util'

// Alur "asli": login sudah ada (sesi disuntikkan), data dari Supabase palsu.
// Menguji pemetaan data, gerbang sesi, peran dari profil, dan aksi tulis. RLS diuji di rls.test.mjs.
test.use({ baseURL: 'http://127.0.0.1:5175' })

const UKURAN = { desktop: { width: 1280, height: 800 }, hp: { width: 390, height: 844 } }

const buka = bukaTab

for (const [nama, viewport] of Object.entries(UKURAN)) {
  test.describe(`alur asli, ${nama}`, () => {
    test.use({ viewport })

    test('penghuni: papan terisi, tanpa pengalih peran dan tanpa Kelola, tandai sudah baca', async ({ page }) => {
      const fake = await pasangFake(page, { peran: 'penghuni' })
      await page.goto('/')
      await expect(page.locator('main').getByText('Listrik lantai 1 padam besok').first()).toBeVisible()
      await expect(page.getByText('Memuat data asrama')).toHaveCount(0)
      await expect(page.getByRole('radiogroup', { name: 'Lihat papan sebagai' })).toHaveCount(0)
      await expect(page.getByText('Kembalikan data contoh')).toHaveCount(0)
      await expect(page.getByRole('button', { name: /^Kelola/ })).toHaveCount(0)
      await page.screenshot({ path: `docs/e2e-asli-penghuni-hari-${nama}.png`, fullPage: true })

      await buka(page, /Pengumuman/)
      await page.getByRole('button', { name: /Sudah saya baca/ }).first().click()
      await expect.poll(() => fake.dipanggil('POST', 'sudah_dibaca').length).toBeGreaterThan(0)
      await page.screenshot({ path: `docs/e2e-asli-penghuni-pengumuman-${nama}.png`, fullPage: true })

      await buka(page, /Paket/)
      await expect(page.getByText('B3-4821').first()).toBeVisible()
      await expect(page.getByText('A1-1111')).toHaveCount(0)

      await buka(page, /Barang/)
      await page.getByRole('button', { name: 'Lapor barang hilang' }).first().click()
      await expect(page.getByText('Pilih atau ambil foto')).toBeVisible()
      await page.screenshot({ path: `docs/e2e-asli-penghuni-lapor-${nama}.png` })
    })

    test('pengelola: tab Kelola, kode undangan, nonaktifkan penghuni, laporan bulanan dan unduhan', async ({ page }) => {
      const fake = await pasangFake(page, { peran: 'pengelola' })
      await page.goto('/')
      await expect(page.locator('main').getByText('Listrik lantai 1 padam besok').first()).toBeVisible()
      await buka(page, /Kelola/)

      await expect(page.getByRole('heading', { name: 'Laporan bulanan' })).toBeVisible()
      await expect(page.getByLabel('Kode undangan saat ini')).toHaveText('KENANGA1')
      await expect(page.getByText('Peran pengelola diberikan pemilik lewat SQL')).toBeVisible()

      // Laporan bulan ini memuat laporan kerusakan fixture (1 masuk).
      const baris = page.getByRole('row', { name: /Masuk/ }).first()
      await expect(baris).toContainText('1')
      const unduhan = page.waitForEvent('download')
      await page.getByRole('button', { name: 'Unduh CSV' }).click()
      const berkas = await unduhan
      expect(berkas.suggestedFilename()).toMatch(/^laporan-asrama-\d{4}-\d{2}\.csv$/)
      const isi = (await (await import('node:fs/promises')).readFile((await berkas.path())!, 'utf8'))
      expect(isi.startsWith('\ufeff')).toBe(true)
      expect(isi).toContain('Laporan kerusakan,Masuk,1')
      await page.screenshot({ path: `docs/e2e-asli-kelola-${nama}.png`, fullPage: true })

      // Nonaktifkan Raka.
      await page.getByRole('listitem').filter({ hasText: 'Raka' }).getByRole('button', { name: 'Nonaktifkan' }).click()
      await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Nonaktifkan' }).click()
      await expect.poll(() => fake.dipanggil('RPC', 'ubah_penghuni').length).toBe(1)
      expect(fake.dipanggil('RPC', 'ubah_penghuni')[0].isi).toMatchObject({ p_aktif: false })
      // Akun pengelola sendiri tidak punya tombol ubah.
      await expect(page.getByRole('listitem').filter({ hasText: '(kamu)' }).getByRole('button')).toHaveCount(0)
    })

    test('pengelola: arsip pengumuman bisa dicari dan diunduh', async ({ page }) => {
      await pasangFake(page, { peran: 'pengelola' })
      await page.goto('/')
      await buka(page, /Pengumuman/)
      await page.getByRole('button', { name: /Arsip/ }).click()
      await expect(page.getByText('Kerja bakti bulan lalu')).toBeVisible()
      await page.getByRole('searchbox', { name: 'Cari di arsip pengumuman' }).fill('tidak ada kata ini')
      await expect(page.getByText('Tidak ada arsip yang cocok')).toBeVisible()
      await page.getByRole('searchbox', { name: 'Cari di arsip pengumuman' }).fill('kerja bakti')
      const unduhan = page.waitForEvent('download')
      await page.getByRole('button', { name: /Unduh hasil/ }).click()
      const isi = (await (await import('node:fs/promises')).readFile((await (await unduhan).path())!, 'utf8'))
      expect(isi).toContain('Kerja bakti bulan lalu')
      expect(isi).not.toContain('Listrik lantai 1')
      await page.screenshot({ path: `docs/e2e-asli-arsip-${nama}.png`, fullPage: true })
    })

    test('petugas pos: melihat semua paket dan temuan, menyerahkan paket dengan kode', async ({ page }) => {
      const fake = await pasangFake(page, { peran: 'pos' })
      await page.goto('/')
      await buka(page, /Paket/)
      const main = page.locator('main')
      // Petugas pos melihat paket semua penghuni, tetapi kode ambil hanya diketahui pemilik.
      await expect(main.getByText('Raka').first()).toBeVisible()
      await expect(main.getByText('Salsa').first()).toBeVisible()
      await page.screenshot({ path: `docs/e2e-asli-pos-paket-${nama}.png`, fullPage: true })
      await main.locator('.kartu, article, li').filter({ hasText: 'Salsa' }).getByRole('button', { name: /Tandai diambil/ }).first().click()
      await page.getByRole('dialog').getByRole('textbox').fill('B3-4821')
      await page.getByRole('dialog').getByRole('button', { name: /Tandai|Serahkan|Konfirmasi/ }).last().click()
      await expect.poll(() => fake.dipanggil('PATCH', 'paket').length).toBeGreaterThan(0)
    })

    test('akun belum bergabung dan akun nonaktif punya layar sendiri', async ({ page, browser }) => {
      await pasangFake(page, { peran: 'penghuni', tanpaAsrama: true })
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Gabung ke asramamu' })).toBeVisible()
      await page.getByLabel(/Kode undangan/).fill('SALAH')
      await page.getByLabel(/Nama panggilan/).fill('Budi')
      await page.getByLabel(/Lantai/).fill('2')
      await page.getByRole('button', { name: 'Gabung' }).click()
      await expect(page.getByRole('alert')).toContainText('Kode undangan tidak dikenal')
      await page.screenshot({ path: `docs/e2e-asli-gabung-${nama}.png`, fullPage: true })

      const ctx = await browser.newContext({ viewport })
      const p2 = await ctx.newPage()
      await pasangFake(p2, { peran: 'penghuni', aktif: false })
      await p2.goto('http://127.0.0.1:5175/')
      await expect(p2.getByRole('heading', { name: 'Akunmu sedang nonaktif' })).toBeVisible()
      await ctx.close()
    })
  })
}

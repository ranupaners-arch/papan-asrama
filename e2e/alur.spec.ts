import { expect, test } from '@playwright/test'

const UKURAN = { desktop: { width: 1280, height: 800 }, hp: { width: 390, height: 844 } }

for (const [nama, viewport] of Object.entries(UKURAN)) {
  test.describe(`mode demo, ${nama}`, () => {
    test.use({ viewport })

    test('alur juri: piket, barang hilang, tandai ketemu', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { level: 1 }).first()).toBeVisible()
      // Pengalih peran tersedia di demo.
      await expect(page.getByRole('radiogroup', { name: 'Lihat papan sebagai' }).first()).toBeVisible()
      await page.screenshot({ path: `docs/e2e-demo-hari-${nama}.png`, fullPage: true })

      const nav = nama === 'hp' ? page.getByRole('navigation').last() : page.getByRole('navigation', { name: 'Bagian papan' })
      await nav.getByRole('button', { name: /Jadwal piket/ }).click()
      await expect(page.getByText('Giliran hari ini')).toBeVisible()
      await page.screenshot({ path: `docs/e2e-demo-piket-${nama}.png`, fullPage: true })

      await nav.getByRole('button', { name: /Barang/ }).first().click()
      await expect(page.getByRole('button', { name: /Barang hilang/ })).toBeVisible()
      await page.screenshot({ path: `docs/e2e-demo-barang-${nama}.png`, fullPage: true })

      // Demo tidak punya storage: kolom foto dan tombol AI tidak boleh muncul.
      await page.getByRole('button', { name: /Lapor barang hilang|Lapor kehilangan|Lapor hilang/ }).first().click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await expect(page.getByText('Pilih atau ambil foto')).toHaveCount(0)
    })
  })

  test.describe(`mode asli tanpa sesi, ${nama}`, () => {
    test.use({ viewport, baseURL: 'http://127.0.0.1:5175' })

    test('menampilkan layar masuk, bukan papan, dan tanpa pengalih peran', async ({ page }) => {
      await page.goto('/')
      await expect(page.getByRole('heading', { name: 'Masuk ke papan' })).toBeVisible()
      await expect(page.getByLabel(/Email/)).toBeVisible()
      await expect(page.getByRole('radiogroup', { name: 'Lihat papan sebagai' })).toHaveCount(0)
      await expect(page.getByText('Kembalikan data contoh')).toHaveCount(0)
      await page.getByLabel(/Email/).fill('salah')
      await page.getByRole('button', { name: 'Kirim tautan masuk' }).click()
      await expect(page.getByText(/alamat email yang lengkap/)).toBeVisible()
      await page.screenshot({ path: `docs/e2e-masuk-${nama}.png`, fullPage: true })
    })
  })
}

import { expect, test } from '@playwright/test'
import { pasangFake } from './fakeSupabase'
import { bukaTab } from './util'

const UKURAN = { desktop: { width: 1280, height: 800 }, hp: { width: 390, height: 844 } }

for (const [nama, viewport] of Object.entries(UKURAN)) {
  test.describe(`atur piket, kegiatan, polling, ${nama}`, () => {
    test.use({ viewport })

    test('asli, pengelola: tambah, ubah, hapus kegiatan, buat polling, atur piket', async ({ page }) => {
      const fake = await pasangFake(page, { peran: 'pengelola' })
      await page.goto('http://127.0.0.1:5175/')
      const main = page.locator('main')

      await bukaTab(page, /Kegiatan/)
      await main.getByRole('button', { name: 'Tambah kegiatan' }).click()
      const dlg = page.getByRole('dialog')
      await dlg.getByRole('button', { name: 'Tambah kegiatan' }).click()
      await expect(dlg.getByText('Judul minimal 5 huruf.')).toBeVisible()
      await dlg.getByLabel(/Judul/).fill('Kajian malam Jumat')
      await dlg.getByLabel(/Tempat/).fill('Musholla')
      await page.waitForTimeout(500) // tunggu animasi modal selesai
      await page.screenshot({ path: `docs/e2e-atur-kegiatan-${nama}.png` })
      await dlg.getByRole('button', { name: 'Tambah kegiatan' }).click()
      await expect.poll(() => fake.dipanggil('POST', 'kegiatan').length).toBe(1)
      expect(fake.dipanggil('POST', 'kegiatan')[0].isi).toMatchObject({ judul: 'Kajian malam Jumat', lokasi: 'Musholla', kuota: 0, durasi_menit: 60 })
      await expect(main.getByText('Kajian malam Jumat').first()).toBeVisible()
      await expect(main.getByText('Tanpa batas').first()).toBeVisible()

      await main.locator('.kartu', { hasText: 'Nonton bareng' }).getByRole('button', { name: 'Ubah' }).click()
      await dlg.getByLabel(/Tempat/).fill('Aula')
      await dlg.getByRole('button', { name: 'Simpan perubahan' }).click()
      await expect.poll(() => fake.dipanggil('PATCH', 'kegiatan').length).toBe(1)

      await main.locator('.kartu', { hasText: 'Kajian malam Jumat' }).getByRole('button', { name: 'Hapus' }).click()
      await page.getByRole('dialog').getByRole('button', { name: 'Hapus kegiatan' }).click()
      await expect.poll(() => fake.dipanggil('DELETE', 'kegiatan').length).toBe(1)

      await main.getByRole('button', { name: 'Buat polling' }).click()
      await dlg.getByLabel(/Pertanyaan/).fill('Malam kajian jam berapa?')
      await dlg.getByLabel('Pilihan 1').fill('Setelah isya')
      await dlg.getByLabel('Pilihan 2').fill('Jam 20.30')
      await page.waitForTimeout(500) // tunggu animasi modal selesai
      await page.screenshot({ path: `docs/e2e-atur-polling-${nama}.png` })
      await dlg.getByRole('button', { name: 'Buat polling' }).click()
      await expect.poll(() => fake.dipanggil('POST', 'polling_opsi').length).toBe(1)
      expect(fake.dipanggil('POST', 'polling_opsi')[0].isi).toHaveLength(2)

      await bukaTab(page, /Jadwal piket/)
      await page.getByRole('button', { name: 'Atur piket Senin' }).click()
      await dlg.getByLabel(/Tugas/).fill('Pel selasar')
      await dlg.getByLabel(/Petugas/).fill('Raka\nSalsa\nRaka')
      await expect(dlg.getByText('2 nama')).toBeVisible()
      await page.waitForTimeout(500) // tunggu animasi modal selesai
      await page.screenshot({ path: `docs/e2e-atur-piket-${nama}.png` })
      await dlg.getByRole('button', { name: 'Simpan' }).click()
      await expect.poll(() => fake.dipanggil('POST', 'piket').length).toBe(1)
      expect(fake.dipanggil('POST', 'piket')[0].isi).toMatchObject({ hari: 0, tugas: 'Pel selasar', nama: ['Raka', 'Salsa'] })
      await expect(main.getByText('Pel selasar').first()).toBeVisible()
    })

    test('asli, penghuni: tidak ada tombol atur', async ({ page }) => {
      await pasangFake(page, { peran: 'penghuni' })
      await page.goto('http://127.0.0.1:5175/')
      await bukaTab(page, /Kegiatan/)
      await expect(page.getByRole('button', { name: 'Tambah kegiatan' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Buat polling' })).toHaveCount(0)
      await bukaTab(page, /Jadwal piket/)
      await expect(page.getByRole('button', { name: /Atur piket/ })).toHaveCount(0)
    })

    test('demo: pengelola menambah kegiatan tanpa kuota dan polling', async ({ page }) => {
      await page.goto('/')
      await page.getByRole('radio', { name: 'Pengelola' }).first().click()
      await bukaTab(page, /Kegiatan/)
      const main = page.locator('main')
      await main.getByRole('button', { name: 'Tambah kegiatan' }).click()
      const dlg = page.getByRole('dialog')
      await dlg.getByLabel(/Judul/).fill('Masak bersama')
      await dlg.getByLabel(/Tempat/).fill('Dapur lantai 1')
      await dlg.getByRole('button', { name: 'Tambah kegiatan' }).click()
      await expect(main.locator('.kartu', { hasText: 'Masak bersama' }).getByText('Tanpa batas')).toBeVisible()
      await main.getByRole('button', { name: 'Buat polling' }).click()
      await dlg.getByLabel(/Pertanyaan/).fill('Menu masak bersama?')
      await dlg.getByLabel('Pilihan 1').fill('Nasi goreng')
      await dlg.getByLabel('Pilihan 2').fill('Mie rebus')
      await dlg.getByRole('button', { name: 'Buat polling' }).click()
      await expect(main.getByText('Menu masak bersama?')).toBeVisible()
      await page.screenshot({ path: `docs/e2e-atur-demo-${nama}.png`, fullPage: true })
    })
  })
}

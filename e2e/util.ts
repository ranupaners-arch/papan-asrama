import { expect, type Page } from '@playwright/test'

/** Membuka bagian lewat sidebar (desktop) atau navigasi bawah dan lembar "Lainnya" (HP). */
export async function bukaTab(page: Page, tab: RegExp) {
  const hp = (page.viewportSize()?.width ?? 1280) < 960
  const nav = hp ? page.getByRole('navigation').last() : page.getByRole('navigation', { name: 'Bagian papan' })
  await nav.first().waitFor()
  await expect(page.getByText('Memuat data asrama')).toHaveCount(0)
  const tombol = nav.getByRole('button', { name: tab })
  if (await tombol.count()) return tombol.first().click()
  await nav.getByRole('button', { name: /Lainnya/ }).click()
  await page.getByRole('dialog').getByRole('button', { name: tab }).click()
}

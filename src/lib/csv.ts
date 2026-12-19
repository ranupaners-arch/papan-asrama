/** Satu sel CSV. Teks yang diawali = + - @ diberi tanda petik supaya Excel tidak menjalankannya sebagai rumus. */
export function sel(v: unknown): string {
  let s = v === null || v === undefined ? '' : String(v)
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`
  return s
}

/** CSV dengan BOM UTF-8 supaya Excel membaca huruf dengan benar. */
export function keCsv(baris: unknown[][]): string {
  return '\ufeff' + baris.map((r) => r.map(sel).join(',')).join('\r\n')
}

export function unduh(nama: string, isi: string, mime = 'text/csv;charset=utf-8'): void {
  const url = URL.createObjectURL(new Blob([isi], { type: mime }))
  const a = document.createElement('a')
  a.href = url
  a.download = nama
  document.body.appendChild(a)
  a.click()
  a.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}

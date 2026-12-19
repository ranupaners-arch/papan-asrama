export const NAMA_HARI = ['Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu', 'Minggu']

const MENIT = 60_000
const JAM = 60 * MENIT
const HARI = 24 * JAM

export { MENIT, JAM, HARI }

/** Senin = 0 sampai Minggu = 6. */
export function indeksHari(d: Date): number {
  return (d.getDay() + 6) % 7
}

export function awalMinggu(d: Date): Date {
  const s = new Date(d)
  s.setHours(0, 0, 0, 0)
  s.setDate(s.getDate() - indeksHari(s))
  return s
}

export function kunciMinggu(d: Date): string {
  const s = awalMinggu(d)
  return `${s.getFullYear()}-${s.getMonth() + 1}-${s.getDate()}`
}

export function tanggalHariKe(d: Date, hari: number): Date {
  const s = awalMinggu(d)
  s.setDate(s.getDate() + hari)
  return s
}

const fmtTanggalPendek = new Intl.DateTimeFormat('id-ID', { day: 'numeric', month: 'short' })
const fmtTanggalPanjang = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})
const fmtJam = new Intl.DateTimeFormat('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
const fmtHariTanggalJam = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

export const tanggalPendek = (t: number | Date) => fmtTanggalPendek.format(t)
export const tanggalPanjang = (t: number | Date) => fmtTanggalPanjang.format(t)
export const jamMenit = (t: number | Date) => fmtJam.format(t).replace(':', '.')
export const hariTanggalJam = (t: number | Date) => fmtHariTanggalJam.format(t).replace(':', '.')

export function sapaan(d: Date): string {
  const j = d.getHours()
  if (j < 4) return 'Selamat malam'
  if (j < 11) return 'Selamat pagi'
  if (j < 15) return 'Selamat siang'
  if (j < 18) return 'Selamat sore'
  return 'Selamat malam'
}

export function waktuRelatif(t: number, sekarang: number): string {
  const selisih = sekarang - t
  if (selisih < MENIT) return 'baru saja'
  if (selisih < JAM) return `${Math.floor(selisih / MENIT)} menit lalu`
  if (selisih < HARI) return `${Math.floor(selisih / JAM)} jam lalu`
  if (selisih < 2 * HARI) return 'kemarin'
  if (selisih < 7 * HARI) return `${Math.floor(selisih / HARI)} hari lalu`
  return tanggalPendek(t)
}

export interface Hitung {
  teks: string
  /** Satu baris singkat untuk ruang sempit. */
  pendek: string
  selesai: boolean
  berlangsung: boolean
  mendesak: boolean
}

export function hitungMundur(mulai: number, durasiMenit: number, sekarang: number): Hitung {
  const sisa = mulai - sekarang
  const akhir = mulai + durasiMenit * MENIT
  if (sekarang >= akhir) {
    return { teks: 'Sudah selesai', pendek: 'Selesai', selesai: true, berlangsung: false, mendesak: false }
  }
  if (sisa <= 0) {
    return { teks: 'Sedang berlangsung', pendek: 'Berlangsung', selesai: false, berlangsung: true, mendesak: true }
  }
  const hari = Math.floor(sisa / HARI)
  const jam = Math.floor((sisa % HARI) / JAM)
  const menit = Math.floor((sisa % JAM) / MENIT)
  const detik = Math.floor((sisa % MENIT) / 1000)
  const dua = (n: number) => String(n).padStart(2, '0')
  let teks: string
  if (hari > 0) teks = `${hari} hari ${jam} jam`
  else if (jam > 0) teks = `${jam} jam ${menit} menit`
  else teks = `${menit}:${dua(detik)}`
  return {
    teks: `${teks} lagi`,
    pendek: hari > 0 ? `${hari} hari lagi` : jam > 0 ? `${jam} jam lagi` : `${menit} mnt lagi`,
    selesai: false,
    berlangsung: false,
    mendesak: sisa < 6 * JAM,
  }
}

/** Input type="datetime-local" butuh format lokal tanpa zona. */
export function keInputLokal(t: number): string {
  const d = new Date(t)
  const dua = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())}T${dua(d.getHours())}:${dua(d.getMinutes())}`
}

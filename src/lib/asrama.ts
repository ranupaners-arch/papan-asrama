import { MODE_ASLI } from './supabase'
import type { Barang, Booking, KategoriRusak, Laporan, Pengumuman, Peran, RuangId, Temuan } from '../types'

/** Penghuni yang sedang memakai perangkat ini (contoh fiktif). */
export const SAYA = { nama: 'Salsa', lengkap: 'Salsa Nuraini', kamar: '308', lantai: 3 }
/** Nama asrama yang tampil di merek. Mode asli menimpanya dari database. */
export const ASRAMA = { nama: MODE_ASLI ? 'Asramamu' : 'Asrama Kenanga' }
export const PER_LANTAI = 16
export const TOTAL_PENGHUNI = 48

/**
 * Jumlah penghuni per lantai untuk hitungan "sudah baca". Mode demo memakai angka contoh,
 * mode asli mengisinya dari database lewat isiKonfigurasi().
 */
const jumlahLantai: Record<number, number> = { 1: PER_LANTAI, 2: PER_LANTAI, 3: PER_LANTAI }

/** Dipanggil saat sesi asli siap. Mengganti profil perangkat ini dan angka asrama. */
export function isiKonfigurasi(saya: typeof SAYA, perLantai: Record<number, number>, daftar: typeof SEMUA_PENGHUNI) {
  Object.assign(SAYA, saya)
  for (const k of Object.keys(jumlahLantai)) delete jumlahLantai[Number(k)]
  Object.assign(jumlahLantai, perLantai)
  SEMUA_PENGHUNI.splice(0, SEMUA_PENGHUNI.length, ...daftar)
}

/** Penghuni contoh per lantai: [nama, kamar]. Semua fiktif. */
export const PENGHUNI: Record<number, [string, string][]> = {
  1: [['Raka', '108'], ['Gilang', '112'], ['Maya', '110'], ['Dewi', '103'], ['Arif', '105'], ['Bayu', '101'], ['Rizky', '106'], ['Farhan', '114'], ['Joko', '102'], ['Tegar', '115'], ['Hana', '109'], ['Yoga', '104'], ['Kevin', '107'], ['Ilham', '111'], ['Fitri', '113'], ['Dimas', '116']],
  2: [['Intan', '215'], ['Eko', '211'], ['Nadia', '203'], ['Citra', '205'], ['Putri', '207'], ['Rani', '209'], ['Fajar', '201'], ['Lia', '213'], ['Anisa', '202'], ['Bagas', '204'], ['Mega', '206'], ['Hendra', '208'], ['Vina', '210'], ['Reza', '212'], ['Tiara', '214'], ['Aldi', '216']],
  3: [['Salsa', '308'], ['Rahma', '301'], ['Dika', '302'], ['Nabila', '303'], ['Fikri', '304'], ['Yuni', '305'], ['Rendi', '306'], ['Sekar', '307'], ['Galih', '309'], ['Putu', '310'], ['Okta', '311'], ['Laras', '312'], ['Imam', '313'], ['Ayu', '314'], ['Bima', '315'], ['Clara', '316']],
}

export const SEMUA_PENGHUNI: { id?: string; nama: string; kamar: string; lantai: number }[] = [1, 2, 3].flatMap((l) =>
  PENGHUNI[l].map(([nama, kamar]) => ({ nama, kamar, lantai: l })),
)

export const NAMA_PERAN: Record<Peran, string> = {
  penghuni: 'Penghuni',
  pengelola: 'Pengelola',
  pos: 'Petugas pos',
}

export function untukSaya(lantai?: number[]): boolean {
  return !lantai || lantai.length === 0 || lantai.includes(SAYA.lantai)
}

export function totalSasaran(p: Pick<Pengumuman, 'lantai'>): number {
  const lantai = p.lantai && p.lantai.length ? p.lantai : Object.keys(jumlahLantai).map(Number)
  return Math.max(1, lantai.reduce((n, l) => n + (jumlahLantai[l] ?? 0), 0))
}

export function labelAudiens(lantai?: number[]): string {
  if (!lantai || lantai.length === 0 || lantai.length === 3) return 'Semua lantai'
  if (lantai.length === 1) return `Lantai ${lantai[0]}`
  const u = [...lantai].sort()
  return `Lantai ${u.slice(0, -1).join(', ')} dan ${u[u.length - 1]}`
}

export const aktif = (p: Pengumuman, now: number) => !p.kedaluwarsa || p.kedaluwarsa > now

/** Nama penghuni sasaran yang belum membaca. Urutan stabil per pengumuman, tanpa menyimpan daftar. */
export function belumBaca(p: Pengumuman, sudahSaya: boolean): string[] {
  // Mode asli untuk pengelola: daftar pembaca sungguhan dari database.
  if (p.pembaca) {
    const sudah = new Set(p.pembaca)
    return SEMUA_PENGHUNI.filter((x) => untukLantai(p.lantai, x.lantai) && !(x.id && sudah.has(x.id))).map((x) => `${x.nama}${x.kamar ? ` (${x.kamar})` : ''}`)
  }
  const sasaran = SEMUA_PENGHUNI.filter((x) => untukLantai(p.lantai, x.lantai))
  const sisa = Math.max(0, sasaran.length - p.sudahBaca)
  const acak = (s: string) => {
    let h = 7
    for (const c of s) h = (h * 33 + c.charCodeAt(0)) >>> 0
    return h
  }
  const daftar = sasaran
    .filter((x) => !(sudahSaya && x.nama === SAYA.nama))
    .sort((a, b) => acak(p.id + a.nama) - acak(p.id + b.nama))
  const nama = daftar.map((x) => `${x.nama} (${x.kamar})`)
  if (!sudahSaya && untukSaya(p.lantai)) {
    const tanpaSaya = nama.filter((n) => !n.startsWith(SAYA.nama))
    return [`${SAYA.nama} (${SAYA.kamar})`, ...tanpaSaya].slice(0, sisa)
  }
  return nama.slice(0, sisa)
}

function untukLantai(lantai: number[] | undefined, l: number) {
  return !lantai || lantai.length === 0 || lantai.includes(l)
}

/* ---------- Pencocokan teks ---------- */

const STOP = new Set(
  'yang di dan ada dengan warna merek ciri tertinggal sebuah kecil besar atau dari ke pada untuk saya aku punya milik barang bagian sisi terlihat sekitar dekat hilang ditemukan ketemu seperti cukup agak sangat tulisan bertuliskan'.split(' '),
)

export function token(teks: string): string[] {
  return teks
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .map((t) => (t.length > 5 && t.endsWith('nya') ? t.slice(0, -3) : t))
    .filter((t) => t.length > 1 && !STOP.has(t))
}

function dice(a: string[], b: string[]): number {
  const sa = new Set(a)
  const sb = new Set(b)
  if (!sa.size || !sb.size) return 0
  let hit = 0
  for (const t of sa) if (sb.has(t)) hit++
  return (2 * hit) / (sa.size + sb.size)
}

function irisan(a: string[], b: string[]): number {
  if (!a.length || !b.length) return 0
  const sb = new Set(b)
  const hit = new Set(a.filter((t) => sb.has(t)))
  return hit.size / Math.min(new Set(a).size, new Set(b).size)
}

function nomorLantai(teks: string): number | null {
  const m = teks.toLowerCase().match(/lantai\s*(\d)|lt\.?\s*(\d)/)
  return m ? Number(m[1] ?? m[2]) : null
}

export interface Pasangan {
  hilangId: string
  temuanId: string
  /** 0 sampai 100. */
  skor: number
  alasan: string[]
}

export function cocokkan(hilang: Barang[], temuan: Temuan[]): Pasangan[] {
  const out: Pasangan[] = []
  for (const h of hilang) {
    if (h.status !== 'dicari') continue
    for (const t of temuan) {
      if (t.status === 'diserahkan') continue
      if (t.waktuTemu < h.waktuHilang - 60 * 60_000) continue
      const alasan: string[] = []
      let skor = 0
      const nm = dice(token(h.nama), token(t.nama))
      const ci = dice(token(`${h.nama} ${h.ciri}`), token(`${t.nama} ${t.ciri}`))
      skor += (nm * 0.6 + ci * 0.4) * 50
      if (nm >= 0.5) alasan.push('Nama barang mirip')
      else if (ci >= 0.25) alasan.push('Ciri-ciri mirip')
      if (h.jenis === t.jenis) {
        skor += 20
        alasan.push(`Sama-sama ${h.jenis.toLowerCase()}`)
      }
      const lo = irisan(token(h.lokasi), token(t.lokasiTemu))
      const l1 = nomorLantai(h.lokasi)
      const l2 = nomorLantai(t.lokasiTemu)
      if (lo >= 0.5) {
        skor += 25
        alasan.push('Lokasi hilang dan lokasi temu berdekatan')
      } else if (l1 && l1 === l2) {
        skor += 12
        alasan.push(`Sama-sama di lantai ${l1}`)
      }
      if (skor >= 55 && (nm > 0 || ci > 0.2)) out.push({ hilangId: h.id, temuanId: t.id, skor: Math.min(98, Math.round(skor)), alasan })
    }
  }
  return out.sort((a, b) => b.skor - a.skor)
}

/** Klaim lolos kalau cukup banyak ciri rahasia yang disebut pemilik. */
export function periksaKlaim(rahasia: string, klaim: string): { lolos: boolean; cocok: number; dari: number } {
  const r = Array.from(new Set(token(rahasia)))
  const k = new Set(token(klaim))
  const cocok = r.filter((t) => k.has(t)).length
  const perlu = r.length <= 2 ? r.length : Math.max(2, Math.ceil(r.length * 0.5))
  return { lolos: r.length > 0 && cocok >= perlu, cocok, dari: r.length }
}

export function kodeKlaim(): string {
  const huruf = 'ABCDEFGHJKLMNPQRSTUVWXYZ'
  const a = huruf[Math.floor(Math.random() * huruf.length)]
  const b = huruf[Math.floor(Math.random() * huruf.length)]
  return `${a}${b}-${String(Math.floor(1000 + Math.random() * 9000))}`
}

/* ---------- Laporan kerusakan ---------- */

export function laporanMirip(
  daftar: Laporan[],
  d: { kategori: KategoriRusak; lantai: number; lokasi: string; deskripsi: string },
): Laporan[] {
  const kata = token(`${d.lokasi} ${d.deskripsi}`)
  if (kata.length < 2) return []
  return daftar
    .filter((l) => l.status !== 'selesai' && l.kategori === d.kategori && l.lantai === d.lantai)
    .map((l) => ({ l, s: irisan(kata, token(`${l.judul} ${l.lokasi} ${l.deskripsi}`)) }))
    .filter((x) => x.s >= 0.34)
    .sort((a, b) => b.s - a.s)
    .map((x) => x.l)
}

/* ---------- Ruang bersama ---------- */

export const RUANG: Record<RuangId, { nama: string; lokasi: string; kapasitas: number; buka: number; tutup: number; aturan: string }> = {
  belajar: { nama: 'Ruang belajar', lokasi: 'Lantai 2', kapasitas: 12, buka: 7, tutup: 23, aturan: 'Tenang, bawa sampahmu kembali.' },
  dapur: { nama: 'Dapur', lokasi: 'Lantai 1', kapasitas: 6, buka: 6, tutup: 22, aturan: 'Cuci peralatan, tutup gas setelah dipakai.' },
  lapangan: { nama: 'Lapangan', lokasi: 'Belakang asrama', kapasitas: 20, buka: 6, tutup: 21, aturan: 'Selesai sebelum magrib bila ada kajian.' },
  musholla: { nama: 'Musholla', lokasi: 'Lantai 1', kapasitas: 25, buka: 5, tutup: 22, aturan: 'Untuk kegiatan bersama, ibadah harian tidak perlu booking.' },
}
export const URUTAN_RUANG: RuangId[] = ['belajar', 'dapur', 'lapangan', 'musholla']

export function bentrok(daftar: Booking[], ruang: RuangId, mulai: number, selesai: number): Booking | undefined {
  return daftar.find((b) => b.ruang === ruang && b.mulai < selesai && mulai < b.selesai)
}

export const RAK = ['A1', 'A2', 'A3', 'A4', 'B1', 'B2', 'B3', 'B4', 'C1', 'C2', 'C3', 'C4']
export const KURIR = ['Shopee Express', 'JNE', 'J&T', 'SiCepat', 'Anteraja', 'GoSend', 'Lainnya']

export function kodePaket(rak: string): string {
  return `${rak}-${String(Math.floor(1000 + Math.random() * 9000))}`
}

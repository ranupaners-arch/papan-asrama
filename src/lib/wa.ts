import type { KategoriInfo } from '../types'
import { HARI, JAM, NAMA_HARI, indeksHari } from './time'

/**
 * Pengurai teks WhatsApp. Murni aturan di sisi klien: tanpa AI, tanpa server.
 * Langkah: pisah pesan, buang obrolan, pilih pesan yang paling mirip pengumuman,
 * bersihkan, lalu tebak kategori, lantai sasaran, dan tenggat.
 */

export interface HasilWA {
  judul: string
  isi: string
  kategori: KategoriInfo
  alasanKategori: string[]
  lantai: number[]
  tenggat?: number
  kedaluwarsa?: number
  penulis: string
  sematkan: boolean
  nominal?: string
  jumlahPesan: number
  diabaikan: number
}

const KATA: Record<Exclude<KategoriInfo, 'umum'>, string[]> = {
  penting: ['air mati', 'air pdam', 'dimatikan', 'listrik padam', 'mati listrik', 'pemadaman', 'darurat', 'evakuasi', 'kebakaran', 'wajib', 'penting', 'segera', 'sanksi', 'denda', 'tidak boleh'],
  keuangan: ['iuran', 'bayar', 'pembayaran', 'transfer', 'rekening', 'kas', 'tagihan', 'biaya', 'lunas'],
  fasilitas: ['wifi', 'wi-fi', 'mesin cuci', 'perbaikan', 'dapur', 'lift', 'router', 'fumigasi', 'jemuran', 'kamar mandi', 'pipa', 'ruang belajar', 'lapangan'],
}

const EMOJI = /[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\u{FE0F}\u{200D}]/gu
const HEADER = /^\[?(\d{1,2})[/.](\d{1,2})[/.](\d{2,4}),?\s+(\d{1,2})[.:](\d{2})(?::\d{2})?\]?\s*[-–]?\s*([^:\n]{1,48}?):\s*(.*)$/
const OBROLAN = /^(ok|oke|siap|sip|makasih|terima kasih|thanks|wkwk|haha|iya|baik|noted|mantap|gak|nggak|ga |siapa|ada yang|ada yg|mau titip|\+1)/i

const BULAN = ['jan', 'feb', 'mar', 'apr', 'mei', 'jun', 'jul', 'agu', 'sep', 'okt', 'nov', 'des']
const NAMA_HARI_KECIL = NAMA_HARI.map((h) => h.toLowerCase())

interface Pesan {
  penulis?: string
  teks: string
}

function pisahPesan(mentah: string): Pesan[] {
  const out: Pesan[] = []
  for (const baris of mentah.replace(/\r/g, '').split('\n')) {
    const m = baris.match(HEADER)
    if (m) out.push({ penulis: m[6].trim(), teks: m[7] })
    else if (out.length) out[out.length - 1].teks += `\n${baris}`
    else out.push({ teks: baris })
  }
  return out.map((p) => ({ ...p, teks: p.teks.trim() })).filter((p) => p.teks)
}

function skorPesan(p: Pesan): number {
  const t = p.teks.toLowerCase()
  let s = 0
  for (const daftar of Object.values(KATA)) for (const k of daftar) if (t.includes(k)) s += 2
  if (/\b\d{1,2}[.:]\d{2}\b/.test(t)) s += 2
  if (/\b(senin|selasa|rabu|kamis|jumat|sabtu|minggu|besok|lusa|tgl|tanggal)\b/.test(t)) s += 2
  if (/pengumuman|mohon|harap|diberitahukan|info/.test(t)) s += 2
  if (/pengurus|pengelola|pak |bu |seksi|ketua/i.test(p.penulis ?? '')) s += 1
  s += Math.min(p.teks.length / 80, 3)
  if (p.teks.length < 40 || OBROLAN.test(p.teks)) s -= 6
  return s
}

function bersihkan(teks: string): string {
  return teks
    .replace(EMOJI, '')
    .replace(/[*_~]/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => !/^(pengumuman|info|reminder|penting|mohon izin share)[\s\w]{0,22}[:!.]?$/i.test(l))
    .join('\n')
    .replace(/assalamu'?alaikum(?:\s+wr\.?\s*wb\.?)?[^.\n]{0,40}[.!,]?\s*/gi, '')
    .replace(/selamat (?:pagi|siang|sore|malam)[^.\n,]{0,30}[,.]?\s*/gi, '')
    .replace(/(?:mohon izin|izin) share[^.\n]*[.:]?\s*/gi, '')
    .replace(/(?:terima kasih|makasih)[^.\n]{0,30}\.?\s*$/gim, '')
    .replace(/^(?:wassalam|salam)[^\n]*$/gim, '')
    .replace(/^(?:penghuni|teman-teman|rekan-rekan|adik-adik)\s+(?:kenanga|asrama)[^.\n]*?,\s*/gim, '')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n{2,}/g, '\n')
    .trim()
}

function judulDari(isi: string): string {
  let j = isi.split(/(?<=[.!?])\s+|\n/)[0]?.trim() ?? ''
  const awal = /^(?:reminder|info|pengumuman|mohon perhatian|perhatian|diberitahukan(?: bahwa)?|dimohon|harap|mohon|ya|teman-teman|rekan-rekan|semuanya|guys|kakak-kakak|adik-adik|penghuni kenanga)\b[\s,:!-]*/i
  for (let i = 0; i < 4 && awal.test(j); i++) j = j.replace(awal, '')
  const potong = j.search(/\s(mulai|karena|sampai|untuk|agar|supaya|sehubungan|dikarenakan|guna|paling lambat|selambat-lambatnya|sebelum|maksimal)\s/i)
  if (potong >= 18) j = j.slice(0, potong)
  if (j.length > 72) j = j.slice(0, 72).replace(/\s+\S*$/, '')
  j = j.replace(/[.,:;\s]+$/, '')
  return j ? j.charAt(0).toUpperCase() + j.slice(1) : 'Pengumuman dari grup WhatsApp'
}

function tebakKategori(teks: string): { kategori: KategoriInfo; alasan: string[] } {
  const t = teks.toLowerCase()
  const ada = (k: string) => (k === 'kas' ? /\bkas\b/.test(t) : t.includes(k))
  const hit = {
    penting: KATA.penting.filter(ada),
    keuangan: [...KATA.keuangan.filter(ada), ...(/\brp\.?\s*\d/.test(t) ? ['nominal rupiah'] : [])],
    fasilitas: KATA.fasilitas.filter(ada),
  }
  if (hit.penting.length >= 2 || (hit.penting.length >= 1 && /air|listrik|darurat|evakuasi/.test(hit.penting.join(' ')))) return { kategori: 'penting', alasan: hit.penting.slice(0, 3) }
  if (hit.keuangan.length >= 2) return { kategori: 'keuangan', alasan: hit.keuangan.slice(0, 3) }
  if (hit.fasilitas.length >= 1) return { kategori: 'fasilitas', alasan: hit.fasilitas.slice(0, 3) }
  if (hit.keuangan.length >= 1) return { kategori: 'keuangan', alasan: hit.keuangan }
  if (hit.penting.length >= 1) return { kategori: 'penting', alasan: hit.penting }
  return { kategori: 'umum', alasan: [] }
}

function tebakLantai(teks: string): number[] {
  const t = teks.toLowerCase()
  if (/seluruh (penghuni|lantai)|semua (penghuni|lantai)/.test(t)) return []
  const lantai = new Set<number>()
  for (const m of t.matchAll(/(?:lantai|lt\.?)\s*((?:\d\s*(?:,|dan|&|\/)?\s*)+)/g)) {
    for (const d of m[1].matchAll(/\d/g)) {
      const n = Number(d[0])
      if (n >= 1 && n <= 3) lantai.add(n)
    }
  }
  return lantai.size === 3 ? [] : [...lantai].sort()
}

function tebakWaktu(teks: string, sekarang: number): { tenggat?: number; kedaluwarsa?: number } {
  const t = teks.toLowerCase().replace(/jum'at|jumat/g, 'jumat').replace(/ahad/g, 'minggu')
  const awalHariIni = new Date(sekarang)
  awalHariIni.setHours(0, 0, 0, 0)

  let tanggal: Date | null = null
  const tgl = t.match(/\b(\d{1,2})\s*(jan|feb|mar|apr|mei|jun|jul|agu|agt|sep|okt|nov|des)[a-z]*/)
  const tglAngka = t.match(/\b(?:tgl|tanggal)\.?\s*(\d{1,2})\b/)
  const kataHari = t.match(/\b(senin|selasa|rabu|kamis|jumat|sabtu|minggu)\b/)
  if (/\bhari ini\b/.test(t)) tanggal = new Date(awalHariIni)
  else if (/\bbesok\b/.test(t)) tanggal = new Date(awalHariIni.getTime() + HARI)
  else if (/\blusa\b/.test(t)) tanggal = new Date(awalHariIni.getTime() + 2 * HARI)
  else if (tgl) {
    const bln = BULAN.indexOf(tgl[2] === 'agt' ? 'agu' : tgl[2])
    const d = new Date(awalHariIni.getFullYear(), bln, Number(tgl[1]))
    if (d.getTime() < awalHariIni.getTime()) d.setFullYear(d.getFullYear() + 1)
    tanggal = d
  } else if (tglAngka) {
    const n = Number(tglAngka[1])
    const d = new Date(awalHariIni.getFullYear(), awalHariIni.getMonth(), n)
    if (d.getTime() < awalHariIni.getTime()) d.setMonth(d.getMonth() + 1)
    tanggal = d
  } else if (kataHari) {
    const target = NAMA_HARI_KECIL.indexOf(kataHari[1])
    const selisih = (target - indeksHari(awalHariIni) + 7) % 7
    tanggal = new Date(awalHariIni.getTime() + selisih * HARI)
  }

  const waktu = [...t.matchAll(/\b(\d{1,2})[.:](\d{2})\b/g)].map((m) => ({ j: Number(m[1]), m: Number(m[2]), i: m.index ?? 0 })).filter((w) => w.j < 24 && w.m < 60)
  const jamSaja = t.match(/\b(?:jam|pukul|pkl\.?)\s*(\d{1,2})\b(?![.:]\d)/)
  const tegas = /paling lambat|selambat-lambatnya|\bsebelum\b|\bbatas\b|maksimal|jatuh tempo|hingga tanggal|deadline/.test(t)

  if (!tanggal && waktu.length === 0) return {}
  if (!tanggal) {
    tanggal = new Date(awalHariIni)
    const w0 = waktu[0]
    if (w0 && tanggal.getTime() + w0.j * JAM + w0.m * 60_000 < sekarang) tanggal = new Date(awalHariIni.getTime() + HARI)
  }
  // Hari disebut dengan nama, hari ini, tapi jamnya sudah lewat: maksudnya pekan depan.
  const mulaiJam = waktu[0] ? waktu[0].j * JAM + waktu[0].m * 60_000 : jamSaja ? Number(jamSaja[1]) * JAM : null
  const hari = tanggal.getTime()
  if (kataHari && !tgl && !tglAngka && mulaiJam !== null && hari + mulaiJam < sekarang && hari === awalHariIni.getTime()) {
    tanggal = new Date(hari + 7 * HARI)
  }
  const dasar = tanggal.getTime()
  const akhirHari = dasar + 23 * JAM + 59 * 60_000
  if (mulaiJam === null) return { tenggat: akhirHari, kedaluwarsa: akhirHari }
  const tenggat = dasar + mulaiJam
  const akhir = waktu[1] && /sampai|s\/d|-|–|hingga/.test(t.slice(waktu[0].i, waktu[1].i)) ? dasar + waktu[1].j * JAM + waktu[1].m * 60_000 : null
  return { tenggat: tegas && akhir ? akhir : tenggat, kedaluwarsa: akhir ?? tenggat + (tegas ? 0 : 2 * JAM) }
}

export function urai(mentah: string, sekarang = Date.now()): HasilWA | null {
  const pesan = pisahPesan(mentah)
  if (pesan.length === 0) return null
  const dinilai = pesan.map((p) => ({ p, s: skorPesan(p) }))
  const terbaik = dinilai.reduce((a, b) => (b.s > a.s ? b : a))
  const isi = bersihkan(terbaik.p.teks)
  if (isi.length < 12) return null
  const { kategori, alasan } = tebakKategori(isi)
  const lantai = tebakLantai(isi)
  const waktu = tebakWaktu(isi, sekarang)
  const nominal = isi.match(/rp\.?\s*[\d.]+/i)?.[0].replace(/\s+/g, '')
  const penulis = (terbaik.p.penulis ?? 'Pengurus asrama').replace(/\s*\([^)]*\)\s*$/, '')
  const mendesak = waktu.tenggat !== undefined && waktu.tenggat - sekarang < 7 * HARI
  return {
    judul: judulDari(isi),
    isi: isi.split('\n').join('\n\n'),
    kategori,
    alasanKategori: alasan,
    lantai,
    ...waktu,
    penulis,
    sematkan: kategori === 'penting' && mendesak,
    nominal,
    jumlahPesan: pesan.length,
    diabaikan: pesan.length - 1,
  }
}

/** Contoh teks grup WA untuk demo. Tanggal dihitung dari hari ini. */
export function contohWA(jenis: 'air' | 'iuran', sekarang = Date.now()): string {
  const dua = (n: number) => String(n).padStart(2, '0')
  const d = new Date(sekarang)
  const stempel = (menit: number) => {
    const t = new Date(sekarang - menit * 60_000)
    return `[${dua(t.getDate())}/${dua(t.getMonth() + 1)}/${String(t.getFullYear()).slice(2)} ${dua(t.getHours())}.${dua(t.getMinutes())}]`
  }
  const nanti = (hari: number) => {
    const t = new Date(d.getTime() + hari * HARI)
    return { nama: NAMA_HARI[indeksHari(t)], tgl: t.getDate(), bln: ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'][t.getMonth()] }
  }
  if (jenis === 'air') {
    const h = nanti(2)
    return [
      `${stempel(34)} Rani (Kmr 214): guys ada yg lihat charger aku ga, warna putih`,
      `${stempel(33)} Gilang: gak ada kak`,
      `${stempel(30)} Pak Heru (Pengelola): *PENGUMUMAN PENTING* 📢`,
      `Assalamualaikum, penghuni Kenanga. Air PDAM akan dimatikan ${h.nama}, ${h.tgl} ${h.bln} mulai jam 08.00 sampai 12.00 karena perbaikan pipa utama di jalan depan. Penghuni lantai 2 dan 3 mohon tampung air dari malam sebelumnya. Kalau air belum mengalir jam 12.00, kabari pos satpam. Terima kasih 🙏`,
      `${stempel(27)} Dimas: siap pak`,
      `${stempel(22)} Maya: wkwk ada yg mau titip nasi goreng depan?`,
      `${stempel(19)} Tegar: +1 titip satu`,
    ].join('\n')
  }
  const h = nanti(5)
  return [
    `${stempel(50)} Hana: besok jadi nonton bareng ga?`,
    `${stempel(48)} Bu Ratna (Bendahara): Reminder ya teman-teman 🙏 Iuran kas bulan ini Rp35.000 per penghuni paling lambat ${h.nama}, ${h.tgl} ${h.bln}. Transfer ke rekening kas asrama atau bayar langsung ke saya di ruang pengurus jam 16.00-20.00. Mohon kirim bukti transfer dengan nama dan nomor kamar.`,
    `${stempel(44)} Farhan: oke bu, nanti malam saya transfer`,
    `${stempel(40)} Putri: ada yg bawa charger type c?`,
  ].join('\n')
}

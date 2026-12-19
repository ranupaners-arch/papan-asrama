import type { BoardState, Peran, TabId } from '../types'
import { SAYA } from './asrama'
import { NAMA_HARI } from './time'

export interface Hasil {
  tab: TabId
  /** Id elemen untuk difokuskan setelah pindah tab. */
  id: string
  judul: string
  ringkas: string
  /** Label kecil, mis. kategori atau hari. */
  label: string
}

const cocok = (q: string, ...bagian: (string | undefined)[]) => {
  const h = bagian.filter(Boolean).join(' ').toLowerCase()
  return q
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean)
    .every((k) => h.includes(k))
}

const potong = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n).trimEnd()}...` : s)

export function cari(s: BoardState, q: string, peran: Peran, sekarang: number): Hasil[] {
  if (!q.trim()) return []
  const out: Hasil[] = []

  for (const p of s.pengumuman) {
    if (cocok(q, p.judul, p.isi, p.penulis, p.kategori)) {
      const arsip = !!p.kedaluwarsa && p.kedaluwarsa <= sekarang
      out.push({ tab: 'pengumuman', id: p.id, judul: p.judul, ringkas: potong(p.isi.replace(/\n+/g, ' ')), label: arsip ? 'Arsip pengumuman' : 'Pengumuman' })
    }
  }
  for (const p of s.paket) {
    if (peran === 'penghuni' && p.penerima !== SAYA.nama) continue
    if (cocok(q, p.penerima, p.kurir, p.rak, p.kamar, p.resi, 'paket')) {
      out.push({
        tab: 'paket',
        id: p.id,
        judul: `${p.kurir} untuk ${p.penerima}`,
        ringkas: `Rak ${p.rak}. ${p.status === 'diambil' ? 'Sudah diambil' : 'Belum diambil'}.`,
        label: 'Paket',
      })
    }
  }
  for (const l of s.laporan) {
    if (cocok(q, l.judul, l.deskripsi, l.lokasi, l.kategori, l.status)) {
      out.push({ tab: 'kerusakan', id: l.id, judul: l.judul, ringkas: `${l.terdampak} terdampak, ${l.status}. ${potong(l.deskripsi, 80)}`, label: 'Laporan kerusakan' })
    }
  }
  for (const t of s.temuan) {
    if (cocok(q, t.nama, t.ciri, t.lokasiTemu, t.lokasiSimpan, t.jenis)) {
      out.push({ tab: 'barang', id: t.id, judul: t.nama, ringkas: `Ditemukan di ${t.lokasiTemu}, disimpan di ${t.lokasiSimpan}.`, label: 'Barang temuan' })
    }
  }
  s.piket.forEach((p, i) => {
    if (cocok(q, p.tugas, p.area, NAMA_HARI[i], ...p.nama)) {
      out.push({
        tab: 'piket',
        id: `piket-${i}`,
        judul: `${NAMA_HARI[i]}: ${p.tugas}`,
        ringkas: p.nama.join(', '),
        label: 'Jadwal piket',
      })
    }
  })
  for (const k of s.kegiatan) {
    if (cocok(q, k.judul, k.deskripsi, k.lokasi, k.penyelenggara)) {
      out.push({ tab: 'kegiatan', id: k.id, judul: k.judul, ringkas: `${k.lokasi}. ${potong(k.deskripsi, 90)}`, label: 'Kegiatan' })
    }
  }
  for (const b of s.barang) {
    if (cocok(q, b.nama, b.ciri, b.lokasi, b.pelapor, b.jenis)) {
      out.push({
        tab: 'barang',
        id: b.id,
        judul: b.nama,
        ringkas: `${b.status === 'ketemu' ? 'Sudah ketemu' : 'Masih dicari'}. ${potong(b.ciri, 90)}`,
        label: 'Barang hilang',
      })
    }
  }
  return out
}

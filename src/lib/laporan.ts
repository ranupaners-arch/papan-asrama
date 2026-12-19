import type { BoardState } from '../types'

const JAM = 3_600_000
const HARI = 24 * JAM

export interface LaporanBulanan {
  tahun: number
  bulan: number
  pengumuman: { total: number; penting: number; dariWA: number }
  laporan: { masuk: number; ditutup: number; terdampak: number; rataJamSelesai: number | null; perKategori: Record<string, number> }
  paket: { masuk: number; diambil: number; lewatBatas: number; rataHariAmbil: number | null }
  barang: { hilang: number; ketemu: number; temuan: number; diserahkan: number }
  kegiatan: { jumlah: number; peserta: number }
}

const rata = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null)

/** Ringkasan satu bulan dari data papan. Bulan 0 sampai 11, memakai zona waktu perangkat. */
export function laporanBulanan(s: BoardState, tahun: number, bulan: number, sekarang = Date.now()): LaporanBulanan {
  const awal = new Date(tahun, bulan, 1).getTime()
  const akhir = new Date(tahun, bulan + 1, 1).getTime()
  const dalam = (t?: number) => t !== undefined && t >= awal && t < akhir

  const peng = s.pengumuman.filter((p) => dalam(p.waktu))
  const lapMasuk = s.laporan.filter((l) => dalam(l.waktu))
  const selesaiBulanIni = s.laporan
    .map((l) => ({ l, r: l.riwayat.find((x) => x.status === 'selesai' && dalam(x.waktu)) }))
    .filter((x) => x.r)
  const perKategori: Record<string, number> = { listrik: 0, air: 0, fasilitas: 0 }
  for (const l of lapMasuk) perKategori[l.kategori] = (perKategori[l.kategori] ?? 0) + 1

  const pktMasuk = s.paket.filter((p) => dalam(p.tiba))
  const pktDiambil = s.paket.filter((p) => dalam(p.diambilPada))

  return {
    tahun,
    bulan,
    pengumuman: { total: peng.length, penting: peng.filter((p) => p.kategori === 'penting').length, dariWA: peng.filter((p) => p.dariWA).length },
    laporan: {
      masuk: lapMasuk.length,
      ditutup: selesaiBulanIni.length,
      terdampak: lapMasuk.reduce((n, l) => n + l.terdampak, 0),
      rataJamSelesai: rata(selesaiBulanIni.map((x) => (x.r!.waktu - x.l.waktu) / JAM)),
      perKategori,
    },
    paket: {
      masuk: pktMasuk.length,
      diambil: pktDiambil.length,
      lewatBatas: pktMasuk.filter((p) => (p.diambilPada ?? sekarang) > p.batas).length,
      rataHariAmbil: rata(pktDiambil.map((p) => (p.diambilPada! - p.tiba) / HARI)),
    },
    barang: {
      hilang: s.barang.filter((b) => dalam(b.dilaporkan)).length,
      ketemu: s.barang.filter((b) => dalam(b.ketemuPada)).length,
      temuan: s.temuan.filter((t) => dalam(t.waktuTemu)).length,
      diserahkan: s.temuan.filter((t) => dalam(t.diserahkanPada)).length,
    },
    kegiatan: {
      jumlah: s.kegiatan.filter((k) => dalam(k.mulai)).length,
      peserta: s.kegiatan.filter((k) => dalam(k.mulai)).reduce((n, k) => n + k.terdaftar, 0),
    },
  }
}

export const NAMA_BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember']

const desimal = (n: number | null, satuan: string) => (n === null ? '-' : `${Math.round(n * 10) / 10} ${satuan}`)

/** Baris tabel (bagian, metrik, nilai) untuk ditampilkan dan diekspor. */
export function barisLaporan(l: LaporanBulanan): [string, string, string | number][] {
  return [
    ['Pengumuman', 'Diposting', l.pengumuman.total],
    ['Pengumuman', 'Kategori penting', l.pengumuman.penting],
    ['Pengumuman', 'Dari tempel WhatsApp', l.pengumuman.dariWA],
    ['Laporan kerusakan', 'Masuk', l.laporan.masuk],
    ['Laporan kerusakan', 'Selesai', l.laporan.ditutup],
    ['Laporan kerusakan', 'Penghuni terdampak (total)', l.laporan.terdampak],
    ['Laporan kerusakan', 'Rata-rata waktu sampai selesai', desimal(l.laporan.rataJamSelesai, 'jam')],
    ['Laporan kerusakan', 'Listrik', l.laporan.perKategori.listrik ?? 0],
    ['Laporan kerusakan', 'Air', l.laporan.perKategori.air ?? 0],
    ['Laporan kerusakan', 'Fasilitas', l.laporan.perKategori.fasilitas ?? 0],
    ['Paket', 'Tiba', l.paket.masuk],
    ['Paket', 'Diambil', l.paket.diambil],
    ['Paket', 'Melewati batas ambil', l.paket.lewatBatas],
    ['Paket', 'Rata-rata lama sampai diambil', desimal(l.paket.rataHariAmbil, 'hari')],
    ['Barang', 'Laporan hilang baru', l.barang.hilang],
    ['Barang', 'Ditandai ketemu', l.barang.ketemu],
    ['Barang', 'Temuan dicatat', l.barang.temuan],
    ['Barang', 'Temuan diserahkan', l.barang.diserahkan],
    ['Kegiatan', 'Jumlah kegiatan', l.kegiatan.jumlah],
    ['Kegiatan', 'Total pendaftar', l.kegiatan.peserta],
  ]
}

import { asc, eq } from 'drizzle-orm'
import { db, schema } from './db'
import { buatContoh } from '../src/lib/seed'
import type { BoardState } from '../src/types'

interface Keadaan {
  dibaca: string[]
  sayaLaporan: string[]
  ikutKegiatan: string[]
  pollingDipilih: Record<string, string>
  notifDibaca: string[]
}

const KOSONG: Keadaan = { dibaca: [], sayaLaporan: [], ikutKegiatan: [], pollingDipilih: {}, notifDibaca: [] }

const TABEL = {
  pengumuman: schema.pengumuman,
  paket: schema.paket,
  laporan: schema.laporanKerusakan,
  barang: schema.barangHilang,
  temuan: schema.barangTemuan,
  kegiatan: schema.kegiatan,
  polling: schema.polling,
  booking: schema.bookingRuang,
  notif: schema.notifikasi,
} as const

type Koleksi = keyof typeof TABEL

async function bacaKoleksi(nama: Koleksi): Promise<Record<string, unknown>[]> {
  const rows = await db.select().from(TABEL[nama]).orderBy(asc(TABEL[nama].urutan))
  return rows.map((r: { data: Record<string, unknown> }) => r.data)
}

async function tulisKoleksi(nama: Koleksi, items: Record<string, unknown>[]) {
  await db.delete(TABEL[nama])
  if (items.length) {
    await db.insert(TABEL[nama]).values(items.map((data, i) => ({ id: String(data.id), data, urutan: i })))
  }
}

async function bacaKeadaan(userId: string): Promise<Keadaan> {
  const rows = await db.select().from(schema.keadaanUser).where(eq(schema.keadaanUser.userId, userId))
  return rows.length ? { ...KOSONG, ...(rows[0].data as Keadaan) } : { ...KOSONG }
}

async function tulisKeadaan(userId: string, k: Keadaan) {
  await db
    .insert(schema.keadaanUser)
    .values({ userId, data: k })
    .onConflictDoUpdate({ target: schema.keadaanUser.userId, set: { data: k, diubahPada: new Date() } })
}

/** Susun BoardState dari database, dengan keadaan per user ditempelkan. */
export async function muatBoard(userId: string): Promise<BoardState> {
  const [pengumuman, paket, laporan, barang, temuan, kegiatan, polling, booking, notif, piketRows, keadaan] =
    await Promise.all([
      bacaKoleksi('pengumuman'),
      bacaKoleksi('paket'),
      bacaKoleksi('laporan'),
      bacaKoleksi('barang'),
      bacaKoleksi('temuan'),
      bacaKoleksi('kegiatan'),
      bacaKoleksi('polling'),
      bacaKoleksi('booking'),
      bacaKoleksi('notif'),
      db.select().from(schema.piket).where(eq(schema.piket.id, 'utama')),
      bacaKeadaan(userId),
    ])
  const piketData = (piketRows[0]?.data ?? { piket: [], piketSelesai: [] }) as {
    piket: BoardState['piket']
    piketSelesai: string[]
  }
  const state = {
    pengumuman,
    paket,
    laporan: laporan.map((l) => ({ ...l, saya: keadaan.sayaLaporan.includes(String(l.id)) })),
    barang,
    temuan,
    kegiatan: kegiatan.map((k) => ({ ...k, ikut: keadaan.ikutKegiatan.includes(String(k.id)) })),
    polling: polling.map((p) => ({ ...p, dipilih: keadaan.pollingDipilih[String(p.id)] })),
    booking: booking.map((b) => ({ ...b, milikku: b.pemilikId === userId })),
    notif: notif.map((n) => ({ ...n, dibaca: keadaan.notifDibaca.includes(String(n.id)) })),
    piket: piketData.piket,
    piketSelesai: piketData.piketSelesai,
    dibaca: keadaan.dibaca,
  }
  return state as unknown as BoardState
}

/** Simpan BoardState hasil aksi: pisahkan keadaan per user dari data bersama. */
export async function simpanBoard(userId: string, s: BoardState) {
  const keadaan: Keadaan = {
    dibaca: s.dibaca,
    sayaLaporan: s.laporan.filter((l) => l.saya).map((l) => l.id),
    ikutKegiatan: s.kegiatan.filter((k) => k.ikut).map((k) => k.id),
    pollingDipilih: Object.fromEntries(s.polling.filter((p) => p.dipilih).map((p) => [p.id, p.dipilih as string])),
    notifDibaca: s.notif.filter((n) => n.dibaca).map((n) => n.id),
  }
  const bersih = {
    pengumuman: s.pengumuman,
    paket: s.paket,
    laporan: s.laporan.map((l) => ({ ...l, saya: false })),
    barang: s.barang,
    temuan: s.temuan,
    kegiatan: s.kegiatan.map((k) => ({ ...k, ikut: false })),
    polling: s.polling.map((p) => ({ ...p, dipilih: undefined })),
    booking: s.booking.map((b) => {
      const lama = b as unknown as Record<string, unknown>
      return { ...b, milikku: false, pemilikId: lama.pemilikId ?? (b.milikku ? userId : undefined) }
    }),
    notif: s.notif.map((n) => ({ ...n, dibaca: false })),
  }
  for (const nama of Object.keys(TABEL) as Koleksi[]) {
    await tulisKoleksi(nama, bersih[nama] as unknown as Record<string, unknown>[])
  }
  await db
    .insert(schema.piket)
    .values({ id: 'utama', data: { piket: s.piket, piketSelesai: s.piketSelesai } })
    .onConflictDoUpdate({
      target: schema.piket.id,
      set: { data: { piket: s.piket, piketSelesai: s.piketSelesai }, diubahPada: new Date() },
    })
  await tulisKeadaan(userId, keadaan)
}

/** Isi data contoh kalau papan masih kosong. */
export async function seedBoardKalauKosong() {
  const ada = await db.select().from(schema.pengumuman).limit(1)
  if (ada.length) return false
  const contoh = buatContoh()
  // Keadaan per user di data contoh tidak ikut: mulai bersih untuk semua akun.
  contoh.dibaca = []
  contoh.laporan = contoh.laporan.map((l) => ({ ...l, saya: false }))
  contoh.kegiatan = contoh.kegiatan.map((k) => ({ ...k, ikut: false }))
  contoh.polling = contoh.polling.map((p) => ({ ...p, dipilih: undefined }))
  contoh.booking = contoh.booking.map((b) => ({ ...b, milikku: false }))
  contoh.notif = contoh.notif.map((n) => ({ ...n, dibaca: false }))
  for (const nama of Object.keys(TABEL) as Koleksi[]) {
    await tulisKoleksi(nama, contoh[nama] as unknown as Record<string, unknown>[])
  }
  await db
    .insert(schema.piket)
    .values({ id: 'utama', data: { piket: contoh.piket, piketSelesai: contoh.piketSelesai } })
    .onConflictDoUpdate({
      target: schema.piket.id,
      set: { data: { piket: contoh.piket, piketSelesai: contoh.piketSelesai }, diubahPada: new Date() },
    })
  return true
}

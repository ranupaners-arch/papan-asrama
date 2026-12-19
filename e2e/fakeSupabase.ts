// Supabase palsu untuk uji alur "asli" di browser. Meniru PostgREST dan GoTrue seperlunya lewat page.route.
// Ini menguji lapisan klien (src/lib/remote.tsx, sesi, layar kelola), BUKAN row level security.
// RLS diuji terpisah di supabase/tests/rls.test.mjs.
import type { Page, Route } from '@playwright/test'

export type PeranUji = 'penghuni' | 'pengelola' | 'pos'
type Baris = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

export const ORIGIN = 'http://127.0.0.1:9'
const A = 'a0000000-0000-4000-8000-000000000001'
const ID: Record<string, string> = {
  salsa: '11111111-0000-4000-8000-000000000001',
  heru: '11111111-0000-4000-8000-000000000002',
  wahyu: '11111111-0000-4000-8000-000000000003',
  raka: '11111111-0000-4000-8000-000000000004',
}
const menit = (n: number) => new Date(Date.now() + n * 60_000).toISOString()
const hari = (n: number) => menit(n * 1440)

function profil(): Baris[] {
  const dasar = { asrama_id: A, aktif: true }
  return [
    { ...dasar, id: ID.salsa, nama: 'Salsa', kamar: '308', lantai: 3, peran: 'penghuni' },
    { ...dasar, id: ID.heru, nama: 'Pak Heru', kamar: null, lantai: 1, peran: 'pengelola' },
    { ...dasar, id: ID.wahyu, nama: 'Pak Wahyu', kamar: null, lantai: 1, peran: 'pos' },
    { ...dasar, id: ID.raka, nama: 'Raka', kamar: '108', lantai: 1, peran: 'penghuni' },
    { ...dasar, aktif: false, id: ID.raka.replace('4', '5'), nama: 'Mantan', kamar: '101', lantai: 1, peran: 'penghuni' },
  ]
}

function dasarData(peran: PeranUji): Record<string, Baris[]> {
  return {
    profil: profil(),
    asrama: [{ id: A, nama: 'Asrama Uji', kode_undangan: 'KENANGA1' }],
    pengumuman: [
      { id: 'p1', asrama_id: A, judul: 'Listrik lantai 1 padam besok', isi: 'Cabut charger sebelum jam 09.00.', kategori: 'penting', penulis: 'Pak Heru', sematkan: true, lantai: [], tenggat: hari(1), kedaluwarsa: hari(2), dari_wa: false, waktu: menit(-120) },
      { id: 'p2', asrama_id: A, judul: 'Kerja bakti bulan lalu', isi: 'Terima kasih sudah ikut.', kategori: 'umum', penulis: 'Pak Heru', sematkan: false, lantai: [], tenggat: null, kedaluwarsa: hari(-5), dari_wa: false, waktu: hari(-8) },
    ],
    sudah_dibaca: [],
    piket: Array.from({ length: 7 }, (_, h) => ({ asrama_id: A, hari: h, tugas: ['Sapu dan pel', 'Buang sampah', 'Dapur', 'Kamar mandi', 'Selasar', 'Kerja bakti', 'Libur'][h], area: 'Lantai 1', nama: h === 2 ? ['Salsa', 'Raka'] : ['Raka'] })),
    piket_selesai: [],
    kegiatan: [{ id: 'k1', asrama_id: A, judul: 'Nonton bareng', deskripsi: 'Bawa camilan.', lokasi: 'Ruang tamu', mulai: hari(2), durasi_menit: 120, penyelenggara: 'Seksi olahraga', kuota: 30 }],
    kegiatan_peserta: [],
    barang: [{ id: 'b1', asrama_id: A, nama: 'Payung lipat hitam', jenis: 'Perlengkapan', ciri: 'Ada tali merah di gagang', lokasi: 'Selasar lantai 3', waktu_hilang: hari(-1), dilaporkan: hari(-1), pelapor_id: ID.salsa, pelapor: 'Salsa', kontak: 'Kamar 308', status: 'dicari', foto_path: null }],
    paket:
      peran === 'penghuni'
        ? [{ id: 'k-s', asrama_id: A, penerima_id: ID.salsa, penerima: 'Salsa', kamar: '308', kurir: 'Shopee Express', resi: 'SPX1', rak: 'B3', kode: 'B3-4821', tiba: hari(-1), batas: hari(6), status: 'menunggu' }]
        : [
            { id: 'k-s', asrama_id: A, penerima_id: ID.salsa, penerima: 'Salsa', kamar: '308', kurir: 'Shopee Express', resi: 'SPX1', rak: 'B3', kode: 'B3-4821', tiba: hari(-1), batas: hari(6), status: 'menunggu' },
            { id: 'k-r', asrama_id: A, penerima_id: ID.raka, penerima: 'Raka', kamar: '108', kurir: 'JNE', resi: 'JNE1', rak: 'A1', kode: 'A1-1111', tiba: hari(-2), batas: hari(5), status: 'menunggu' },
          ],
    laporan: [{ id: 'l1', asrama_id: A, judul: 'Air tidak mengalir di kamar mandi lantai 3', lokasi: 'Kamar mandi lantai 3', lantai: 3, kategori: 'air', urgensi: 'tinggi', deskripsi: 'Sejak pagi.', status: 'baru', pelapor_id: ID.raka, pelapor: 'Raka', waktu: menit(-300) }],
    laporan_riwayat: [{ id: 'r1', laporan_id: 'l1', status: 'baru', waktu: menit(-300), catatan: null }],
    laporan_terdampak: [],
    booking: [],
    polling: [],
    polling_opsi: [],
    suara: [],
    temuan: [{ id: 't1', asrama_id: A, nama: 'Dompet cokelat', jenis: 'Dompet dan kartu', ciri: 'Kulit cokelat', lokasi_temu: 'Dapur', lokasi_simpan: 'Pos satpam, rak temuan', waktu_temu: menit(-200), penemu: 'Pak Wahyu, petugas pos', status: 'disimpan', percobaan: 0, foto_path: null }],
    temuan_rahasia: peran === 'pos' ? [{ temuan_id: 't1', ciri_rahasia: 'stiker kucing' }] : [],
    notifikasi: [{ id: 'n1', asrama_id: A, untuk_profil: null, untuk_peran: [peran], lantai: [], jenis: 'pengumuman', judul: 'Pengumuman penting', isi: 'Listrik lantai 1 padam besok', tab: 'pengumuman', target_id: 'p1', waktu: menit(-100) }],
    notifikasi_dibaca: [],
    langganan_push: [],
  }
}

export interface Catatan {
  metode: string
  tabel: string
  filter: Record<string, string>
  isi?: unknown
}

export interface Fake {
  db: Record<string, Baris[]>
  log: Catatan[]
  /** Daftar panggilan (metode, tabel) yang cocok. */
  dipanggil: (metode: string, tabel: string) => Catatan[]
}

export interface Opsi {
  peran: PeranUji
  /** Profil milik sesi. Bawaan: akun sesuai peran. */
  aktif?: boolean
  tanpaAsrama?: boolean
  hasilGabung?: string | null
}

const tokenAkses = () => {
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b({ alg: 'HS256', typ: 'JWT' })}.${b({ sub: 'x', role: 'authenticated', exp: 4_000_000_000 })}.tanda`
}

export async function pasangFake(page: Page, opsi: Opsi): Promise<Fake> {
  const db = dasarData(opsi.peran)
  const idSaya = { penghuni: ID.salsa, pengelola: ID.heru, pos: ID.wahyu }[opsi.peran]
  const saya = db.profil.find((p) => p.id === idSaya)!
  if (opsi.aktif === false) saya.aktif = false
  if (opsi.tanpaAsrama) {
    saya.asrama_id = null
    saya.aktif = false
  }
  const log: Catatan[] = []
  const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*', 'access-control-expose-headers': '*' }
  const ok = (route: Route, status: number, body?: unknown) =>
    route.fulfill({ status, headers: { ...cors, 'content-type': 'application/json' }, body: body === undefined ? '' : JSON.stringify(body) })

  await page.addInitScript(
    ([kunci, sesi]) => localStorage.setItem(kunci, sesi),
    [
      'sb-127-auth-token',
      JSON.stringify({
        access_token: tokenAkses(), refresh_token: 'r', token_type: 'bearer', expires_in: 3600, expires_at: 4_000_000_000,
        user: { id: idSaya, aud: 'authenticated', role: 'authenticated', email: `${opsi.peran}@uji.id`, app_metadata: {}, user_metadata: {}, created_at: new Date().toISOString() },
      }),
    ],
  )

  const cocok = (r: Baris, f: Record<string, string>) =>
    Object.entries(f).every(([k, v]) => (v.startsWith('eq.') ? String(r[k]) === v.slice(3) : true))

  await page.route(`${ORIGIN}/**`, async (route) => {
    const req = route.request()
    const url = new URL(req.url())
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors })
    const bagian = url.pathname.split('/').filter(Boolean)
    if (bagian[0] === 'auth') return ok(route, 200, { id: idSaya })
    if (bagian[0] !== 'rest') return ok(route, 404, { message: 'tidak ada' })

    const nama = bagian[2]
    const filter: Record<string, string> = {}
    url.searchParams.forEach((v, k) => {
      if (!['select', 'order', 'limit', 'on_conflict', 'columns'].includes(k)) filter[k] = v
    })
    let isi: any = undefined // eslint-disable-line @typescript-eslint/no-explicit-any
    try {
      isi = req.postData() ? JSON.parse(req.postData()!) : undefined
    } catch {
      isi = undefined
    }

    if (bagian[1] === 'v1' && nama === 'rpc') {
      const fn = bagian[3]
      log.push({ metode: 'RPC', tabel: fn, filter: {}, isi })
      const hitung = (tabel: string, kunci: string) => {
        const m = new Map<string, number>()
        for (const r of db[tabel]) m.set(r[kunci], (m.get(r[kunci]) ?? 0) + 1)
        return [...m].map(([k, jumlah]) => ({ [kunci]: k, jumlah }))
      }
      switch (fn) {
        case 'jumlah_baca': return ok(route, 200, hitung('sudah_dibaca', 'pengumuman_id'))
        case 'jumlah_terdampak': return ok(route, 200, hitung('laporan_terdampak', 'laporan_id'))
        case 'jumlah_peserta': return ok(route, 200, hitung('kegiatan_peserta', 'kegiatan_id'))
        case 'hasil_suara': return ok(route, 200, [])
        case 'jumlah_per_lantai': return ok(route, 200, [{ lantai: 1, jumlah: 16 }, { lantai: 3, jumlah: 16 }])
        case 'kode_undangan_saya': return ok(route, 200, 'KENANGA1')
        case 'putar_kode_undangan': return ok(route, 200, 'BARU1234')
        case 'gabung_asrama': return ok(route, 200, opsi.hasilGabung ?? 'Kode undangan tidak dikenal')
        case 'ubah_penghuni': {
          const p = db.profil.find((x) => x.id === isi.p_id)
          if (p) Object.assign(p, { aktif: isi.p_aktif, peran: isi.p_peran, kamar: isi.p_kamar, lantai: isi.p_lantai })
          return ok(route, 200, null)
        }
        case 'ubah_status_laporan': {
          const l = db.laporan.find((x) => x.id === isi.p_id)
          if (l) {
            l.status = isi.p_status
            db.laporan_riwayat.push({ id: `r${db.laporan_riwayat.length + 1}`, laporan_id: l.id, status: isi.p_status, waktu: new Date().toISOString(), catatan: isi.p_catatan })
          }
          return ok(route, 200, null)
        }
        default: return ok(route, 200, null)
      }
    }

    const tabel = db[nama]
    if (!tabel) return ok(route, 404, { code: '42P01', message: `tabel ${nama} tidak ada di fake` })
    const metode = req.method()
    log.push({ metode, tabel: nama, filter, isi })

    if (metode === 'GET' || metode === 'HEAD') {
      let hasil = tabel.filter((r) => cocok(r, filter))
      if (nama === 'profil' && opsi.peran === 'penghuni') hasil = hasil.filter((r) => r.id === idSaya)
      if ((req.headers()['accept'] ?? '').includes('vnd.pgrst.object')) {
        if (!hasil.length) return ok(route, 406, { code: 'PGRST116', details: 'The result contains 0 rows', message: 'JSON object requested, multiple (or no) rows returned' })
        return ok(route, 200, hasil[0])
      }
      return ok(route, 200, hasil)
    }
    if (metode === 'POST') {
      if (nama === 'piket' && (req.headers()['prefer'] ?? '').includes('merge-duplicates')) {
        const i = tabel.findIndex((x) => x.hari === isi.hari)
        if (i >= 0) tabel[i] = { ...tabel[i], ...isi }
        else tabel.push(isi)
        return ok(route, 201)
      }
      const baru = (Array.isArray(isi) ? isi : [isi]).map((r: Baris, i: number) => ({ id: `baru-${nama}-${tabel.length + i + 1}`, asrama_id: A, ...r }))
      for (const r of baru) {
        const dup = nama === 'sudah_dibaca' && tabel.some((x) => x.pengumuman_id === r.pengumuman_id && x.profil_id === idSaya)
        if (!dup) tabel.push({ profil_id: idSaya, ...r })
      }
      return ok(route, 201, (req.headers()['prefer'] ?? '').includes('return=representation') ? (Array.isArray(isi) ? baru : baru[0]) : undefined)
    }
    if (metode === 'PATCH') {
      for (const r of tabel.filter((x) => cocok(x, filter))) Object.assign(r, isi)
      return ok(route, 204)
    }
    if (metode === 'DELETE') {
      db[nama] = tabel.filter((x) => !cocok(x, filter))
      return ok(route, 204)
    }
    return ok(route, 405, {})
  })

  return {
    db,
    log,
    dipanggil: (m, t) => log.filter((c) => c.metode === m && c.tabel === t),
  }
}

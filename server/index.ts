import { serve } from '@hono/node-server'
import { serveStatic } from '@hono/node-server/serve-static'
import { Hono } from 'hono'
import { eq } from 'drizzle-orm'
import { auth, type Role } from './auth'
import { db, schema, pakaiPglite } from './db'
import { muatBoard, simpanBoard, seedBoardKalauKosong } from './board'
import { terapkanAksi, type Aksi } from '../src/lib/reducer'

const app = new Hono()

app.on(['POST', 'GET'], '/api/auth/*', (c) => auth.handler(c.req.raw))

async function sesi(c: { req: { raw: Request } }) {
  const s = await auth.api.getSession({ headers: c.req.raw.headers })
  if (!s) return null
  return { id: s.user.id, nama: s.user.name, email: s.user.email, role: ((s.user as { role?: string }).role || 'penghuni') as Role }
}

/** Role yang boleh menjalankan tiap aksi. Diperiksa di server, bukan cuma tombol disembunyikan. */
const IZIN: Record<string, Role[]> = {
  'pengumuman/tambah': ['pengelola'],
  'pengumuman/hapus': ['pengelola'],
  'pengumuman/sematkan': ['pengelola'],
  'pengumuman/dibaca': ['penghuni', 'pengelola', 'pos'],
  'piket/tukar': ['penghuni', 'pengelola'],
  'piket/selesai': ['penghuni', 'pengelola'],
  'kegiatan/ikut': ['penghuni'],
  'barang/tambah': ['penghuni', 'pengelola', 'pos'],
  'barang/status': ['penghuni', 'pengelola'],
  'barang/hapus': ['pengelola'],
  'paket/tambah': ['pos', 'pengelola'],
  'paket/ambil': ['pos', 'pengelola'],
  'laporan/tambah': ['penghuni', 'pengelola'],
  'laporan/sama': ['penghuni'],
  'laporan/status': ['pengelola'],
  'booking/tambah': ['penghuni', 'pengelola'],
  'booking/batal': ['penghuni', 'pengelola'],
  'polling/pilih': ['penghuni'],
  'temuan/tambah': ['pos', 'pengelola'],
  'temuan/klaim': ['penghuni'],
  'temuan/serahkan': ['pos', 'pengelola'],
  'notif/baca': ['penghuni', 'pengelola', 'pos'],
  'notif/semua': ['penghuni', 'pengelola', 'pos'],
  reset: ['pengelola'],
}

app.get('/api/board', async (c) => {
  const u = await sesi(c)
  if (!u) return c.json({ error: 'belum login' }, 401)
  return c.json({ user: u, board: await muatBoard(u.id) })
})

app.post('/api/aksi', async (c) => {
  const u = await sesi(c)
  if (!u) return c.json({ error: 'belum login' }, 401)
  const aksi = (await c.req.json()) as Aksi
  const boleh = IZIN[aksi.type]
  if (!boleh) return c.json({ error: `aksi tidak dikenal: ${aksi.type}` }, 400)
  if (!boleh.includes(u.role)) {
    return c.json({ error: `role ${u.role} tidak boleh ${aksi.type}` }, 403)
  }
  const sebelum = await muatBoard(u.id)
  if (aksi.type === 'booking/batal' && u.role !== 'pengelola') {
    const b = sebelum.booking.find((x) => x.id === aksi.id)
    if (b && !b.milikku) return c.json({ error: 'booking orang lain tidak bisa dibatalkan' }, 403)
  }
  const sesudah = terapkanAksi(sebelum, aksi)
  await simpanBoard(u.id, sesudah)
  return c.json({ ok: true, board: await muatBoard(u.id) })
})

/** Hanya pengelola yang bisa melihat daftar user dan mengubah role orang lain. */
app.get('/api/admin/users', async (c) => {
  const u = await sesi(c)
  if (!u || u.role !== 'pengelola') return c.json({ error: 'khusus pengelola' }, 403)
  const rows = await db
    .select({ id: schema.user.id, name: schema.user.name, email: schema.user.email, role: schema.user.role })
    .from(schema.user)
  return c.json({ users: rows })
})

app.patch('/api/admin/users/:id/role', async (c) => {
  const u = await sesi(c)
  if (!u || u.role !== 'pengelola') return c.json({ error: 'khusus pengelola' }, 403)
  const { role } = (await c.req.json()) as { role: Role }
  if (!['penghuni', 'pengelola', 'pos'].includes(role)) return c.json({ error: 'role tidak valid' }, 400)
  await db.update(schema.user).set({ role, updatedAt: new Date() }).where(eq(schema.user.id, c.req.param('id')))
  return c.json({ ok: true })
})

// Build Vite dilayani server yang sama di produksi.
app.use('/*', serveStatic({ root: './dist' }))
app.get('*', serveStatic({ path: './dist/index.html' }))

const port = Number(process.env.PORT || 8787)
seedBoardKalauKosong()
  .then((diisi) => {
    console.log(`Papan Asrama server di http://localhost:${port} (${pakaiPglite ? 'PGlite lokal' : 'Postgres'}${diisi ? ', data contoh diisi' : ''})`)
    serve({ fetch: app.fetch, port })
  })
  .catch((e) => {
    console.error('Gagal start. Sudah menjalankan migrasi? npm run db:migrate', e)
    process.exit(1)
  })

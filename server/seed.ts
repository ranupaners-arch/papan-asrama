import { eq } from 'drizzle-orm'
import { auth, type Role } from './auth'
import { db, schema } from './db'
import { seedBoardKalauKosong } from './board'

/**
 * Akun demo. Password demo saja, ganti atau hapus sebelum dipakai beneran.
 * Bisa dioverride lewat env SEED_PASSWORD.
 */
const PASSWORD = process.env.SEED_PASSWORD || 'papan-demo-123'

const AKUN: { name: string; email: string; role: Role }[] = [
  { name: 'Salsa Nuraini', email: 'salsa@asrama.local', role: 'penghuni' },
  { name: 'Pak Heru', email: 'heru@asrama.local', role: 'pengelola' },
  { name: 'Pak Wahyu', email: 'wahyu@asrama.local', role: 'pos' },
]

for (const a of AKUN) {
  const ada = await db.select().from(schema.user).where(eq(schema.user.email, a.email))
  if (!ada.length) {
    await auth.api.signUpEmail({ body: { name: a.name, email: a.email, password: PASSWORD } })
  }
  await db.update(schema.user).set({ role: a.role }).where(eq(schema.user.email, a.email))
  console.log(`akun demo: ${a.email} (${a.role})`)
}

const diisi = await seedBoardKalauKosong()
console.log(diisi ? 'Data contoh papan diisi.' : 'Data papan sudah ada, tidak ditimpa.')
process.exit(0)

import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator'
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator'
import { db, pakaiPglite } from './db'

const jalan = pakaiPglite ? migratePglite : migratePg
await jalan(db, { migrationsFolder: './drizzle' })
console.log(`Migrasi selesai (${pakaiPglite ? 'PGlite lokal' : 'Postgres'}).`)
process.exit(0)

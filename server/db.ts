import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres'
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite'
import { PGlite } from '@electric-sql/pglite'
import pg from 'pg'
import * as schema from './schema'

/**
 * DATABASE_URL terisi -> Postgres beneran (docker compose / server).
 * Kosong -> PGlite lokal di .pglite, cukup buat coba-coba dan pengujian
 * tanpa Docker. Skema dan query-nya sama persis.
 */
const url = process.env.DATABASE_URL

export const pakaiPglite = !url

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export const db: any = url
  ? drizzlePg(new pg.Pool({ connectionString: url }), { schema })
  : drizzlePglite(new PGlite(process.env.PGLITE_DIR || '.pglite'), { schema })

export { schema }

import { betterAuth } from 'better-auth'
import { drizzleAdapter } from 'better-auth/adapters/drizzle'
import { db, schema } from './db'

export type Role = 'penghuni' | 'pengelola' | 'pos'

export const auth = betterAuth({
  database: drizzleAdapter(db, {
    provider: 'pg',
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  emailAndPassword: { enabled: true },
  user: {
    additionalFields: {
      role: {
        type: 'string',
        required: false,
        defaultValue: 'penghuni',
        // User tidak bisa mengisi role sendiri saat daftar.
        input: false,
      },
    },
  },
  secret: process.env.BETTER_AUTH_SECRET || 'rahasia-lokal-ganti-di-env-1234567890',
  baseURL: process.env.BETTER_AUTH_URL || 'http://localhost:8787',
  trustedOrigins: ['http://localhost:5173', 'http://localhost:8787'],
})

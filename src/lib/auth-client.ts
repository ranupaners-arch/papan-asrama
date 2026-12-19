import { createAuthClient } from 'better-auth/react'
import type { Peran } from '../types'

export const authClient = createAuthClient({
  baseURL: window.location.origin,
})

export interface Pengguna {
  id: string
  nama: string
  email: string
  role: Peran
}

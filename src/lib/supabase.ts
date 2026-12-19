import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL?.trim()
const kunci = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim()

/**
 * Klien Supabase. Null bila URL dan kunci anon belum diisi, dan aplikasi berjalan sebagai demo
 * (data contoh di browser). Kunci anon memang publik, keamanan data dijaga row level security.
 * Jangan pernah memasang kunci service_role di sini.
 */
export const supabase = url && kunci ? createClient(url, kunci) : null

/** True bila aplikasi tersambung ke Supabase: login, peran dari profil, data bersama. */
export const MODE_ASLI = supabase !== null

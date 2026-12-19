import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import type { Peran } from '../types'
import { ASRAMA, SEMUA_PENGHUNI, isiKonfigurasi } from './asrama'
import { usePeran } from './hooks'
import { MODE_ASLI, supabase } from './supabase'

export interface Profil {
  id: string
  nama: string
  kamar: string | null
  lantai: number | null
  peran: Peran
  aktif: boolean
  asramaId: string | null
}

export type StatusSesi = 'memuat' | 'keluar' | 'gabung' | 'nonaktif' | 'galat' | 'siap'

interface Sesi {
  mode: 'demo' | 'asli'
  status: StatusSesi
  peran: Peran
  /** Pengalih peran hanya ada di mode demo. Di mode asli peran berasal dari profil dan RLS. */
  bolehGantiPeran: boolean
  setPeran: (p: Peran) => void
  profil: Profil | null
  email: string | null
  pesanGalat: string | null
  keluar: () => Promise<void>
  muatUlangProfil: () => Promise<void>
}

const SesiContext = createContext<Sesi | null>(null)

export function useSesi(): Sesi {
  const c = useContext(SesiContext)
  if (!c) throw new Error('useSesi harus di dalam SesiProvider')
  return c
}

function dariBaris(r: Record<string, unknown>): Profil {
  return {
    id: String(r.id),
    nama: String(r.nama ?? ''),
    kamar: (r.kamar as string | null) ?? null,
    lantai: (r.lantai as number | null) ?? null,
    peran: r.peran === 'pengelola' || r.peran === 'pos' ? r.peran : 'penghuni',
    aktif: Boolean(r.aktif),
    asramaId: (r.asrama_id as string | null) ?? null,
  }
}

function SesiDemo({ children }: { children: ReactNode }) {
  const [peran, setPeran] = usePeran()
  const nilai = useMemo<Sesi>(
    () => ({
      mode: 'demo',
      status: 'siap',
      peran,
      bolehGantiPeran: true,
      setPeran,
      profil: null,
      email: null,
      pesanGalat: null,
      keluar: async () => {},
      muatUlangProfil: async () => {},
    }),
    [peran, setPeran],
  )
  return <SesiContext.Provider value={nilai}>{children}</SesiContext.Provider>
}

function SesiAsli({ children }: { children: ReactNode }) {
  const klien = supabase!
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [profil, setProfil] = useState<Profil | null>(null)
  const [siapKonfigurasi, setSiapKonfigurasi] = useState(false)
  const [muatProfil, setMuatProfil] = useState(false)
  const [galat, setGalat] = useState<string | null>(null)
  const uid = session?.user.id ?? null

  // Callback auth hanya menyimpan sesi. Pekerjaan lain dilakukan di efek di bawah.
  useEffect(() => {
    klien.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = klien.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [klien])

  const muatUlangProfil = useCallback(async () => {
    if (!uid) return
    let r = await klien.from('profil').select('id, nama, kamar, lantai, peran, aktif, asrama_id').eq('id', uid).maybeSingle()
    // Profil dibuat trigger sesaat setelah akun baru. Coba sekali lagi bila belum ada.
    if (!r.error && !r.data) {
      await new Promise((s) => setTimeout(s, 700))
      r = await klien.from('profil').select('id, nama, kamar, lantai, peran, aktif, asrama_id').eq('id', uid).maybeSingle()
    }
    if (r.error || !r.data) {
      setGalat(r.error?.message ?? 'Profil tidak ditemukan')
      setProfil(null)
      return
    }
    const p = dariBaris(r.data)
    if (p.aktif && p.asramaId) {
      const [jml, daftar, asrama] = await Promise.all([
        klien.rpc('jumlah_per_lantai'),
        // RLS: hanya pengelola dan pos yang mendapat daftar. Penghuni hanya menerima barisnya sendiri.
        p.peran === 'penghuni' ? Promise.resolve({ data: [] }) : klien.from('profil').select('id, nama, kamar, lantai').eq('peran', 'penghuni').eq('aktif', true),
        klien.from('asrama').select('nama').eq('id', p.asramaId).maybeSingle(),
      ])
      if (asrama.data?.nama) {
        ASRAMA.nama = String(asrama.data.nama)
        document.title = `Papan ${ASRAMA.nama}`
      }
      const perLantai: Record<number, number> = {}
      for (const x of (jml.data ?? []) as { lantai: number; jumlah: number | string }[]) perLantai[x.lantai] = Number(x.jumlah)
      const orang = ((daftar.data ?? []) as { id: string; nama: string; kamar: string | null; lantai: number | null }[])
      isiKonfigurasi(
        { nama: p.nama, lengkap: p.nama, kamar: p.kamar ?? '', lantai: p.lantai ?? 1 },
        perLantai,
        orang.map((x) => ({ id: x.id, nama: x.nama, kamar: x.kamar ?? '', lantai: x.lantai ?? 1 })),
      )
    }
    setGalat(null)
    setProfil(p)
  }, [klien, uid])

  useEffect(() => {
    setSiapKonfigurasi(false)
    if (!uid) {
      setProfil(null)
      setMuatProfil(false)
      SEMUA_PENGHUNI.splice(0, SEMUA_PENGHUNI.length)
      return
    }
    setMuatProfil(true)
    muatUlangProfil().finally(() => {
      setMuatProfil(false)
      setSiapKonfigurasi(true)
    })
  }, [uid, muatUlangProfil])

  // Peran bisa diubah pengelola dari database. Muat ulang saat tab kembali aktif.
  useEffect(() => {
    if (!uid) return
    const f = () => document.visibilityState === 'visible' && muatUlangProfil()
    document.addEventListener('visibilitychange', f)
    return () => document.removeEventListener('visibilitychange', f)
  }, [uid, muatUlangProfil])

  const status: StatusSesi =
    session === undefined || muatProfil || (uid && !siapKonfigurasi)
      ? 'memuat'
      : !session
        ? 'keluar'
        : galat
          ? 'galat'
          : !profil?.asramaId
            ? 'gabung'
            : !profil.aktif
              ? 'nonaktif'
              : 'siap'

  const nilai = useMemo<Sesi>(
    () => ({
      mode: 'asli',
      status,
      peran: profil?.peran ?? 'penghuni',
      bolehGantiPeran: false,
      setPeran: () => {},
      profil,
      email: session?.user.email ?? null,
      pesanGalat: galat,
      keluar: async () => {
        await klien.auth.signOut()
      },
      muatUlangProfil,
    }),
    [status, profil, session, galat, klien, muatUlangProfil],
  )
  return <SesiContext.Provider value={nilai}>{children}</SesiContext.Provider>
}

export function SesiProvider({ children }: { children: ReactNode }) {
  return MODE_ASLI ? <SesiAsli>{children}</SesiAsli> : <SesiDemo>{children}</SesiDemo>
}


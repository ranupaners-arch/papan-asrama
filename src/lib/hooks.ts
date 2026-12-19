import { useCallback, useEffect, useState } from 'react'
import type { Peran } from '../types'

export function useNow(intervalMs = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), intervalMs)
    return () => window.clearInterval(id)
  }, [intervalMs])
  return now
}

function bacaTersimpan(kunci: string): string | null {
  try {
    return localStorage.getItem(kunci)
  } catch {
    return null
  }
}

function simpan(kunci: string, nilai: string) {
  try {
    localStorage.setItem(kunci, nilai)
  } catch {
    // diabaikan, preferensi hanya tidak tersimpan
  }
}

export type Tema = 'terang' | 'gelap'

export function useTema(): [Tema, () => void] {
  const [tema, setTema] = useState<Tema>(() =>
    document.documentElement.dataset.tema === 'gelap' ? 'gelap' : 'terang',
  )
  useEffect(() => {
    document.documentElement.dataset.tema = tema
    simpan('papan-asrama:tema', tema)
  }, [tema])
  const balik = useCallback(() => setTema((t) => (t === 'gelap' ? 'terang' : 'gelap')), [])
  return [tema, balik]
}

export function usePeran(): [Peran, (p: Peran) => void] {
  const [peran, setPeran] = useState<Peran>(() => {
    const t = bacaTersimpan('papan-asrama:peran')
    return t === 'pengelola' || t === 'pos' ? t : 'penghuni'
  })
  const ubah = useCallback((p: Peran) => {
    setPeran(p)
    simpan('papan-asrama:peran', p)
  }, [])
  return [peran, ubah]
}

export function useMediaQuery(q: string): boolean {
  const [cocok, setCocok] = useState(() => window.matchMedia(q).matches)
  useEffect(() => {
    const m = window.matchMedia(q)
    const f = () => setCocok(m.matches)
    m.addEventListener('change', f)
    return () => m.removeEventListener('change', f)
  }, [q])
  return cocok
}

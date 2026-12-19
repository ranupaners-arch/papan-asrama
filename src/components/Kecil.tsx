import { useEffect, useRef, useState, type ReactNode } from 'react'
import { hitungMundur } from '../lib/time'
import { useNow } from '../lib/hooks'
import { IconInbox } from './Icons'

/** Angka yang berganti dengan fade dan geser halus (transitions-dev: number subtle change). */
export function AngkaHalus({ nilai }: { nilai: number | string }) {
  const [lama, setLama] = useState<{ n: number | string; arah: 1 | -1 } | null>(null)
  const sebelum = useRef(nilai)

  useEffect(() => {
    if (sebelum.current === nilai) return
    const arah: 1 | -1 = typeof nilai === 'number' && typeof sebelum.current === 'number' && nilai < sebelum.current ? -1 : 1
    setLama({ n: sebelum.current, arah })
    sebelum.current = nilai
    const t = window.setTimeout(() => setLama(null), 460)
    return () => window.clearTimeout(t)
  }, [nilai])

  return (
    <span
      className={`t-subtle-number${lama ? ' is-animating' : ''}`}
      style={{ ['--subtle-dir' as string]: lama?.arah ?? 1 }}
    >
      <span className="t-subtle-slot">
        <span className="t-subtle-new">{nilai}</span>
        {lama && (
          <span className="t-subtle-old" aria-hidden="true">
            {lama.n}
          </span>
        )}
      </span>
    </span>
  )
}

export function Hitungan({ mulai, durasiMenit, pendek }: { mulai: number; durasiMenit: number; pendek?: boolean }) {
  const now = useNow(1000)
  const h = hitungMundur(mulai, durasiMenit, now)
  return <>{pendek ? h.pendek : h.teks}</>
}

export function Sorot({ teks, kata }: { teks: string; kata: string }) {
  const q = kata.trim()
  if (!q) return <>{teks}</>
  const i = teks.toLowerCase().indexOf(q.toLowerCase())
  if (i < 0) return <>{teks}</>
  return (
    <>
      {teks.slice(0, i)}
      <mark>{teks.slice(i, i + q.length)}</mark>
      {teks.slice(i + q.length)}
    </>
  )
}

const WARNA_AVATAR = ['#0f6b57', '#0e7490', '#b45309', '#be185d', '#047857', '#8a4b2a', '#b91c1c', '#0369a1']

export function Avatar({ nama, ukuran = 28 }: { nama: string; ukuran?: number }) {
  let h = 0
  for (const c of nama) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return (
    <span
      className="avatar"
      style={{ width: ukuran, height: ukuran, fontSize: ukuran * 0.42, background: WARNA_AVATAR[h % WARNA_AVATAR.length] }}
      aria-hidden="true"
    >
      {nama.trim().charAt(0).toUpperCase()}
    </span>
  )
}

export function KeadaanKosong({
  judul,
  isi,
  aksi,
  ikon,
}: {
  judul: string
  isi: string
  aksi?: ReactNode
  ikon?: ReactNode
}) {
  return (
    <div className="kosong">
      <div className="kosong-ikon rise" style={{ ['--i' as string]: 0 }}>{ikon ?? <IconInbox size={26} />}</div>
      <h3 className="kosong-judul rise" style={{ ['--i' as string]: 1 }}>{judul}</h3>
      <p className="kosong-isi rise" style={{ ['--i' as string]: 2 }}>{isi}</p>
      {aksi && <div className="kosong-aksi rise" style={{ ['--i' as string]: 3 }}>{aksi}</div>}
    </div>
  )
}

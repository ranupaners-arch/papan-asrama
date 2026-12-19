import type { ReactNode } from 'react'
import type { JenisBarang, KategoriInfo, StatusBarang } from '../types'
import { CentangSukses, IconDompet, IconJam, IconKotak, IconKunci, IconLaptop, IconBaju, IconTas, IconMegafon, IconPeringatan, IconBintang } from './Icons'

export const KATEGORI: Record<KategoriInfo, { label: string; ikon: ReactNode }> = {
  penting: { label: 'Penting', ikon: <IconPeringatan size={13} /> },
  fasilitas: { label: 'Fasilitas', ikon: <IconBintang size={13} /> },
  keuangan: { label: 'Keuangan', ikon: <IconDompet size={13} /> },
  umum: { label: 'Umum', ikon: <IconMegafon size={13} /> },
}

export function KategoriBadge({ kategori }: { kategori: KategoriInfo }) {
  const k = KATEGORI[kategori]
  return (
    <span className={`badge badge--${kategori}`}>
      {k.ikon}
      {k.label}
    </span>
  )
}

export function StatusBadge({ status }: { status: StatusBarang }) {
  // key memaksa animasi centang diputar ulang setiap status berubah.
  return status === 'ketemu' ? (
    <span className="badge badge--ketemu" key="ketemu">
      <CentangSukses size={13} />
      Sudah ketemu
    </span>
  ) : (
    <span className="badge badge--dicari" key="dicari">
      <span className="denyut" aria-hidden="true" />
      Masih dicari
    </span>
  )
}

export const JENIS_BARANG: JenisBarang[] = ['Elektronik', 'Dompet dan kartu', 'Kunci', 'Pakaian', 'Perlengkapan', 'Lainnya']

export function ikonJenis(j: JenisBarang, size = 20): ReactNode {
  switch (j) {
    case 'Elektronik':
      return <IconLaptop size={size} />
    case 'Dompet dan kartu':
      return <IconDompet size={size} />
    case 'Kunci':
      return <IconKunci size={size} />
    case 'Pakaian':
      return <IconBaju size={size} />
    case 'Perlengkapan':
      return <IconTas size={size} />
    default:
      return <IconKotak size={size} />
  }
}

export function MetaJam({ children }: { children: ReactNode }) {
  return (
    <span className="meta">
      <IconJam size={14} />
      {children}
    </span>
  )
}

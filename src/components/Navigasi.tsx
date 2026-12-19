import { useState, type ReactNode } from 'react'
import { ASRAMA } from '../lib/asrama'
import { IconAsrama, IconTitik } from './Icons'
import { Modal } from './Modal'

export interface NavItem<T extends string> {
  id: T
  label: string
  ikon: ReactNode
  jumlah?: number
}

interface Props<T extends string> {
  items: NavItem<T>[]
  aktif: T
  onPilih: (id: T) => void
}

/** Navigasi utama di layar lebar: kolom di samping kiri. */
export function NavSisi<T extends string>({ items, aktif, onPilih }: Props<T>) {
  return (
    <nav className="nav-sisi" aria-label="Bagian papan">
      <ul>
        {items.map((t) => (
          <li key={t.id}>
            <button type="button" className="nav-sisi-btn" aria-current={t.id === aktif ? 'page' : undefined} onClick={() => onPilih(t.id)}>
              <span className="nav-sisi-ikon">{t.ikon}</span>
              <span className="nav-sisi-label">{t.label}</span>
              {t.jumlah !== undefined && t.jumlah > 0 && (
                <span className="nav-jumlah">
                  {t.jumlah}
                  <span className="sr-only"> perlu perhatian</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </nav>
  )
}

/** Navigasi di HP: lima tombol di bawah layar. Sisanya lewat "Lainnya". */
export function NavBawah<T extends string>({ utama, lainnya, aktif, onPilih }: { utama: NavItem<T>[]; lainnya: NavItem<T>[]; aktif: T; onPilih: (id: T) => void }) {
  const [buka, setBuka] = useState(false)
  const diLainnya = lainnya.some((t) => t.id === aktif)
  const jumlahLain = lainnya.reduce((n, t) => n + (t.jumlah ?? 0), 0)
  return (
    <>
      <nav className="nav-bawah" aria-label="Bagian papan">
        <ul>
          {utama.map((t) => (
            <li key={t.id}>
              <button type="button" className="nav-bawah-btn" aria-current={t.id === aktif ? 'page' : undefined} onClick={() => onPilih(t.id)}>
                <span className="nav-bawah-ikon">
                  {t.ikon}
                  {t.jumlah !== undefined && t.jumlah > 0 && <span className="nav-jumlah nav-jumlah--sudut">{t.jumlah}</span>}
                </span>
                <span className="nav-bawah-label">{t.label}</span>
              </button>
            </li>
          ))}
          <li>
            <button type="button" className="nav-bawah-btn" aria-haspopup="dialog" aria-current={diLainnya ? 'page' : undefined} onClick={() => setBuka(true)}>
              <span className="nav-bawah-ikon">
                <IconTitik size={20} />
                {jumlahLain > 0 && <span className="nav-jumlah nav-jumlah--sudut">{jumlahLain}</span>}
              </span>
              <span className="nav-bawah-label">Lainnya</span>
            </button>
          </li>
        </ul>
      </nav>
      <Modal open={buka} onClose={() => setBuka(false)} title="Bagian lainnya" size="sm">
        <ul className="menu-lain">
          {lainnya.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                className="menu-lain-btn"
                aria-current={t.id === aktif ? 'page' : undefined}
                onClick={() => {
                  setBuka(false)
                  onPilih(t.id)
                }}
              >
                <span className="nav-sisi-ikon">{t.ikon}</span>
                <span className="nav-sisi-label">{t.label}</span>
                {t.jumlah !== undefined && t.jumlah > 0 && <span className="nav-jumlah">{t.jumlah}</span>}
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  )
}

export function Merek({ kecil }: { kecil?: boolean }) {
  return (
    <div className={`merek${kecil ? ' merek--kecil' : ''}`}>
      <span className="merek-logo">
        <IconAsrama size={kecil ? 18 : 22} />
      </span>
      <span className="merek-teks">
        <strong>Papan Asrama</strong>
        <span>{ASRAMA.nama}</span>
      </span>
    </div>
  )
}

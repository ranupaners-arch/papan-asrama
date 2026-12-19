import type { Peran } from '../types'
import { NAMA_PERAN } from '../lib/asrama'
import { IconOrang, IconPaket, IconPerisai } from './Icons'

const IKON = { penghuni: IconOrang, pengelola: IconPerisai, pos: IconPaket }
const URUTAN: Peran[] = ['penghuni', 'pengelola', 'pos']

/** Pengalih peran untuk demo. Bukan login: tiap peran hanya melihat aksi yang relevan. */
export function PeranSwitch({ peran, onUbah }: { peran: Peran; onUbah: (p: Peran) => void }) {
  return (
    <div className="peran" role="radiogroup" aria-label="Lihat papan sebagai">
      {URUTAN.map((p) => {
        const Ikon = IKON[p]
        return (
          <button
            key={p}
            type="button"
            role="radio"
            aria-checked={peran === p}
            tabIndex={peran === p ? 0 : -1}
            className="peran-btn"
            onClick={() => onUbah(p)}
            onKeyDown={(e) => {
              const i = URUTAN.indexOf(p)
              const j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % 3 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + 2) % 3 : -1
              if (j < 0) return
              e.preventDefault()
              onUbah(URUTAN[j])
              ;(e.currentTarget.parentElement?.children[j] as HTMLElement | undefined)?.focus()
            }}
          >
            <Ikon size={15} />
            <span>{NAMA_PERAN[p]}</span>
          </button>
        )
      })}
    </div>
  )
}

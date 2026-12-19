import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { Notif } from '../types'
import { waktuRelatif } from '../lib/time'
import { IconAlat, IconCentang, IconKotak, IconLonceng, IconMegafon, IconPaket, IconPiket, IconPolling, IconRuang } from './Icons'

const IKON: Record<Notif['jenis'], ReactNode> = {
  paket: <IconPaket size={16} />,
  pengumuman: <IconMegafon size={16} />,
  laporan: <IconAlat size={16} />,
  temuan: <IconKotak size={16} />,
  polling: <IconPolling size={16} />,
  ruang: <IconRuang size={16} />,
  piket: <IconPiket size={16} />,
}

interface Props {
  daftar: Notif[]
  sekarang: number
  onPilih: (n: Notif) => void
  onSemua: () => void
}

/** Lonceng notifikasi dalam aplikasi: daftar pemberitahuan dengan tanda belum dibaca. */
export function Lonceng({ daftar, sekarang, onPilih, onSemua }: Props) {
  const [buka, setBuka] = useState(false)
  const akar = useRef<HTMLDivElement>(null)
  const idPanel = useId()
  const belum = daftar.filter((n) => !n.dibaca).length

  useEffect(() => {
    if (!buka) return
    const luar = (e: PointerEvent) => {
      if (!akar.current?.contains(e.target as Node)) setBuka(false)
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setBuka(false)
        akar.current?.querySelector<HTMLElement>('.lonceng-tombol')?.focus()
      }
    }
    document.addEventListener('pointerdown', luar)
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('pointerdown', luar)
      document.removeEventListener('keydown', esc)
    }
  }, [buka])

  return (
    <div className="lonceng" ref={akar}>
      <button
        type="button"
        className="pil-btn pil-btn--ikon lonceng-tombol"
        aria-expanded={buka}
        aria-controls={idPanel}
        aria-label={belum > 0 ? `Notifikasi, ${belum} belum dibaca` : 'Notifikasi'}
        onClick={() => setBuka((b) => !b)}
      >
        <IconLonceng size={18} />
        {belum > 0 && (
          <span className="lonceng-titik" aria-hidden="true" key={belum}>
            {belum > 9 ? '9+' : belum}
          </span>
        )}
      </button>
      <div id={idPanel} className="lonceng-panel" data-buka={buka || undefined} role="region" aria-label="Daftar notifikasi" inert={!buka}>
        <div className="lonceng-kepala">
          <strong>Notifikasi</strong>
          <button type="button" className="btn btn--tipis" onClick={onSemua} disabled={belum === 0}>
            <IconCentang size={15} strokeWidth={2.25} />
            Tandai semua dibaca
          </button>
        </div>
        {daftar.length === 0 ? (
          <p className="lonceng-kosong">Belum ada pemberitahuan untuk peran ini.</p>
        ) : (
          <ul className="lonceng-daftar">
            {daftar.slice(0, 12).map((n) => (
              <li key={n.id}>
                <button
                  type="button"
                  className="notif"
                  data-baru={!n.dibaca || undefined}
                  onClick={() => {
                    setBuka(false)
                    onPilih(n)
                  }}
                >
                  <span className={`notif-ikon notif-ikon--${n.jenis}`}>{IKON[n.jenis]}</span>
                  <span className="notif-teks">
                    <span className="notif-judul">{n.judul}</span>
                    <span className="notif-isi">{n.isi}</span>
                    <span className="notif-waktu">{waktuRelatif(n.waktu, sekarang)}</span>
                  </span>
                  {!n.dibaca && <span className="notif-titik" aria-label="Belum dibaca" />}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  )
}

import { useEffect, useRef } from 'react'
import type { Tema } from '../lib/hooks'
import type { Notif } from '../types'
import { Lonceng } from './Lonceng'
import { Merek } from './Navigasi'
import { IconBulan, IconCari, IconMatahari, IconTutup } from './Icons'

interface Props {
  sekarang: number
  tema: Tema
  onTema: () => void
  notif: Notif[]
  onNotif: (n: Notif) => void
  onNotifSemua: () => void
  kata: string
  onKata: (v: string) => void
  /** Pengalih peran untuk HP. Di layar lebar, pengalih ada di sidebar. */
  peranHP: React.ReactNode
}

export function Topbar({ sekarang, tema, onTema, notif, onNotif, onNotifSemua, kata, onKata, peranHP }: Props) {
  const input = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      const mengetik = t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable
      if ((e.key === '/' && !mengetik) || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault()
        input.current?.focus()
        input.current?.select()
      }
    }
    document.addEventListener('keydown', f)
    return () => document.removeEventListener('keydown', f)
  }, [])

  return (
    <header className="topbar">
      <div className="topbar-baris">
        <div className="topbar-merek">
          <Merek kecil />
        </div>
        <form className="cari" role="search" onSubmit={(e) => e.preventDefault()}>
          <IconCari size={18} className="cari-ikon" />
          <input
            ref={input}
            type="search"
            className="cari-input"
            placeholder="Cari pengumuman, paket, barang"
            aria-label="Cari di seluruh papan"
            value={kata}
            onChange={(e) => onKata(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape' && kata) {
                e.stopPropagation()
                onKata('')
              }
            }}
            autoComplete="off"
            spellCheck={false}
          />
          {kata ? (
            <button type="button" className="cari-hapus" onClick={() => { onKata(''); input.current?.focus() }} aria-label="Hapus pencarian">
              <IconTutup size={16} />
            </button>
          ) : (
            <kbd className="cari-kbd" aria-hidden="true">/</kbd>
          )}
        </form>
        <div className="topbar-aksi">
          <Lonceng daftar={notif} sekarang={sekarang} onPilih={onNotif} onSemua={onNotifSemua} />
          <button
            type="button"
            className="pil-btn pil-btn--ikon"
            onClick={onTema}
            aria-label={tema === 'gelap' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
            title={tema === 'gelap' ? 'Mode terang' : 'Mode gelap'}
          >
            <span className="ikon-tukar" data-tema={tema}>
              <IconMatahari size={18} className="ikon-matahari" />
              <IconBulan size={18} className="ikon-bulan" />
            </span>
          </button>
        </div>
      </div>
      <div className="topbar-peran">{peranHP}</div>
    </header>
  )
}

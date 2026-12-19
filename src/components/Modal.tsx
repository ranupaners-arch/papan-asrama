import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconTutup } from './Icons'

const MS_TUTUP = 150
const FOKUS =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/** Modal paling atas yang menangani Esc dan Tab. */
const tumpukan: symbol[] = []

interface Props {
  open: boolean
  onClose: () => void
  title: string
  subtitle?: string
  size?: 'sm' | 'md' | 'lg'
  children: ReactNode
  footer?: ReactNode
}

export function Modal({ open, onClose, title, subtitle, size = 'md', children, footer }: Props) {
  const [terpasang, setTerpasang] = useState(open)
  const [terbuka, setTerbuka] = useState(false)
  const [menutup, setMenutup] = useState(false)
  const idJudul = useId()
  const idDeskripsi = useId()
  const panel = useRef<HTMLDivElement>(null)
  const penanda = useRef(Symbol('modal'))
  const terakhirFokus = useRef<HTMLElement | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Isi terakhir dipertahankan selama animasi tutup, jadi induk boleh langsung mengosongkan data.
  const cache = useRef({ title, subtitle, children, footer })
  if (open) cache.current = { title, subtitle, children, footer }

  useEffect(() => {
    if (open) {
      terakhirFokus.current = document.activeElement as HTMLElement | null
      setTerpasang(true)
      setMenutup(false)
      const t = window.setTimeout(() => setTerbuka(true), 16)
      return () => window.clearTimeout(t)
    }
    if (terpasang) {
      setTerbuka(false)
      setMenutup(true)
      const t = window.setTimeout(() => {
        setMenutup(false)
        setTerpasang(false)
        terakhirFokus.current?.focus?.()
      }, MS_TUTUP)
      return () => window.clearTimeout(t)
    }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!terpasang) return
    const id = penanda.current
    tumpukan.push(id)
    const awalOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const fokusAwal = window.setTimeout(() => {
      const el = panel.current
      if (!el) return
      const pilihan = el.querySelector<HTMLElement>('[data-autofocus]')
      ;(pilihan ?? el).focus()
    }, 30)

    const tombol = (e: KeyboardEvent) => {
      if (tumpukan[tumpukan.length - 1] !== id) return
      if (e.key === 'Escape') {
        e.stopPropagation()
        onCloseRef.current()
        return
      }
      if (e.key !== 'Tab' || !panel.current) return
      const daftar = Array.from(panel.current.querySelectorAll<HTMLElement>(FOKUS)).filter((n) => n.offsetParent !== null)
      if (daftar.length === 0) return
      const pertama = daftar[0]
      const terakhir = daftar[daftar.length - 1]
      const aktif = document.activeElement
      if (e.shiftKey && (aktif === pertama || aktif === panel.current)) {
        e.preventDefault()
        terakhir.focus()
      } else if (!e.shiftKey && aktif === terakhir) {
        e.preventDefault()
        pertama.focus()
      }
    }
    document.addEventListener('keydown', tombol)
    return () => {
      document.removeEventListener('keydown', tombol)
      window.clearTimeout(fokusAwal)
      const i = tumpukan.indexOf(id)
      if (i >= 0) tumpukan.splice(i, 1)
      document.body.style.overflow = awalOverflow
    }
  }, [terpasang])

  if (!terpasang) return null
  const c = cache.current

  return createPortal(
    <div className="modal-root">
      <div className={`modal-backdrop${terbuka ? ' is-open' : ''}`} onMouseDown={() => onClose()} aria-hidden="true" />
      <div className="modal-wrap">
        <div
          ref={panel}
          role="dialog"
          aria-modal="true"
          aria-labelledby={idJudul}
          aria-describedby={c.subtitle ? idDeskripsi : undefined}
          tabIndex={-1}
          className={`modal t-modal modal--${size}${terbuka ? ' is-open' : ''}${menutup ? ' is-closing' : ''}`}
        >
          <header className="modal-head">
            <div className="modal-titles">
              <h2 id={idJudul} className="modal-title">
                {c.title}
              </h2>
              {c.subtitle && (
                <p id={idDeskripsi} className="modal-sub">
                  {c.subtitle}
                </p>
              )}
            </div>
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Tutup">
              <IconTutup />
            </button>
          </header>
          <div className="modal-body">{c.children}</div>
          {c.footer && <footer className="modal-foot">{c.footer}</footer>}
        </div>
      </div>
    </div>,
    document.body,
  )
}

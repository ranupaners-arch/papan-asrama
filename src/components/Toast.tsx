import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { IconCentang, IconPeringatan, IconTutup } from './Icons'

type Nada = 'sukses' | 'info' | 'bahaya'

interface Opsi {
  nada?: Nada
  /** Detik sebelum hilang sendiri. */
  durasi?: number
}

interface Item extends Required<Opsi> {
  id: number
  pesan: string
}

type Tampil = (pesan: string, opsi?: Opsi) => void

const ToastContext = createContext<Tampil | null>(null)

export function useToast(): Tampil {
  const t = useContext(ToastContext)
  if (!t) throw new Error('useToast harus di dalam ToastProvider')
  return t
}

const MS_TUTUP = 250

function ToastItem({ item, onSelesai }: { item: Item; onSelesai: (id: number) => void }) {
  const [buka, setBuka] = useState(false)
  const selesai = useRef(onSelesai)
  selesai.current = onSelesai

  useEffect(() => {
    const a = window.setTimeout(() => setBuka(true), 16)
    const b = window.setTimeout(() => setBuka(false), item.durasi * 1000)
    const c = window.setTimeout(() => selesai.current(item.id), item.durasi * 1000 + MS_TUTUP)
    return () => {
      window.clearTimeout(a)
      window.clearTimeout(b)
      window.clearTimeout(c)
    }
  }, [item.id, item.durasi])

  const tutup = () => {
    setBuka(false)
    window.setTimeout(() => selesai.current(item.id), MS_TUTUP)
  }

  return (
    <div className={`toast t-toast toast--${item.nada}${buka ? ' is-open' : ''}`}>
      <span className="toast-ikon">{item.nada === 'bahaya' ? <IconPeringatan size={16} /> : <IconCentang size={16} />}</span>
      <span className="toast-teks">{item.pesan}</span>
      <button type="button" className="toast-x" onClick={tutup} aria-label="Tutup pemberitahuan">
        <IconTutup size={14} />
      </button>
    </div>
  )
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [daftar, setDaftar] = useState<Item[]>([])
  const nomor = useRef(0)

  const tampil = useCallback<Tampil>((pesan, opsi) => {
    const id = ++nomor.current
    setDaftar((d) => [...d.slice(-2), { id, pesan, nada: opsi?.nada ?? 'sukses', durasi: opsi?.durasi ?? 3.6 }])
  }, [])
  const hapus = useCallback((id: number) => setDaftar((d) => d.filter((x) => x.id !== id)), [])
  const nilai = useMemo(() => tampil, [tampil])

  return (
    <ToastContext.Provider value={nilai}>
      {children}
      <div className="toast-area" role="status" aria-live="polite">
        {daftar.map((item) => (
          <ToastItem key={item.id} item={item} onSelesai={hapus} />
        ))}
      </div>
    </ToastContext.Provider>
  )
}

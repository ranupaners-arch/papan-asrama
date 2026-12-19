import { createContext, useCallback, useContext, useRef, useState, type ReactNode } from 'react'
import { Modal } from './Modal'

export interface OpsiKonfirmasi {
  judul: string
  isi: ReactNode
  tombol: string
  /** Bahaya untuk aksi yang menghapus data. */
  nada?: 'normal' | 'bahaya'
  batal?: string
}

type Minta = (o: OpsiKonfirmasi) => Promise<boolean>

const KonfirmasiContext = createContext<Minta | null>(null)

export function useKonfirmasi(): Minta {
  const k = useContext(KonfirmasiContext)
  if (!k) throw new Error('useKonfirmasi harus di dalam KonfirmasiProvider')
  return k
}

export function KonfirmasiProvider({ children }: { children: ReactNode }) {
  const [opsi, setOpsi] = useState<OpsiKonfirmasi | null>(null)
  const [buka, setBuka] = useState(false)
  const selesai = useRef<((v: boolean) => void) | null>(null)

  const minta = useCallback<Minta>((o) => {
    selesai.current?.(false)
    return new Promise<boolean>((resolve) => {
      selesai.current = resolve
      setOpsi(o)
      setBuka(true)
    })
  }, [])

  const putuskan = (v: boolean) => {
    setBuka(false)
    selesai.current?.(v)
    selesai.current = null
  }

  const bahaya = opsi?.nada === 'bahaya'

  return (
    <KonfirmasiContext.Provider value={minta}>
      {children}
      <Modal
        open={buka}
        onClose={() => putuskan(false)}
        title={opsi?.judul ?? ''}
        size="sm"
        footer={
          <>
            <button type="button" className="btn" onClick={() => putuskan(false)} data-autofocus={bahaya ? '' : undefined}>
              {opsi?.batal ?? 'Batal'}
            </button>
            <button
              type="button"
              className={`btn ${bahaya ? 'btn--bahaya' : 'btn--utama'}`}
              onClick={() => putuskan(true)}
              data-autofocus={bahaya ? undefined : ''}
            >
              {opsi?.tombol}
            </button>
          </>
        }
      >
        <div className="konfirmasi-isi">{opsi?.isi}</div>
      </Modal>
    </KonfirmasiContext.Provider>
  )
}

import { useEffect, useId, useRef, type ReactNode } from 'react'

interface PropsInput {
  id: string
  'aria-describedby'?: string
  'aria-invalid'?: boolean
}

interface Props {
  label: string
  error?: string
  hint?: string
  wajib?: boolean
  /** Naikkan angka ini untuk menggoyang kolom saat validasi gagal. */
  goyang?: number
  children: (p: PropsInput) => ReactNode
}

const KEYFRAME_GOYANG: Keyframe[] = [
  { transform: 'translateX(0)', offset: 0, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { transform: 'translateX(6px)', offset: 0.2857, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { transform: 'translateX(-6px)', offset: 0.5714, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { transform: 'translateX(4px)', offset: 0.7857, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' },
  { transform: 'translateX(0)', offset: 1 },
]

/** Kolom formulir dengan label, petunjuk, dan pesan galat yang terhubung (transitions-dev: error state shake). */
export function Field({ label, error, hint, wajib, goyang = 0, children }: Props) {
  const id = useId()
  const ref = useRef<HTMLDivElement>(null)
  const idPesan = `${id}-pesan`

  useEffect(() => {
    if (!goyang || !error) return
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    ref.current?.animate(KEYFRAME_GOYANG, { duration: 280 })
  }, [goyang, error])

  return (
    <div className={`field${error ? ' is-error' : ''}`} ref={ref}>
      <label className="field-label" htmlFor={id}>
        {label}
        {wajib ? (
          <span className="field-wajib" aria-hidden="true">
            {' '}
            *
          </span>
        ) : (
          <span className="field-opsional"> (opsional)</span>
        )}
      </label>
      {children({ id, 'aria-describedby': error || hint ? idPesan : undefined, 'aria-invalid': error ? true : undefined })}
      {(error || hint) && (
        <p id={idPesan} className={error ? 'field-error' : 'field-hint'}>
          {error ?? hint}
        </p>
      )}
    </div>
  )
}

/** Pilihan satu dari beberapa, tampil sebagai deretan chip. */
export function PilihChip<T extends string>({
  nilai,
  pilihan,
  onUbah,
  label,
}: {
  nilai: T
  pilihan: { id: T; label: string }[]
  onUbah: (v: T) => void
  label: string
}) {
  return (
    <div className="chips" role="radiogroup" aria-label={label}>
      {pilihan.map((p) => (
        <button
          key={p.id}
          type="button"
          role="radio"
          aria-checked={p.id === nilai}
          className="chip"
          data-aktif={p.id === nilai || undefined}
          onClick={() => onUbah(p.id)}
        >
          {p.label}
        </button>
      ))}
    </div>
  )
}

/** Pilih lantai sasaran. Daftar kosong berarti semua lantai. */
export function PilihLantai({ nilai, onUbah }: { nilai: number[]; onUbah: (v: number[]) => void }) {
  const semua = nilai.length === 0
  const balik = (l: number) => {
    const baru = nilai.includes(l) ? nilai.filter((x) => x !== l) : [...nilai, l].sort()
    onUbah(baru.length === 3 ? [] : baru)
  }
  return (
    <div className="chips" role="group" aria-label="Lantai sasaran">
      <button type="button" className="chip" aria-pressed={semua} data-aktif={semua || undefined} onClick={() => onUbah([])}>
        Semua lantai
      </button>
      {[1, 2, 3].map((l) => (
        <button key={l} type="button" className="chip" aria-pressed={nilai.includes(l)} data-aktif={nilai.includes(l) || undefined} onClick={() => balik(l)}>
          Lantai {l}
        </button>
      ))}
    </div>
  )
}

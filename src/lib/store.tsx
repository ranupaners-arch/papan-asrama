import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { BoardState } from '../types'
import { terapkanAksi, type Aksi } from './reducer'
import { buatContoh } from './seed'

export { uid, kunciPiket, type Aksi } from './reducer'

interface Konteks {
  state: BoardState
  dispatch: (a: Aksi) => void
  siap: boolean
}

const BoardContext = createContext<Konteks | null>(null)

/**
 * Data papan sekarang dari server (Postgres), bukan localStorage.
 * Aksi diterapkan optimistis di klien, lalu dikirim ke POST /api/aksi;
 * server memeriksa role dan mengembalikan keadaan resmi.
 */
export function BoardProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BoardState>(() => buatContoh())
  const [siap, setSiap] = useState(false)
  const antre = useRef<Promise<void>>(Promise.resolve())

  const muatUlang = useCallback(async () => {
    const r = await fetch('/api/board')
    if (r.ok) {
      const data = (await r.json()) as { board: BoardState }
      setState(data.board)
    }
    setSiap(true)
  }, [])

  useEffect(() => {
    void muatUlang()
  }, [muatUlang])

  const dispatch = useCallback(
    (a: Aksi) => {
      setState((s) => terapkanAksi(s, a))
      antre.current = antre.current.then(async () => {
        const r = await fetch('/api/aksi', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify(a),
        })
        if (r.ok) {
          const data = (await r.json()) as { board: BoardState }
          setState(data.board)
        } else {
          // Ditolak server (misalnya role tidak boleh): kembali ke keadaan resmi.
          await muatUlang()
        }
      })
    },
    [muatUlang],
  )

  const nilai = useMemo(() => ({ state, dispatch, siap }), [state, dispatch, siap])
  return <BoardContext.Provider value={nilai}>{children}</BoardContext.Provider>
}

export function useBoard(): Konteks {
  const c = useContext(BoardContext)
  if (!c) throw new Error('useBoard harus di dalam BoardProvider')
  return c
}

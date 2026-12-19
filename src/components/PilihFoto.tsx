import { useEffect, useRef, useState } from 'react'
import { GalatFoto, kompres, unggahFoto } from '../lib/foto'
import { MODE_ASLI } from '../lib/supabase'
import { useSesi } from '../lib/sesi'

export interface StatusFoto {
  /** Ada foto terpilih yang belum diunggah. */
  ada: boolean
  /** Unggah ke storage, mengembalikan jalur. Null bila tidak ada foto. Melempar GalatFoto bila gagal. */
  unggah: () => Promise<string | null>
  reset: () => void
}

/** Kolom foto opsional. Tidak tampil di mode demo karena tidak ada storage. */
export function PilihFoto({ aturan, kontrol }: { aturan?: string; kontrol: (s: StatusFoto) => void }) {
  const { profil } = useSesi()
  const [blob, setBlob] = useState<Blob | null>(null)
  const [pratinjau, setPratinjau] = useState<string | null>(null)
  const [galat, setGalat] = useState('')
  const [proses, setProses] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const jalur = useRef<string | null>(null)

  const reset = () => {
    setBlob(null)
    setPratinjau(null)
    setGalat('')
    jalur.current = null
    if (input.current) input.current.value = ''
  }

  useEffect(() => () => { if (pratinjau) URL.revokeObjectURL(pratinjau) }, [pratinjau])

  useEffect(() => {
    kontrol({
      ada: blob !== null,
      reset,
      unggah: async () => {
        if (!blob) return null
        // Bila unggahan berhasil tapi simpan data gagal, percobaan ulang memakai jalur yang sama.
        if (!jalur.current) jalur.current = await unggahFoto(profil!.asramaId!, blob)
        return jalur.current
      },
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [blob, profil])

  if (!MODE_ASLI) return null

  const pilih = async (file: File | undefined) => {
    if (!file) return
    setGalat('')
    setProses(true)
    try {
      const k = await kompres(file)
      jalur.current = null
      setBlob(k)
      setPratinjau(URL.createObjectURL(k))
    } catch (e) {
      setGalat(e instanceof GalatFoto ? e.message : 'Foto tidak bisa dipakai.')
    }
    setProses(false)
  }

  return (
    <div className="field">
      <span className="field-label">
        Foto <span className="field-opsional">(opsional)</span>
      </span>
      {pratinjau ? (
        <div className="foto-pilih">
          <img src={pratinjau} alt="Pratinjau foto yang dipilih" className="foto-pratinjau" />
          <button type="button" className="btn btn--tipis" onClick={reset}>
            Ganti atau hapus foto
          </button>
        </div>
      ) : (
        <label className="foto-tombol">
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(e) => void pilih(e.target.files?.[0])} />
          <span className="btn">{proses ? 'Memproses foto' : 'Pilih atau ambil foto'}</span>
        </label>
      )}
      <p className={galat ? 'field-error' : 'field-hint'} role={galat ? 'alert' : undefined}>
        {galat || aturan || 'Otomatis dikecilkan, maksimal 1,5 MB.'}
      </p>
    </div>
  )
}

export function FotoKartu({ url, nama }: { url?: string; nama: string }) {
  if (!url) return null
  return <img src={url} alt={`Foto ${nama}`} className="foto-kartu" loading="lazy" decoding="async" />
}

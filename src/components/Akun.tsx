import { useEffect, useState } from 'react'
import { NAMA_PERAN } from '../lib/asrama'
import { aktifkanPush, matikanPush, pushTersedia, statusPush, type StatusPush } from '../lib/push'
import { useSesi } from '../lib/sesi'

/** Identitas pengguna yang sedang masuk. Mengganti pengalih peran di mode asli. */
export function Akun({ hp }: { hp?: boolean }) {
  const { profil, email, peran, keluar } = useSesi()
  const [push, setPush] = useState<StatusPush>('tidak-tersedia')
  const [galat, setGalat] = useState('')
  useEffect(() => {
    void statusPush().then(setPush)
  }, [])
  const ubahPush = async () => {
    setGalat('')
    try {
      setPush(push === 'aktif' ? await matikanPush() : await aktifkanPush())
    } catch (e) {
      setGalat(e instanceof Error ? e.message : 'Gagal mengubah notifikasi.')
    }
  }
  if (!profil) return null
  const info = [NAMA_PERAN[peran], profil.kamar ? `kamar ${profil.kamar}` : null, profil.lantai && peran === 'penghuni' ? `lantai ${profil.lantai}` : null].filter(Boolean).join(', ')
  return (
    <div className={`akun${hp ? ' akun--hp' : ''}`}>
      <div>
        <p className="akun-nama">{profil.nama}</p>
        <p className="akun-info">{info}</p>
        {!hp && email && <p className="akun-info">{email}</p>}
      </div>
      <div className="akun-aksi">
        {pushTersedia() && push !== 'tidak-tersedia' && (
          <button type="button" className="akun-keluar" onClick={() => void ubahPush()} disabled={push === 'ditolak'} aria-pressed={push === 'aktif'}>
            {push === 'aktif' ? 'Matikan notifikasi HP ini' : push === 'ditolak' ? 'Notifikasi diblokir browser' : 'Aktifkan notifikasi HP ini'}
          </button>
        )}
        <button type="button" className="akun-keluar" onClick={() => void keluar()}>
          Keluar
        </button>
      </div>
      {galat && <p className="akun-info" role="alert">{galat}</p>}
    </div>
  )
}

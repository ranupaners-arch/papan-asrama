import type { Peran, Polling } from '../types'
import { CentangSukses, IconJam, IconPolling } from '../components/Icons'
import { AngkaHalus, Hitungan } from '../components/Kecil'
import { useToast } from '../components/Toast'
import { useBoard } from '../lib/store'

function Kartu({ p, peran, sekarang, fokus, indeks }: { p: Polling; peran: Peran; sekarang: number; fokus: boolean; indeks: number }) {
  const { dispatch } = useBoard()
  const toast = useToast()
  const total = p.opsi.reduce((n, o) => n + o.suara, 0)
  const tutup = p.berakhir <= sekarang
  const boleh = peran === 'penghuni' && !p.dipilih && !tutup
  const unggul = Math.max(...p.opsi.map((o) => o.suara))

  return (
    <article id={`item-${p.id}`} className={`kartu polling rise${fokus ? ' is-fokus' : ''}`} style={{ ['--i' as string]: indeks }}>
      <div className="kartu-atas">
        <span className="badge badge--fasilitas">
          <IconPolling size={13} />
          Polling warga
        </span>
        <span className="hitung baru-kanan">
          <IconJam size={14} />
          {tutup ? 'Sudah ditutup' : <Hitungan mulai={p.berakhir} durasiMenit={0} pendek />}
        </span>
      </div>
      <h3 className="kartu-judul">{p.pertanyaan}</h3>
      <p className="kartu-isi kartu-isi--penuh">{p.konteks}</p>
      <ul className="opsi-daftar" role={boleh ? 'radiogroup' : undefined} aria-label={boleh ? p.pertanyaan : undefined}>
        {p.opsi.map((o) => {
          const persen = total ? Math.round((o.suara / total) * 100) : 0
          const pilihan = p.dipilih === o.id
          return (
            <li key={o.id}>
              <button
                type="button"
                role={boleh ? 'radio' : undefined}
                aria-checked={boleh ? false : undefined}
                className="opsi"
                data-pilihan={pilihan || undefined}
                data-unggul={(p.dipilih || tutup) && o.suara === unggul ? '' : undefined}
                disabled={!boleh}
                onClick={() => {
                  dispatch({ type: 'polling/pilih', id: p.id, opsi: o.id })
                  toast(`Suaramu untuk "${o.teks}" tercatat`)
                }}
              >
                <span className="opsi-bar" style={{ width: `${persen}%` }} aria-hidden="true" />
                <span className="opsi-isi">
                  <span className="opsi-teks">
                    {pilihan && <CentangSukses size={14} />}
                    {o.teks}
                  </span>
                  <span className="opsi-persen">
                    <AngkaHalus nilai={persen} />%
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="meta-teks">
        <AngkaHalus nilai={total} /> suara.{' '}
        {p.dipilih ? 'Kamu sudah memilih. Satu orang satu suara di perangkat ini.' : peran === 'penghuni' ? (tutup ? 'Polling sudah ditutup.' : 'Pilih satu, tidak bisa diubah.') : 'Hanya penghuni yang bisa memilih.'}
      </p>
    </article>
  )
}

export function PanelPolling({ peran, sekarang, fokusId }: { peran: Peran; sekarang: number; fokusId: string | null }) {
  const { state } = useBoard()
  const aktif = state.polling.filter((p) => p.berakhir > sekarang || p.dipilih)
  return (
    <section aria-labelledby="judul-polling">
      <h2 className="seksi-judul" id="judul-polling">
        <IconPolling size={16} />
        Polling warga
      </h2>
      <div className="grid grid--polling">
        {aktif.map((p, i) => (
          <Kartu key={p.id} p={p} peran={peran} sekarang={sekarang} fokus={fokusId === p.id} indeks={i} />
        ))}
      </div>
    </section>
  )
}

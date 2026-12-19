import { useMemo, type ReactNode } from 'react'
import type { Kegiatan } from '../types'
import { IconCentang, IconJam, IconKalender, IconLokasi, IconOrang, IconTambah } from '../components/Icons'
import { Hitungan, Sorot } from '../components/Kecil'
import { hitungMundur, jamMenit } from '../lib/time'

const BULAN = ['JAN', 'FEB', 'MAR', 'APR', 'MEI', 'JUN', 'JUL', 'AGU', 'SEP', 'OKT', 'NOV', 'DES']
const HARI_PENDEK = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab']

interface Props {
  data: Kegiatan[]
  sekarang: number
  fokusId: string | null
  kata: string
  onIkut: (k: Kegiatan) => void
  bolehIkut: boolean
  children?: ReactNode
}

function Kartu({
  k,
  indeks,
  utama,
  sekarang,
  fokus,
  kata,
  onIkut,
  bolehIkut,
}: {
  k: Kegiatan
  indeks: number
  utama: boolean
  sekarang: number
  fokus: boolean
  kata: string
  onIkut: (k: Kegiatan) => void
  bolehIkut: boolean
}) {
  const h = hitungMundur(k.mulai, k.durasiMenit, sekarang)
  const d = new Date(k.mulai)
  const akhir = k.mulai + k.durasiMenit * 60_000
  const penuh = k.terdaftar >= k.kuota && !k.ikut
  const persen = Math.min(100, Math.round((k.terdaftar / k.kuota) * 100))
  const sisa = k.kuota - k.terdaftar

  return (
    <article
      id={`item-${k.id}`}
      className={`kartu kegiatan rise${utama ? ' kegiatan--utama' : ''}${h.selesai ? ' is-selesai' : ''}${fokus ? ' is-fokus' : ''}`}
      style={{ ['--i' as string]: indeks }}
    >
      <div className="kegiatan-tgl" aria-hidden="true">
        <span className="kegiatan-bln">{BULAN[d.getMonth()]}</span>
        <span className="kegiatan-no">{d.getDate()}</span>
        <span className="kegiatan-hr">{HARI_PENDEK[d.getDay()]}</span>
      </div>
      <div className="kegiatan-isi">
        <div className="kegiatan-atas">
          {utama && <span className="badge badge--berikutnya">Berikutnya</span>}
          <span className={`hitung${h.mendesak ? ' hitung--dekat' : ''}`}>
            <IconJam size={14} />
            <Hitungan mulai={k.mulai} durasiMenit={k.durasiMenit} />
          </span>
        </div>
        <h3 className="kartu-judul">
          <Sorot teks={k.judul} kata={kata} />
        </h3>
        <p className="kartu-isi kartu-isi--penuh">{k.deskripsi}</p>
        <ul className="info-daftar">
          <li>
            <IconJam size={15} />
            {jamMenit(k.mulai)} sampai {jamMenit(akhir)}
          </li>
          <li>
            <IconLokasi size={15} />
            {k.lokasi}
          </li>
          <li>
            <IconOrang size={15} />
            {k.penyelenggara}
          </li>
        </ul>
      </div>
      <div className="kegiatan-aksi">
        <div className="kuota">
          <div className="kuota-baris">
            <span>
              <strong>{k.terdaftar}</strong> dari {k.kuota} terdaftar
            </span>
            <span className={sisa <= 5 && sisa > 0 ? 'kuota-tipis' : undefined}>{sisa > 0 ? `${sisa} slot lagi` : 'Penuh'}</span>
          </div>
          <div className="kuota-bar" role="presentation">
            <span style={{ width: `${persen}%` }} />
          </div>
        </div>
        {h.selesai ? (
          <span className="badge">Kegiatan selesai</span>
        ) : bolehIkut ? (
          <button
            type="button"
            className={`btn ${k.ikut ? 'btn--sukses' : 'btn--utama'}`}
            onClick={() => onIkut(k)}
            disabled={penuh}
            aria-pressed={k.ikut}
          >
            {k.ikut ? <IconCentang size={16} strokeWidth={2.5} /> : <IconTambah size={16} />}
            {k.ikut ? 'Kamu ikut' : penuh ? 'Kuota penuh' : 'Ikut kegiatan'}
          </button>
        ) : null}
      </div>
    </article>
  )
}

export function PanelKegiatan({ data, sekarang, fokusId, kata, onIkut, bolehIkut, children }: Props) {
  const urut = useMemo(() => {
    const belum = data.filter((k) => k.mulai + k.durasiMenit * 60_000 > sekarang).sort((a, b) => a.mulai - b.mulai)
    const sudah = data.filter((k) => k.mulai + k.durasiMenit * 60_000 <= sekarang).sort((a, b) => b.mulai - a.mulai)
    return [...belum, ...sudah]
  }, [data, sekarang])

  return (
    <div className="panel-isi">
      <h2 className="seksi-judul">
        <IconKalender size={16} />
        Kegiatan dan RSVP
      </h2>
      <div className="grid grid--kegiatan">
        {urut.map((k, i) => (
          <Kartu key={k.id} k={k} indeks={i} utama={i === 0 && k.mulai + k.durasiMenit * 60_000 > sekarang} sekarang={sekarang} fokus={fokusId === k.id} kata={kata} onIkut={onIkut} bolehIkut={bolehIkut} />
        ))}
      </div>
      {children}
    </div>
  )
}

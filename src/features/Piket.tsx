import { useState } from 'react'
import { FormPiket } from './Atur'
import { useToast } from '../components/Toast'
import { useBoard } from '../lib/store'
import type { PiketHari, SlotPiket } from '../types'
import { IconCentang, IconKalender, IconTukar } from '../components/Icons'
import { Avatar, Sorot } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { kunciPiket } from '../lib/store'
import { NAMA_HARI, indeksHari, tanggalHariKe, tanggalPendek } from '../lib/time'

interface Props {
  piket: PiketHari[]
  selesai: string[]
  sekarang: Date
  fokusId: string | null
  kata: string
  onSelesai: (kunci: string) => void
  onTukar: (a: SlotPiket, b: SlotPiket) => void
  /** Pengelola boleh mengatur tugas dan petugas tiap hari. */
  pengelola?: boolean
}

export function PanelPiket({ piket, selesai, sekarang, fokusId, kata, onSelesai, onTukar, pengelola }: Props) {
  const hariIni = indeksHari(sekarang)
  const [sumber, setSumber] = useState<SlotPiket | null>(null)
  const [atur, setAtur] = useState<number | null>(null)
  const { dispatch } = useBoard()
  const toast = useToast()

  const awal = tanggalHariKe(sekarang, 0)
  const akhir = tanggalHariKe(sekarang, 6)
  const hari = piket[hariIni]
  const sudah = hari.nama.filter((n) => selesai.includes(kunciPiket(hariIni, n, sekarang))).length

  return (
    <div className="panel-isi">
      <section className="hari-ini rise" style={{ ['--i' as string]: 0 }} aria-labelledby="judul-hari-ini">
        <div className="hari-ini-kiri">
          <p className="eyebrow">Giliran hari ini</p>
          <h2 id="judul-hari-ini" className="hari-ini-judul">
            {NAMA_HARI[hariIni]}, {tanggalPendek(sekarang)}
          </h2>
          <p className="hari-ini-tugas">
            {hari.tugas} <span className="titik-pisah" aria-hidden="true">·</span> {hari.area}
          </p>
        </div>
        <div className="hari-ini-kanan">
          <ul className="orang-daftar" aria-label="Petugas piket hari ini">
            {hari.nama.map((n) => {
              const kunci = kunciPiket(hariIni, n, sekarang)
              const ok = selesai.includes(kunci)
              return (
                <li key={n}>
                  <label className={`orang${ok ? ' is-selesai' : ''}`}>
                    <input type="checkbox" checked={ok} onChange={() => onSelesai(kunci)} />
                    <Avatar nama={n} ukuran={32} />
                    <span className="orang-nama">{n}</span>
                    <span className="orang-cek" aria-hidden="true">
                      <IconCentang size={14} strokeWidth={3} />
                    </span>
                    <span className="sr-only">{ok ? 'sudah selesai' : 'belum selesai'}</span>
                  </label>
                </li>
              )
            })}
          </ul>
          <p className="progres" aria-live="polite">
            <span className="progres-bar" aria-hidden="true">
              <span style={{ width: `${hari.nama.length ? (sudah / hari.nama.length) * 100 : 0}%` }} />
            </span>
            {hari.nama.length ? `${sudah} dari ${hari.nama.length} sudah selesai` : 'Belum ada petugas hari ini'}
          </p>
        </div>
      </section>

      <div className="seksi-kepala">
        <h2 className="seksi-judul">
          <IconKalender size={16} />
          Minggu ini, {tanggalPendek(awal)} sampai {tanggalPendek(akhir)}
        </h2>
        <p className="petunjuk">Ketuk nama untuk tukar giliran.</p>
      </div>

      <ol className="minggu">
        {piket.map((p, i) => {
          const tgl = tanggalHariKe(sekarang, i)
          const ini = i === hariIni
          const lewat = i < hariIni
          return (
            <li
              key={i}
              id={`item-piket-${i}`}
              className={`baris rise${ini ? ' baris--ini' : ''}${lewat ? ' baris--lewat' : ''}${fokusId === `piket-${i}` ? ' is-fokus' : ''}`}
              style={{ ['--i' as string]: i + 1 }}
              aria-current={ini ? 'date' : undefined}
            >
              <div className="baris-hari">
                <span className="baris-nama">{NAMA_HARI[i]}</span>
                <span className="baris-tgl">{tanggalPendek(tgl)}</span>
                {ini && <span className="badge badge--hari-ini">Hari ini</span>}
              </div>
              <div className="baris-tugas">
                <span className="baris-tugas-judul">
                  <Sorot teks={p.tugas} kata={kata} />
                </span>
                <span className="baris-area">{p.area}</span>
                {pengelola && (
                  <button type="button" className="btn btn--tipis atur-tombol" onClick={() => setAtur(i)} aria-label={`Atur piket ${NAMA_HARI[i]}`}>
                    Atur
                  </button>
                )}
              </div>
              <ul className="baris-orang" aria-label={`Petugas ${NAMA_HARI[i]}`}>
                {p.nama.map((n) => {
                  const ok = selesai.includes(kunciPiket(i, n, sekarang))
                  return (
                    <li key={n}>
                      <button
                        type="button"
                        className={`orang-chip${ok ? ' is-selesai' : ''}`}
                        onClick={() => setSumber({ hari: i, nama: n })}
                        aria-label={`Tukar giliran ${n}, ${NAMA_HARI[i]}${ok ? ', sudah selesai' : ''}`}
                      >
                        <Avatar nama={n} ukuran={22} />
                        <Sorot teks={n} kata={kata} />
                        {ok ? <IconCentang size={13} strokeWidth={3} /> : <IconTukar size={13} className="orang-chip-tukar" />}
                      </button>
                    </li>
                  )
                })}
              </ul>
            </li>
          )
        })}
      </ol>

      <FormPiket
        hari={atur}
        data={atur !== null ? piket[atur] : null}
        onTutup={() => setAtur(null)}
        onSimpan={(d) => {
          if (atur === null) return
          dispatch({ type: 'piket/atur', hari: atur, ...d })
          toast(`Piket hari ${NAMA_HARI[atur]} disimpan`)
          setAtur(null)
        }}
      />
      <ModalTukar
        sumber={sumber}
        piket={piket}
        onTutup={() => setSumber(null)}
        onTukar={(a, b) => {
          onTukar(a, b)
          setSumber(null)
        }}
      />
    </div>
  )
}

function ModalTukar({
  sumber,
  piket,
  onTutup,
  onTukar,
}: {
  sumber: SlotPiket | null
  piket: PiketHari[]
  onTutup: () => void
  onTukar: (a: SlotPiket, b: SlotPiket) => void
}) {
  const [target, setTarget] = useState<SlotPiket | null>(null)
  const s = sumber
  const buka = sumber !== null
  const pilihan = target && s && target.hari !== s.hari ? target : null

  const tutup = () => {
    setTarget(null)
    onTutup()
  }

  return (
    <Modal
      open={buka}
      onClose={tutup}
      title="Tukar giliran piket"
      subtitle={s ? `Giliran ${s.nama} hari ${NAMA_HARI[s.hari]} (${piket[s.hari]?.tugas.toLowerCase()}) mau ditukar dengan siapa?` : undefined}
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn--utama"
            disabled={!pilihan}
            onClick={() => {
              if (s && pilihan) {
                onTukar(s, pilihan)
                setTarget(null)
              }
            }}
          >
            <IconTukar size={16} />
            Tukar giliran
          </button>
        </>
      }
    >
      {s && (
        <div className="tukar">
          <div className="tukar-preview" aria-live="polite">
            <div className="tukar-sisi">
              <Avatar nama={s.nama} ukuran={36} />
              <span>
                <strong>{s.nama}</strong>
                <small>{NAMA_HARI[s.hari]}</small>
              </span>
            </div>
            <IconTukar size={20} className="tukar-panah" />
            <div className={`tukar-sisi${pilihan ? '' : ' is-kosong'}`}>
              {pilihan ? (
                <>
                  <Avatar nama={pilihan.nama} ukuran={36} />
                  <span>
                    <strong>{pilihan.nama}</strong>
                    <small>{NAMA_HARI[pilihan.hari]}</small>
                  </span>
                </>
              ) : (
                <span className="tukar-kosong">Pilih pengganti</span>
              )}
            </div>
          </div>

          <div className="tukar-daftar" role="radiogroup" aria-label="Pilih pengganti">
            {piket.map((p, i) =>
              i === s.hari ? null : (
                <fieldset key={i} className="tukar-grup">
                  <legend>
                    {NAMA_HARI[i]} <span>{p.tugas}</span>
                  </legend>
                  <div className="tukar-orang">
                    {p.nama.map((n) => {
                      const aktif = pilihan?.hari === i && pilihan.nama === n
                      return (
                        <button
                          key={n}
                          type="button"
                          role="radio"
                          aria-checked={aktif}
                          className="orang-chip orang-chip--pilih"
                          data-aktif={aktif || undefined}
                          onClick={() => setTarget({ hari: i, nama: n })}
                        >
                          <Avatar nama={n} ukuran={22} />
                          {n}
                        </button>
                      )
                    })}
                  </div>
                </fieldset>
              ),
            )}
          </div>
        </div>
      )}
    </Modal>
  )
}

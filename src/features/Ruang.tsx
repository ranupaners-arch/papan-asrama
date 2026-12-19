import { useMemo, useState, type FormEvent } from 'react'
import type { Peran, RuangId } from '../types'
import { Field } from '../components/Form'
import { IconCentang, IconJam, IconLokasi, IconOrang, IconPeringatan, IconRuang, IconSampah } from '../components/Icons'
import { KeadaanKosong } from '../components/Kecil'
import { useKonfirmasi } from '../components/Konfirmasi'
import { useToast } from '../components/Toast'
import { RUANG, SAYA, URUTAN_RUANG, bentrok } from '../lib/asrama'
import { useBoard } from '../lib/store'
import { HARI, JAM, NAMA_HARI, indeksHari, jamMenit, tanggalPendek } from '../lib/time'

const jam = (h: number) => `${String(h).padStart(2, '0')}.00`

export function PanelRuang({ peran, sekarang, fokusId }: { peran: Peran; sekarang: number; fokusId: string | null }) {
  const { state, dispatch } = useBoard()
  const toast = useToast()
  const konfirmasi = useKonfirmasi()
  const [ruang, setRuang] = useState<RuangId>('belajar')
  const [hariKe, setHariKe] = useState(0)
  const [mulai, setMulai] = useState<number | null>(null)
  const [durasi, setDurasi] = useState(1)
  const [nama, setNama] = useState<string>(SAYA.nama)
  const [keperluan, setKeperluan] = useState('')
  const [galat, setGalat] = useState('')
  const [goyang, setGoyang] = useState(0)

  const info = RUANG[ruang]
  const awalHari = useMemo(() => {
    const d = new Date(sekarang)
    d.setHours(0, 0, 0, 0)
    return d.getTime() + hariKe * HARI
  }, [sekarang, hariKe])

  const hariPilihan = useMemo(() => {
    const d0 = new Date(sekarang)
    d0.setHours(0, 0, 0, 0)
    return Array.from({ length: 7 }, (_, i) => {
      const t = new Date(d0.getTime() + i * HARI)
      return { i, label: i === 0 ? 'Hari ini' : i === 1 ? 'Besok' : NAMA_HARI[indeksHari(t)], tgl: tanggalPendek(t) }
    })
  }, [sekarang])

  const slot = useMemo(() => {
    const out: { h: number; mulai: number; lewat: boolean; ambil?: string }[] = []
    for (let h = info.buka; h < info.tutup; h++) {
      const m = awalHari + h * JAM
      const b = bentrok(state.booking, ruang, m, m + JAM)
      out.push({ h, mulai: m, lewat: m + JAM <= sekarang, ambil: b ? b.nama : undefined })
    }
    return out
  }, [info, awalHari, state.booking, ruang, sekarang])

  const selesai = mulai !== null ? mulai + durasi * JAM : null
  const tabrakan = mulai !== null && selesai !== null ? bentrok(state.booking, ruang, mulai, selesai) : undefined
  const lewatTutup = selesai !== null && selesai > awalHari + info.tutup * JAM

  const pilihSlot = (m: number) => {
    setMulai(m === mulai ? null : m)
    setGalat('')
  }

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    if (mulai === null || selesai === null) {
      setGalat('Pilih jam mulai dulu di jadwal.')
    } else if (nama.trim().length < 2) {
      setGalat('Isi nama pemesan.')
    } else if (lewatTutup) {
      setGalat(`${info.nama} tutup pukul ${jam(info.tutup)}. Kurangi durasinya.`)
    } else if (tabrakan) {
      setGalat(`Bentrok dengan booking ${tabrakan.nama}, ${jamMenit(tabrakan.mulai)} sampai ${jamMenit(tabrakan.selesai)}. Pilih jam lain.`)
    } else {
      dispatch({ type: 'booking/tambah', data: { ruang, mulai, selesai, nama: nama.trim(), keperluan: keperluan.trim() || 'Kegiatan penghuni' } })
      toast(`${info.nama} dipesan ${hariPilihan[hariKe].label.toLowerCase()}, ${jamMenit(mulai)} sampai ${jamMenit(selesai)}`)
      setMulai(null)
      setKeperluan('')
      setGalat('')
      return
    }
    setGoyang((n) => n + 1)
  }

  const batal = async (id: string, nama: string, ruangNama: string) => {
    const ya = await konfirmasi({
      judul: 'Batalkan booking?',
      isi: (
        <>
          Booking <strong>{ruangNama}</strong> atas nama {nama} dibatalkan dan jamnya kembali kosong.
        </>
      ),
      tombol: 'Batalkan booking',
      nada: 'bahaya',
    })
    if (!ya) return
    dispatch({ type: 'booking/batal', id })
    toast('Booking dibatalkan', { nada: 'info' })
  }

  const jadwalHari = state.booking
    .filter((b) => b.mulai >= awalHari && b.mulai < awalHari + HARI && b.selesai > sekarang)
    .sort((a, b) => a.mulai - b.mulai)
  const mendatang = state.booking.filter((b) => b.selesai > sekarang).length

  const bolehPesan = peran !== 'pos'

  return (
    <div className="panel-isi">
      <div className="ruang-pilih" role="radiogroup" aria-label="Pilih ruang">
        {URUTAN_RUANG.map((id) => {
          const r = RUANG[id]
          const hariIni = state.booking.filter((b) => b.ruang === id && b.mulai >= awalHari && b.mulai < awalHari + HARI && b.selesai > sekarang).length
          return (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={ruang === id}
              className="ruang-kartu"
              data-aktif={ruang === id || undefined}
              onClick={() => {
                setRuang(id)
                setMulai(null)
                setGalat('')
              }}
            >
              <span className="ruang-ikon">
                <IconRuang size={20} />
              </span>
              <strong>{r.nama}</strong>
              <span className="meta-teks">
                {r.lokasi}, maks {r.kapasitas} orang
              </span>
              <span className="ruang-hitung">{hariIni === 0 ? 'Kosong' : `${hariIni} booking`}</span>
            </button>
          )
        })}
      </div>

      <div className="ruang-isi">
        <section className="ruang-kiri" aria-label={`Jadwal ${info.nama}`}>
          <div className="hari-pilih" role="radiogroup" aria-label="Pilih hari">
            {hariPilihan.map((h) => (
              <button
                key={h.i}
                type="button"
                role="radio"
                aria-checked={hariKe === h.i}
                className="hari-btn"
                data-aktif={hariKe === h.i || undefined}
                onClick={() => {
                  setHariKe(h.i)
                  setMulai(null)
                  setGalat('')
                }}
              >
                <strong>{h.label}</strong>
                <span>{h.tgl}</span>
              </button>
            ))}
          </div>

          <p className="petunjuk">
            {info.nama} buka {jam(info.buka)} sampai {jam(info.tutup)}. {info.aturan}
          </p>

          <ul className="slot-grid" aria-label="Pilih jam mulai">
            {slot.map((s) => {
              const terpilih = mulai !== null && s.mulai >= mulai && s.mulai < (selesai ?? 0)
              const salah = terpilih && tabrakan !== undefined
              return (
                <li key={s.h}>
                  <button
                    type="button"
                    className="slot"
                    disabled={s.lewat || !!s.ambil || !bolehPesan}
                    data-ambil={s.ambil ? '' : undefined}
                    data-terpilih={terpilih || undefined}
                    data-salah={salah || undefined}
                    aria-pressed={mulai === s.mulai}
                    aria-label={`${jam(s.h)}, ${s.ambil ? `dipesan ${s.ambil}` : s.lewat ? 'sudah lewat' : 'kosong'}`}
                    onClick={() => pilihSlot(s.mulai)}
                  >
                    <span className="slot-jam">{jam(s.h)}</span>
                    <span className="slot-ket">{s.ambil ?? (s.lewat ? 'lewat' : 'kosong')}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        </section>

        <aside className="ruang-kanan">
          {bolehPesan ? (
            <form className="form kartu ruang-form" onSubmit={kirim} noValidate>
              <h2 className="seksi-judul">Pesan {info.nama.toLowerCase()}</h2>
              <p className={`ruang-pilihan${mulai === null ? ' ruang-pilihan--kosong' : ''}`}>
                <IconJam size={15} />
                {mulai !== null && selesai !== null
                  ? `${hariPilihan[hariKe].label}, ${jamMenit(mulai)} sampai ${jamMenit(selesai)}`
                  : 'Ketuk jam mulai di jadwal'}
              </p>
              <div className="field">
                <span className="field-label">Durasi</span>
                <div className="chips" role="radiogroup" aria-label="Durasi">
                  {[1, 2, 3].map((d) => (
                    <button key={d} type="button" role="radio" aria-checked={durasi === d} className="chip" data-aktif={durasi === d || undefined} onClick={() => { setDurasi(d); setGalat('') }}>
                      {d} jam
                    </button>
                  ))}
                </div>
              </div>
              <Field label="Nama pemesan" wajib>
                {(p) => <input {...p} className="input" value={nama} maxLength={40} onChange={(e) => setNama(e.target.value)} />}
              </Field>
              <Field label="Untuk apa">
                {(p) => <input {...p} className="input" value={keperluan} maxLength={60} placeholder="Contoh: Kerja kelompok" onChange={(e) => setKeperluan(e.target.value)} />}
              </Field>
              {(tabrakan || lewatTutup || galat) && (
                <p className="bentrok" role="alert" key={goyang + (tabrakan?.id ?? '')}>
                  <IconPeringatan size={16} />
                  {galat ||
                    (lewatTutup
                      ? `${info.nama} tutup pukul ${jam(info.tutup)}. Kurangi durasinya.`
                      : `Bentrok dengan ${tabrakan?.nama}, ${tabrakan ? jamMenit(tabrakan.mulai) : ''} sampai ${tabrakan ? jamMenit(tabrakan.selesai) : ''}. Pilih jam atau durasi lain.`)}
                </p>
              )}
              <button type="submit" className="btn btn--utama btn--penuh" disabled={!!tabrakan || lewatTutup}>
                <IconCentang size={16} strokeWidth={2.25} />
                Pesan ruang
              </button>
            </form>
          ) : (
            <p className="petunjuk kartu">Petugas pos hanya melihat jadwal. Pemesanan dilakukan penghuni dan pengelola.</p>
          )}
        </aside>
      </div>

      <section aria-labelledby="judul-jadwal">
        <h2 className="seksi-judul" id="judul-jadwal">
          <IconJam size={16} />
          Jadwal booking {hariPilihan[hariKe].label.toLowerCase()}, semua ruang
          <span className="chip-jumlah">{mendatang} mendatang</span>
        </h2>
        {jadwalHari.length === 0 ? (
          <KeadaanKosong ikon={<IconRuang size={26} />} judul="Belum ada booking" isi="Semua ruang kosong di hari ini. Pilih ruang dan jam di atas untuk memesan." />
        ) : (
          <ul className="jadwal">
            {jadwalHari.map((b) => (
              <li key={b.id} id={`item-${b.id}`} className={`jadwal-item rise${fokusId === b.id ? ' is-fokus' : ''}`}>
                <span className="jadwal-jam">
                  {jamMenit(b.mulai)}
                  <small>{jamMenit(b.selesai)}</small>
                </span>
                <span className="jadwal-isi">
                  <strong>{RUANG[b.ruang].nama}</strong>
                  <span className="meta-teks">
                    <IconOrang size={13} /> {b.nama} · {b.keperluan}
                  </span>
                  <span className="meta-teks">
                    <IconLokasi size={13} /> {RUANG[b.ruang].lokasi}
                  </span>
                </span>
                {(b.milikku || peran === 'pengelola') && (
                  <button type="button" className="icon-btn icon-btn--bahaya" aria-label={`Batalkan booking ${RUANG[b.ruang].nama} ${b.nama}`} title="Batalkan" onClick={() => batal(b.id, b.nama, RUANG[b.ruang].nama)}>
                    <IconSampah size={17} />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

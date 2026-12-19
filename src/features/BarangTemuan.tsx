import { useEffect, useMemo, useState, type FormEvent } from 'react'
import type { Barang, JenisBarang, Peran, Temuan } from '../types'
import { JENIS_BARANG, ikonJenis } from '../components/Badges'
import { Field, PilihChip } from '../components/Form'
import { CentangSukses, IconCentang, IconGembok, IconJam, IconKotak, IconLokasi, IconOrang, IconSihir, IconTambah } from '../components/Icons'
import { KeadaanKosong, Sorot } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { FotoKartu, PilihFoto, type StatusFoto } from '../components/PilihFoto'
import { MODE_ASLI } from '../lib/supabase'
import { SAYA, cocokkan, kodeKlaim, periksaKlaim } from '../lib/asrama'
import { useBoard } from '../lib/store'
import { waktuRelatif } from '../lib/time'
import { PanelBarang } from './Barang'

type Sub = 'hilang' | 'temuan'
const MAKS_PERCOBAAN = 3

interface Props {
  peran: Peran
  sekarang: number
  fokusId: string | null
  kata: string
  onLapor: (b: Omit<Barang, 'dilaporkan' | 'status'>) => void
  onKetemu: (b: Barang, catatan: string) => void
  onCariLagi: (b: Barang) => void
  onHapus: (b: Barang) => void
}

export function PanelBarangTemuan(props: Props) {
  const { peran, sekarang, fokusId } = props
  const { state, dispatch, klaim: periksa } = useBoard()
  const toast = useToast()
  const [sub, setSub] = useState<Sub>('hilang')
  const [klaim, setKlaim] = useState<{ t: Temuan; b?: Barang } | null>(null)
  const [formTemuan, setFormTemuan] = useState(false)

  useEffect(() => {
    if (fokusId && state.temuan.some((t) => t.id === fokusId)) setSub('temuan')
    else if (fokusId && state.barang.some((b) => b.id === fokusId)) setSub('hilang')
  }, [fokusId, state.temuan, state.barang])

  const pasangan = useMemo(() => cocokkan(state.barang, state.temuan), [state.barang, state.temuan])
  const relevan = pasangan.filter((p) => peran !== 'penghuni' || state.barang.find((b) => b.id === p.hilangId)?.pelapor === SAYA.nama)
  const dicari = state.barang.filter((b) => b.status === 'dicari').length
  const disimpan = state.temuan.filter((t) => t.status !== 'diserahkan').length

  const buka = (t: Temuan, b?: Barang) => {
    setSub('temuan')
    if (peran === 'penghuni') setKlaim({ t, b })
    else setSub('temuan')
  }

  return (
    <div className="panel-isi">
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Jenis laporan barang">
          <button type="button" className="chip" aria-pressed={sub === 'hilang'} data-aktif={sub === 'hilang' || undefined} onClick={() => setSub('hilang')}>
            Barang hilang<span className="chip-jumlah">{dicari}</span>
          </button>
          <button type="button" className="chip" aria-pressed={sub === 'temuan'} data-aktif={sub === 'temuan' || undefined} onClick={() => setSub('temuan')}>
            Barang ditemukan<span className="chip-jumlah">{disimpan}</span>
          </button>
        </div>
        {sub === 'temuan' && peran !== 'pengelola' && (
          <button type="button" className="btn btn--utama" onClick={() => setFormTemuan(true)}>
            <IconTambah size={16} />
            Lapor barang temuan
          </button>
        )}
      </div>

      {relevan.length > 0 && (
        <section className="saran" aria-labelledby="judul-saran">
          <h2 className="seksi-judul" id="judul-saran">
            <IconSihir size={16} />
            Saran pencocokan otomatis
          </h2>
          <ul className="saran-daftar">
            {relevan.slice(0, 3).map((p) => {
              const b = state.barang.find((x) => x.id === p.hilangId)
              const t = state.temuan.find((x) => x.id === p.temuanId)
              if (!b || !t) return null
              return (
                <li key={`${p.hilangId}-${p.temuanId}`} className="saran-item">
                  <span className="saran-skor" aria-label={`${p.skor} persen mirip`}>
                    {p.skor}
                    <small>%</small>
                  </span>
                  <span className="saran-teks">
                    <strong>
                      {b.nama} <span aria-hidden="true">↔</span> {t.nama}
                    </strong>
                    <span className="meta-teks">
                      Dilaporkan hilang oleh {b.pelapor}. Ditemukan di {t.lokasiTemu}. {p.alasan.join(' · ')}.
                    </span>
                  </span>
                  <button type="button" className="btn" onClick={() => buka(t, b)}>
                    {peran === 'penghuni' ? 'Cek dan klaim' : 'Lihat temuan'}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      )}

      {sub === 'hilang' ? (
        <PanelBarang
          data={state.barang}
          sekarang={sekarang}
          peran={peran}
          pasangan={pasangan}
          temuan={state.temuan}
          fokusId={fokusId}
          kata={props.kata}
          onLihatTemuan={buka}
          onLapor={props.onLapor}
          onKetemu={props.onKetemu}
          onCariLagi={props.onCariLagi}
          onHapus={props.onHapus}
        />
      ) : (
        <DaftarTemuan peran={peran} sekarang={sekarang} fokusId={fokusId} kata={props.kata} pasangan={pasangan} onKlaim={(t) => setKlaim({ t })} onFormBaru={() => setFormTemuan(true)} />
      )}

      <ModalKlaim
        data={klaim}
        onTutup={() => setKlaim(null)}
        onKirim={async (t, barang, teks) => {
          const hasil = await periksa(t, barang?.id ?? '', teks)
          if (hasil.lolos) {
            toast(`Klaim terverifikasi. Ambil di ${t.lokasiSimpan} dengan kode ${hasil.kode}.`)
            setKlaim(null)
            return hasil
          }
          toast(hasil.sisa > 0 ? `Ciri khusus belum cocok. Sisa percobaan ${hasil.sisa}.` : 'Percobaan habis. Datang ke pos satpam dengan KTM.', { nada: 'bahaya' })
          return hasil
        }}
      />
      <FormTemuan
        open={formTemuan}
        onTutup={() => setFormTemuan(false)}
        peran={peran}
        onSimpan={(d) => {
          dispatch({ type: 'temuan/tambah', data: d })
          toast('Barang temuan dicatat. Pemilik akan dicocokkan otomatis.')
          setFormTemuan(false)
          setSub('temuan')
        }}
      />
    </div>
  )
}

function DaftarTemuan({ peran, sekarang, fokusId, kata, pasangan, onKlaim, onFormBaru }: { peran: Peran; sekarang: number; fokusId: string | null; kata: string; pasangan: { temuanId: string; skor: number }[]; onKlaim: (t: Temuan) => void; onFormBaru: () => void }) {
  const { state, dispatch } = useBoard()
  const toast = useToast()
  const daftar = useMemo(
    () => [...state.temuan].sort((a, b) => (a.status === 'diserahkan' ? 1 : 0) - (b.status === 'diserahkan' ? 1 : 0) || b.waktuTemu - a.waktuTemu),
    [state.temuan],
  )
  if (daftar.length === 0) {
    return (
      <KeadaanKosong
        ikon={<IconKotak size={26} />}
        judul="Belum ada barang temuan"
        isi="Kalau kamu menemukan barang milik orang lain, catat di sini supaya pemiliknya bisa mengklaim."
        aksi={
          peran !== 'pengelola' ? (
            <button type="button" className="btn btn--utama" onClick={onFormBaru}>
              <IconTambah size={16} />
              Lapor barang temuan
            </button>
          ) : undefined
        }
      />
    )
  }
  return (
    <div className="grid grid--barang">
      {daftar.map((t, i) => {
        const sayaKlaim = t.klaimOleh === SAYA.nama
        const terkunci = t.percobaan >= MAKS_PERCOBAAN && t.status === 'disimpan'
        const mirip = pasangan.find((p) => p.temuanId === t.id)
        return (
          <article
            key={t.id}
            id={`item-${t.id}`}
            className={`kartu barang rise${t.status === 'diserahkan' ? ' is-selesai' : ''}${fokusId === t.id ? ' is-fokus' : ''}`}
            style={{ ['--i' as string]: Math.min(i, 10) }}
          >
            <div className="barang-atas">
              <span className="barang-ikon" aria-hidden="true">{ikonJenis(t.jenis, 22)}</span>
              <div className="barang-judul">
                <h3 className="kartu-judul"><Sorot teks={t.nama} kata={kata} /></h3>
                <span className="meta-teks">{t.jenis}</span>
              </div>
              {t.status === 'diserahkan' ? (
                <span className="badge badge--ketemu"><CentangSukses size={13} />Sudah diserahkan</span>
              ) : t.status === 'diklaim' ? (
                <span className="badge badge--dicari">Klaim terverifikasi</span>
              ) : (
                <span className="badge badge--fasilitas">Disimpan</span>
              )}
            </div>
            <FotoKartu url={t.fotoUrl} nama={t.nama} />
            <p className="kartu-isi kartu-isi--penuh"><Sorot teks={t.ciri} kata={kata} /></p>
            <ul className="info-daftar">
              <li><IconLokasi size={15} /><span>Ditemukan di {t.lokasiTemu}</span></li>
              <li><IconGembok size={15} /><span>Disimpan di <strong>{t.lokasiSimpan}</strong></span></li>
              <li><IconJam size={15} />Ditemukan {waktuRelatif(t.waktuTemu, sekarang)}</li>
              <li><IconOrang size={15} />Penemu: {t.penemu}</li>
            </ul>
            <p className="rahasia-info">
              <IconGembok size={14} />
              Ciri pembeda disembunyikan. Pemilik sebenarnya yang bisa menyebutkannya.
            </p>

            {peran !== 'penghuni' && t.status !== 'diserahkan' && (
              <div className="rahasia">
                <span className="rahasia-label"><IconGembok size={13} /> Ciri rahasia, hanya petugas</span>
                <span>{t.ciriRahasia}</span>
              </div>
            )}

            {t.status === 'diklaim' && (
              <div className="catatan catatan--klaim">
                <IconCentang size={15} strokeWidth={2.5} />
                <span>
                  {sayaKlaim ? (
                    <>
                      Ambil di {t.lokasiSimpan}. Kode klaimmu: <strong className="mono">{t.kodeKlaim}</strong>
                    </>
                  ) : peran === 'penghuni' ? (
                    'Sedang diklaim penghuni lain.'
                  ) : (
                    <>
                      Diklaim {t.klaimOleh}. Serahkan dengan kode <strong className="mono">{t.kodeKlaim}</strong>
                    </>
                  )}
                </span>
              </div>
            )}

            <div className="barang-aksi">
              {peran === 'penghuni' && t.status === 'disimpan' && (
                <button type="button" className="btn btn--utama" disabled={terkunci} onClick={() => onKlaim(t)}>
                  <IconSihir size={16} />
                  {terkunci ? 'Klaim terkunci, datang ke pos' : mirip ? `Ini barang saya (${mirip.skor}% mirip)` : 'Ini barang saya'}
                </button>
              )}
              {peran === 'pos' && t.status === 'diklaim' && (
                <button
                  type="button"
                  className="btn btn--sukses"
                  onClick={() => {
                    dispatch({ type: 'temuan/serahkan', id: t.id })
                    toast(`${t.nama} diserahkan ke ${t.klaimOleh}. Laporan hilangnya otomatis ditandai ketemu.`)
                  }}
                >
                  <IconCentang size={16} strokeWidth={2.5} />
                  Tandai diserahkan
                </button>
              )}
              {peran === 'pos' && t.status === 'disimpan' && <span className="meta-teks">Menunggu klaim. {t.percobaan} percobaan salah.</span>}
            </div>
          </article>
        )
      })}
    </div>
  )
}

function ModalKlaim({ data, onTutup, onKirim }: { data: { t: Temuan; b?: Barang } | null; onTutup: () => void; onKirim: (t: Temuan, b: Barang | undefined, teks: string) => Promise<{ lolos: boolean; sisa: number }> }) {
  const { state } = useBoard()
  const [teks, setTeks] = useState('')
  const [pilih, setPilih] = useState('')
  const [galat, setGalat] = useState('')
  const [goyang, setGoyang] = useState(0)
  const milikku = state.barang.filter((b) => b.pelapor === SAYA.nama && b.status === 'dicari')
  const t = data ? (state.temuan.find((x) => x.id === data.t.id) ?? data.t) : null
  const barangId = pilih || data?.b?.id || milikku[0]?.id || ''

  const tutup = () => {
    onTutup()
    setTeks('')
    setGalat('')
    setPilih('')
  }
  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    if (!t) return
    if (teks.trim().length < 8) {
      setGalat('Sebutkan ciri khusus yang hanya pemilik tahu, minimal satu kalimat.')
      setGoyang((n) => n + 1)
      return
    }
    const hasil = await onKirim(t, state.barang.find((b) => b.id === barangId), teks)
    if (!hasil.lolos) {
      setGalat(hasil.sisa > 0 ? `Belum cocok dengan ciri yang dipegang petugas. Sisa percobaan ${hasil.sisa}.` : 'Percobaan habis. Datang ke pos satpam dengan KTM.')
      setGoyang((n) => n + 1)
    } else {
      setTeks('')
      setGalat('')
      setPilih('')
    }
  }

  return (
    <Modal
      open={data !== null}
      onClose={tutup}
      title="Klaim barang temuan"
      subtitle={t ? `${t.nama}, disimpan di ${t.lokasiSimpan}` : undefined}
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button type="submit" form="form-klaim" className="btn btn--utama" disabled={!!t && t.percobaan >= MAKS_PERCOBAAN}>
            Periksa klaim
          </button>
        </>
      }
    >
      {t && (
        <form id="form-klaim" className="form" onSubmit={kirim} noValidate>
          <p className="konfirmasi-isi">
            Ciri umum yang tampil di papan: <em>{t.ciri}</em>
          </p>
          <div className="rahasia-info rahasia-info--besar">
            <IconGembok size={16} />
            <span>Papan tidak menampilkan ciri pembeda barang ini. Sebutkan satu atau dua hal yang hanya pemilik tahu, misalnya tanda kecil, isi, atau kerusakan.</span>
          </div>
          {milikku.length > 0 && (
            <Field label="Terkait laporan hilangmu">
              {(p) => (
                <select {...p} className="input" value={barangId} onChange={(e) => setPilih(e.target.value)}>
                  {milikku.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.nama}
                    </option>
                  ))}
                  <option value="">Tidak ada laporan, aku belum sempat lapor</option>
                </select>
              )}
            </Field>
          )}
          <Field label="Ciri khusus yang hanya kamu tahu" wajib error={galat} goyang={goyang}>
            {(p) => <textarea {...p} className="input input--area" rows={3} value={teks} maxLength={200} placeholder="Contoh: ada tanda kecil di bagian dalam dan sesuatu yang terikat di gagang" onChange={(e) => setTeks(e.target.value)} data-autofocus />}
          </Field>
          <p className="petunjuk">Maksimal {MAKS_PERCOBAAN} percobaan per barang. Sudah dicoba {t.percobaan} kali.</p>
        </form>
      )}
    </Modal>
  )
}

function FormTemuan({ open, onTutup, peran, onSimpan }: { open: boolean; onTutup: () => void; peran: Peran; onSimpan: (d: Omit<Temuan, 'id' | 'status' | 'percobaan'>) => void }) {
  const [nama, setNama] = useState('')
  const [jenis, setJenis] = useState<JenisBarang>('Perlengkapan')
  const [ciri, setCiri] = useState('')
  const [rahasia, setRahasia] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [simpan, setSimpan] = useState('Pos satpam, rak temuan')
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)
  const [foto, setFoto] = useState<StatusFoto | null>(null)
  const [mengirim, setMengirim] = useState(false)

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    if (mengirim) return
    const g: Record<string, string> = {}
    if (nama.trim().length < 3) g.nama = 'Tulis nama barangnya.'
    if (ciri.trim().length < 6) g.ciri = 'Tulis ciri umum yang boleh dilihat semua orang.'
    if (rahasia.trim().length < 6) g.rahasia = 'Isi ciri pembeda supaya pemilik bisa diverifikasi.'
    if (lokasi.trim().length < 3) g.lokasi = 'Isi tempat kamu menemukannya.'
    setGalat(g)
    if (Object.keys(g).length) {
      setGoyang((n) => n + 1)
      return
    }
    let fotoPath: string | undefined
    if (foto?.ada) {
      setMengirim(true)
      try {
        fotoPath = (await foto.unggah()) ?? undefined
      } catch (err) {
        setGalat({ foto: err instanceof Error ? err.message : 'Foto gagal diunggah.' })
        setMengirim(false)
        return
      }
      setMengirim(false)
    }
    onSimpan({
      fotoPath,
      nama: nama.trim(),
      jenis,
      ciri: ciri.trim(),
      ciriRahasia: rahasia.trim(),
      lokasiTemu: lokasi.trim(),
      lokasiSimpan: simpan,
      waktuTemu: Date.now(),
      penemu: peran === 'pos' ? (MODE_ASLI ? `${SAYA.nama}, petugas pos` : 'Pak Wahyu, satpam') : `${SAYA.nama}, kamar ${SAYA.kamar}`,
    })
    setNama('')
    setCiri('')
    setRahasia('')
    setLokasi('')
    setGalat({})
    foto?.reset()
  }

  return (
    <Modal
      open={open}
      onClose={onTutup}
      title="Lapor barang temuan"
      subtitle="Pemilik akan dicocokkan otomatis dengan laporan barang hilang."
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-temuan" className="btn btn--utama" disabled={mengirim}>
            {mengirim ? 'Mengunggah foto' : 'Catat temuan'}
          </button>
        </>
      }
    >
      <form id="form-temuan" className="form" onSubmit={kirim} noValidate>
        <Field label="Nama barang" wajib error={galat.nama} goyang={goyang}>
          {(p) => <input {...p} className="input" value={nama} maxLength={70} placeholder="Contoh: Payung lipat hitam" onChange={(e) => setNama(e.target.value)} data-autofocus />}
        </Field>
        <div className="field">
          <span className="field-label">Jenis barang</span>
          <PilihChip label="Jenis barang" nilai={jenis} onUbah={setJenis} pilihan={JENIS_BARANG.map((j) => ({ id: j, label: j }))} />
        </div>
        <Field label="Ciri umum (tampil di papan)" wajib error={galat.ciri} goyang={goyang}>
          {(p) => <textarea {...p} className="input input--area" rows={2} value={ciri} maxLength={200} placeholder="Warna, ukuran, merek" onChange={(e) => setCiri(e.target.value)} />}
        </Field>
        <Field label="Ciri pembeda (disembunyikan)" wajib error={galat.rahasia} goyang={goyang} hint="Hanya petugas yang melihat ini. Dipakai untuk memeriksa pemilik yang mengklaim.">
          {(p) => <textarea {...p} className="input input--area" rows={2} value={rahasia} maxLength={200} placeholder="Tanda kecil, isi, atau kerusakan yang tidak kelihatan sekilas" onChange={(e) => setRahasia(e.target.value)} />}
        </Field>
        <PilihFoto aturan="Semua penghuni bisa melihat foto ini. Jangan perlihatkan ciri pembeda yang kamu sembunyikan di atas." kontrol={setFoto} />
        {galat.foto && <p className="field-error" role="alert">{galat.foto}</p>}
        <div className="form-baris">
          <Field label="Ditemukan di" wajib error={galat.lokasi} goyang={goyang}>
            {(p) => <input {...p} className="input" value={lokasi} maxLength={70} placeholder="Contoh: Ruang cuci lantai 1" onChange={(e) => setLokasi(e.target.value)} />}
          </Field>
          <div className="field">
            <span className="field-label">Disimpan di</span>
            <PilihChip label="Lokasi simpan" nilai={simpan} onUbah={setSimpan} pilihan={['Pos satpam, rak temuan', 'Ruang pengurus'].map((x) => ({ id: x, label: x }))} />
          </div>
        </div>
      </form>
    </Modal>
  )
}

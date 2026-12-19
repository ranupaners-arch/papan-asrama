import { useMemo, useState, type FormEvent } from 'react'
import type { KategoriRusak, Laporan, Peran, StatusLaporan, Urgensi } from '../types'
import { Field, PilihChip } from '../components/Form'
import { CentangSukses, IconAlat, IconCentang, IconJam, IconLokasi, IconOrang, IconPanahKanan, IconPulihkan, IconTambah } from '../components/Icons'
import { AngkaHalus, KeadaanKosong, Sorot } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { SAYA, laporanMirip } from '../lib/asrama'
import { useBoard } from '../lib/store'
import { waktuRelatif } from '../lib/time'

export const NAMA_KATEGORI: Record<KategoriRusak, string> = { listrik: 'Listrik', air: 'Air', fasilitas: 'Fasilitas' }
const NAMA_URGENSI: Record<Urgensi, string> = { rendah: 'Bisa menunggu', sedang: 'Mengganggu', tinggi: 'Mendesak' }
const NAMA_STATUS: Record<StatusLaporan, string> = { baru: 'Baru', ditangani: 'Ditangani', selesai: 'Selesai' }
const URUT_STATUS: StatusLaporan[] = ['baru', 'ditangani', 'selesai']

function StatusLap({ status }: { status: StatusLaporan }) {
  return (
    <span className={`badge badge--lap-${status}`} key={status}>
      {status === 'selesai' ? <CentangSukses size={13} /> : status === 'ditangani' ? <IconAlat size={13} /> : <span className="denyut" aria-hidden="true" />}
      {NAMA_STATUS[status]}
    </span>
  )
}

function Langkah({ status }: { status: StatusLaporan }) {
  const i = URUT_STATUS.indexOf(status)
  return (
    <ol className="langkah" aria-label={`Tahap laporan: ${NAMA_STATUS[status]}`}>
      {URUT_STATUS.map((s, n) => (
        <li key={s} data-selesai={n < i || undefined} data-sekarang={n === i || undefined}>
          <span className="langkah-titik" aria-hidden="true" />
          {NAMA_STATUS[s]}
        </li>
      ))}
    </ol>
  )
}

interface Props {
  peran: Peran
  sekarang: number
  fokusId: string | null
  kata: string
}

export function PanelKerusakan({ peran, sekarang, fokusId, kata }: Props) {
  const { state, dispatch } = useBoard()
  const toast = useToast()
  const [saring, setSaring] = useState<'semua' | StatusLaporan>('semua')
  const [form, setForm] = useState(false)
  const [riwayat, setRiwayat] = useState<string | null>(null)
  const [catatan, setCatatan] = useState<{ l: Laporan; ke: StatusLaporan } | null>(null)

  const urutan = (l: Laporan) => (l.status === 'selesai' ? 3 : l.urgensi === 'tinggi' ? 0 : l.urgensi === 'sedang' ? 1 : 2)
  const daftar = useMemo(
    () =>
      state.laporan
        .filter((l) => saring === 'semua' || l.status === saring)
        .sort((a, b) => urutan(a) - urutan(b) || b.terdampak - a.terdampak || b.waktu - a.waktu),
    [state.laporan, saring],
  )
  const hitung = (s: 'semua' | StatusLaporan) => (s === 'semua' ? state.laporan.length : state.laporan.filter((l) => l.status === s).length)
  const totalTerdampak = state.laporan.filter((l) => l.status !== 'selesai').reduce((n, l) => n + l.terdampak, 0)

  const sama = (l: Laporan) => {
    dispatch({ type: 'laporan/sama', id: l.id })
    toast(l.saya ? 'Kamu tidak lagi ditandai terdampak' : `Tercatat. Sekarang ${l.terdampak + 1} penghuni terdampak, tidak perlu lapor ulang.`, { nada: l.saya ? 'info' : 'sukses' })
  }

  const ubahStatus = (l: Laporan, ke: StatusLaporan, cat?: string) => {
    dispatch({ type: 'laporan/status', id: l.id, status: ke, catatan: cat })
    toast(`Status "${l.judul}" jadi ${NAMA_STATUS[ke].toLowerCase()}. Penghuni diberi tahu.`)
  }

  return (
    <div className="panel-isi">
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Saring laporan">
          {(['semua', ...URUT_STATUS] as const).map((s) => (
            <button key={s} type="button" className="chip" aria-pressed={saring === s} data-aktif={saring === s || undefined} onClick={() => setSaring(s)}>
              {s === 'semua' ? 'Semua' : NAMA_STATUS[s]}
              <span className="chip-jumlah">{hitung(s)}</span>
            </button>
          ))}
        </div>
        {peran === 'penghuni' && (
          <button type="button" className="btn btn--utama" onClick={() => setForm(true)}>
            <IconTambah size={16} />
            Lapor kerusakan
          </button>
        )}
      </div>

      <p className="petunjuk anti-duplikat">
        <IconOrang size={15} />
        Satu masalah, satu laporan. Kalau sudah ada, tekan <strong>Saya juga mengalami</strong>. {totalTerdampak} penghuni terdampak laporan yang masih terbuka.
      </p>

      {daftar.length === 0 ? (
        <KeadaanKosong
          ikon={<IconAlat size={26} />}
          judul={saring === 'semua' ? 'Belum ada laporan kerusakan' : `Tidak ada laporan berstatus ${NAMA_STATUS[saring as StatusLaporan].toLowerCase()}`}
          isi="Kalau ada lampu mati, keran bocor, atau fasilitas rusak, lapor di sini supaya cukup sekali."
          aksi={
            peran === 'penghuni' ? (
              <button type="button" className="btn btn--utama" onClick={() => setForm(true)}>
                <IconTambah size={16} />
                Lapor kerusakan
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid--barang">
          {daftar.map((l, i) => (
            <article
              key={l.id}
              id={`item-${l.id}`}
              className={`kartu laporan rise${l.status === 'selesai' ? ' is-selesai' : ''}${fokusId === l.id ? ' is-fokus' : ''}`}
              style={{ ['--i' as string]: Math.min(i, 10) }}
            >
              <div className="kartu-atas">
                <span className={`badge badge--rusak-${l.kategori}`}>{NAMA_KATEGORI[l.kategori]}</span>
                <span className={`badge badge--urgensi-${l.urgensi}`}>{NAMA_URGENSI[l.urgensi]}</span>
                <span className="baru-kanan">
                  <StatusLap status={l.status} />
                </span>
              </div>
              <h3 className="kartu-judul">
                <Sorot teks={l.judul} kata={kata} />
              </h3>
              <p className="kartu-isi kartu-isi--penuh">
                <Sorot teks={l.deskripsi} kata={kata} />
              </p>
              <ul className="info-daftar">
                <li>
                  <IconLokasi size={15} />
                  <Sorot teks={l.lokasi} kata={kata} />
                </li>
                <li>
                  <IconJam size={15} />
                  Dilaporkan {l.pelapor} {waktuRelatif(l.waktu, sekarang)}
                </li>
              </ul>
              <Langkah status={l.status} />
              <div className="terdampak">
                <span className="terdampak-angka">
                  <AngkaHalus nilai={l.terdampak} />
                </span>
                <span className="terdampak-teks">
                  penghuni terdampak
                  {l.saya && <small>termasuk kamu</small>}
                </span>
                {peran === 'penghuni' && l.status !== 'selesai' && (
                  <button type="button" className={`btn ${l.saya ? 'btn--tipis' : 'btn--utama'}`} aria-pressed={l.saya} onClick={() => sama(l)}>
                    {l.saya ? (
                      <>
                        <CentangSukses size={15} />
                        Kamu terdampak
                      </>
                    ) : (
                      <>
                        <IconOrang size={16} />
                        Saya juga mengalami
                      </>
                    )}
                  </button>
                )}
              </div>

              {peran === 'pengelola' && (
                <div className="aksi-status">
                  {l.status === 'baru' && (
                    <button type="button" className="btn btn--utama" onClick={() => setCatatan({ l, ke: 'ditangani' })}>
                      <IconAlat size={16} />
                      Mulai tangani
                    </button>
                  )}
                  {l.status === 'ditangani' && (
                    <button type="button" className="btn btn--sukses" onClick={() => setCatatan({ l, ke: 'selesai' })}>
                      <IconCentang size={16} strokeWidth={2.5} />
                      Tandai selesai
                    </button>
                  )}
                  {l.status === 'selesai' && (
                    <button type="button" className="btn btn--tipis" onClick={() => ubahStatus(l, 'baru')}>
                      <IconPulihkan size={16} />
                      Buka lagi
                    </button>
                  )}
                </div>
              )}

              <button type="button" className="tautan-kecil" aria-expanded={riwayat === l.id} onClick={() => setRiwayat(riwayat === l.id ? null : l.id)}>
                <IconPanahKanan size={13} className={riwayat === l.id ? 'putar' : ''} />
                Riwayat ({l.riwayat.length})
              </button>
              {riwayat === l.id && (
                <ol className="riwayat">
                  {[...l.riwayat].reverse().map((r, n) => (
                    <li key={n}>
                      <strong>{NAMA_STATUS[r.status]}</strong> <span className="meta-teks">{waktuRelatif(r.waktu, sekarang)}</span>
                      {r.catatan && <span className="riwayat-cat">{r.catatan}</span>}
                    </li>
                  ))}
                </ol>
              )}
            </article>
          ))}
        </div>
      )}

      <FormLapor
        open={form}
        laporan={state.laporan}
        onTutup={() => setForm(false)}
        onGabung={(l) => {
          if (!l.saya) dispatch({ type: 'laporan/sama', id: l.id })
          toast(`Digabung ke laporan yang sudah ada. ${l.saya ? l.terdampak : l.terdampak + 1} penghuni terdampak.`)
          setForm(false)
          setSaring('semua')
        }}
        onSimpan={(d) => {
          dispatch({ type: 'laporan/tambah', data: d })
          toast('Laporan terkirim ke pengelola')
          setForm(false)
          setSaring('semua')
        }}
      />

      <ModalCatatan
        data={catatan}
        onTutup={() => setCatatan(null)}
        onSimpan={(l, ke, cat) => {
          ubahStatus(l, ke, cat)
          setCatatan(null)
        }}
      />
    </div>
  )
}

function ModalCatatan({ data, onTutup, onSimpan }: { data: { l: Laporan; ke: StatusLaporan } | null; onTutup: () => void; onSimpan: (l: Laporan, ke: StatusLaporan, cat?: string) => void }) {
  const [cat, setCat] = useState('')
  const tutup = () => {
    onTutup()
    setCat('')
  }
  return (
    <Modal
      open={data !== null}
      onClose={tutup}
      title={data?.ke === 'selesai' ? 'Tandai selesai?' : 'Mulai tangani laporan?'}
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className={`btn ${data?.ke === 'selesai' ? 'btn--sukses' : 'btn--utama'}`}
            data-autofocus
            onClick={() => {
              if (data) onSimpan(data.l, data.ke, cat.trim() || undefined)
              setCat('')
            }}
          >
            {data?.ke === 'selesai' ? 'Ya, selesai' : 'Ya, tangani'}
          </button>
        </>
      }
    >
      {data && (
        <div className="form">
          <p className="konfirmasi-isi">
            <strong>{data.l.judul}</strong>. {data.l.terdampak} penghuni terdampak akan menerima notifikasi perubahan status.
          </p>
          <Field label="Catatan untuk penghuni" hint="Misalnya kapan teknisi datang atau apa yang sudah diganti.">
            {(p) => <input {...p} className="input" value={cat} maxLength={120} onChange={(e) => setCat(e.target.value)} />}
          </Field>
        </div>
      )}
    </Modal>
  )
}

function FormLapor({
  open,
  laporan,
  onTutup,
  onSimpan,
  onGabung,
}: {
  open: boolean
  laporan: Laporan[]
  onTutup: () => void
  onSimpan: (d: Omit<Laporan, 'id' | 'waktu' | 'status' | 'terdampak' | 'saya' | 'riwayat'>) => void
  onGabung: (l: Laporan) => void
}) {
  const [lantai, setLantai] = useState<'1' | '2' | '3'>('3')
  const [lokasi, setLokasi] = useState('')
  const [kategori, setKategori] = useState<KategoriRusak>('air')
  const [urgensi, setUrgensi] = useState<Urgensi>('sedang')
  const [deskripsi, setDeskripsi] = useState('')
  const [tetapBaru, setTetapBaru] = useState(false)
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)

  const mirip = useMemo(() => laporanMirip(laporan, { kategori, lantai: Number(lantai), lokasi, deskripsi }), [laporan, kategori, lantai, lokasi, deskripsi])
  const adaMirip = mirip.length > 0 && !tetapBaru

  const reset = () => {
    setLokasi('')
    setDeskripsi('')
    setTetapBaru(false)
    setGalat({})
  }

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    if (adaMirip) {
      onGabung(mirip[0])
      reset()
      return
    }
    const g: Record<string, string> = {}
    if (lokasi.trim().length < 3) g.lokasi = 'Tulis lokasinya, misalnya "Kamar mandi lantai 3".'
    if (deskripsi.trim().length < 10) g.deskripsi = 'Ceritakan masalahnya dalam satu atau dua kalimat.'
    setGalat(g)
    if (Object.keys(g).length) {
      setGoyang((n) => n + 1)
      return
    }
    const kalimat = deskripsi.trim().split(/(?<=[.!?])\s/)[0]
    const judul = kalimat.length > 64 ? `${kalimat.slice(0, 64).replace(/\s+\S*$/, '')}...` : kalimat.replace(/[.]$/, '')
    onSimpan({
      judul: judul.charAt(0).toUpperCase() + judul.slice(1),
      lokasi: lokasi.trim(),
      lantai: Number(lantai) as 1 | 2 | 3,
      kategori,
      urgensi,
      deskripsi: deskripsi.trim(),
      pelapor: SAYA.nama,
    })
    reset()
  }

  const tutup = () => {
    onTutup()
  }

  return (
    <Modal
      open={open}
      onClose={tutup}
      title="Lapor kerusakan"
      subtitle="Papan mengecek dulu apakah masalah yang sama sudah dilaporkan."
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button type="submit" form="form-lapor" className="btn btn--utama">
            {adaMirip ? 'Saya juga mengalami' : 'Kirim laporan'}
          </button>
        </>
      }
    >
      <form id="form-lapor" className="form" onSubmit={kirim} noValidate>
        <div className="field">
          <span className="field-label">Kategori</span>
          <PilihChip label="Kategori kerusakan" nilai={kategori} onUbah={(k) => { setKategori(k); setTetapBaru(false) }} pilihan={(Object.keys(NAMA_KATEGORI) as KategoriRusak[]).map((k) => ({ id: k, label: NAMA_KATEGORI[k] }))} />
        </div>
        <div className="form-baris">
          <div className="field">
            <span className="field-label">Lantai</span>
            <PilihChip label="Lantai" nilai={lantai} onUbah={(l) => { setLantai(l); setTetapBaru(false) }} pilihan={[{ id: '1', label: 'Lantai 1' }, { id: '2', label: 'Lantai 2' }, { id: '3', label: 'Lantai 3' }]} />
          </div>
          <Field label="Lokasi" wajib error={galat.lokasi} goyang={goyang}>
            {(p) => <input {...p} className="input" value={lokasi} maxLength={70} placeholder="Contoh: Kamar mandi lantai 3" onChange={(e) => { setLokasi(e.target.value); setTetapBaru(false) }} data-autofocus />}
          </Field>
        </div>
        <Field label="Apa yang rusak?" wajib error={galat.deskripsi} goyang={goyang}>
          {(p) => <textarea {...p} className="input input--area" rows={3} value={deskripsi} maxLength={280} placeholder="Contoh: Air tidak mengalir di keran dan shower sejak pagi" onChange={(e) => { setDeskripsi(e.target.value); setTetapBaru(false) }} />}
        </Field>
        <div className="field">
          <span className="field-label">Tingkat urgensi</span>
          <PilihChip label="Tingkat urgensi" nilai={urgensi} onUbah={setUrgensi} pilihan={(Object.keys(NAMA_URGENSI) as Urgensi[]).map((u) => ({ id: u, label: NAMA_URGENSI[u] }))} />
        </div>

        {mirip.length > 0 && (
          <div className="mirip" role="status">
            <p className="mirip-judul">
              <IconAlat size={16} />
              {tetapBaru ? 'Laporan serupa yang sudah ada' : 'Sepertinya masalah ini sudah dilaporkan'}
            </p>
            <ul>
              {mirip.slice(0, 2).map((l) => (
                <li key={l.id}>
                  <strong>{l.judul}</strong>
                  <span className="meta-teks">
                    {l.terdampak} penghuni terdampak, {NAMA_STATUS[l.status].toLowerCase()}
                  </span>
                </li>
              ))}
            </ul>
            {!tetapBaru ? (
              <button type="button" className="tautan-kecil" onClick={() => setTetapBaru(true)}>
                Bukan, ini masalah yang berbeda
              </button>
            ) : (
              <button type="button" className="tautan-kecil" onClick={() => setTetapBaru(false)}>
                Gabung saja ke laporan itu
              </button>
            )}
          </div>
        )}
      </form>
    </Modal>
  )
}

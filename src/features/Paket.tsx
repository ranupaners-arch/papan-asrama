import { useMemo, useState, type FormEvent } from 'react'
import type { Paket, Peran } from '../types'
import { Field, PilihChip } from '../components/Form'
import { CentangSukses, IconCentang, IconJam, IconPaket, IconTambah } from '../components/Icons'
import { Hitungan, KeadaanKosong, Sorot } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { KURIR, RAK, SAYA, SEMUA_PENGHUNI, kodePaket } from '../lib/asrama'
import { HARI, hariTanggalJam, waktuRelatif } from '../lib/time'
import { useBoard } from '../lib/store'

interface Props {
  peran: Peran
  sekarang: number
  fokusId: string | null
  kata: string
}

function lewat(p: Paket, now: number) {
  return p.status === 'menunggu' && p.batas < now
}
function segera(p: Paket, now: number) {
  return p.status === 'menunggu' && p.batas >= now && p.batas - now < 2 * HARI
}

function KartuPaket({ p, peran, sekarang, fokus, kata, onAmbil, indeks }: { p: Paket; peran: Peran; sekarang: number; fokus: boolean; kata: string; onAmbil: (p: Paket) => void; indeks: number }) {
  const habis = lewat(p, sekarang)
  const dekat = segera(p, sekarang)
  const diambil = p.status === 'diambil'
  return (
    <article
      id={`item-${p.id}`}
      className={`kartu paket rise${diambil ? ' is-selesai' : ''}${habis ? ' paket--lewat' : ''}${fokus ? ' is-fokus' : ''}`}
      style={{ ['--i' as string]: Math.min(indeks, 10) }}
    >
      <div className="paket-atas">
        <span className="paket-rak" aria-label={`Rak ${p.rak}`}>
          <small>Rak</small>
          {p.rak}
        </span>
        <div className="barang-judul">
          <h3 className="kartu-judul">
            <Sorot teks={p.kurir} kata={kata} /> untuk <Sorot teks={p.penerima} kata={kata} />
          </h3>
          <span className="meta-teks">
            Kamar {p.kamar} · resi <span className="mono">{p.resi.slice(-6)}</span>
          </span>
        </div>
        {diambil ? (
          <span className="badge badge--ketemu">
            <CentangSukses size={13} />
            Sudah diambil
          </span>
        ) : habis ? (
          <span className="badge badge--penting">Lewat batas</span>
        ) : dekat ? (
          <span className="badge badge--dicari">Segera ambil</span>
        ) : (
          <span className="badge badge--belum">Belum diambil</span>
        )}
      </div>

      {peran === 'penghuni' && !diambil && (
        <div className="kode-ambil">
          <span className="kode-label">Kode ambil, tunjukkan ke petugas pos</span>
          <span className="kode mono">{p.kode}</span>
        </div>
      )}

      <ul className="info-daftar">
        <li>
          <IconJam size={15} />
          {diambil ? (
            <span>Diambil {p.diambilPada ? waktuRelatif(p.diambilPada, sekarang) : ''}</span>
          ) : (
            <span>
              Tiba {waktuRelatif(p.tiba, sekarang)}. Batas ambil {hariTanggalJam(p.batas)}
              {!habis && (
                <>
                  {' '}
                  (<Hitungan mulai={p.batas} durasiMenit={0} pendek />)
                </>
              )}
            </span>
          )}
        </li>
        {habis && (
          <li className="paket-peringatan">
            {peran === 'pos' ? 'Lewat batas. Siapkan retur ke kurir.' : 'Paket melewati batas dan akan dikembalikan ke kurir.'}
          </li>
        )}
      </ul>

      {peran === 'pos' && !diambil && (
        <div className="barang-aksi">
          <button type="button" className="btn btn--sukses-garis" onClick={() => onAmbil(p)}>
            <IconCentang size={16} strokeWidth={2.25} />
            Tandai diambil
          </button>
        </div>
      )}
    </article>
  )
}

export function PanelPaket({ peran, sekarang, fokusId, kata }: Props) {
  const { state, dispatch } = useBoard()
  const toast = useToast()
  const [ambil, setAmbil] = useState<Paket | null>(null)
  const [catat, setCatat] = useState(false)
  const [riwayat, setRiwayat] = useState(false)

  const menunggu = useMemo(() => state.paket.filter((p) => p.status === 'menunggu').sort((a, b) => a.batas - b.batas), [state.paket])
  const selesai = useMemo(() => state.paket.filter((p) => p.status === 'diambil').sort((a, b) => (b.diambilPada ?? 0) - (a.diambilPada ?? 0)), [state.paket])

  const milikku = menunggu.filter((p) => p.penerima === SAYA.nama)
  const milikkuSelesai = selesai.filter((p) => p.penerima === SAYA.nama)
  const lain = menunggu.length - milikku.length
  const jumlahLewat = menunggu.filter((p) => lewat(p, sekarang)).length

  const tampil = peran === 'penghuni' ? milikku : menunggu
  const riwayatTampil = peran === 'penghuni' ? milikkuSelesai : selesai

  return (
    <div className="panel-isi">
      <div className="toolbar">
        <div className="paket-ringkas">
          <span className="paket-angka">{peran === 'penghuni' ? milikku.length : menunggu.length}</span>
          <span>
            {peran === 'penghuni' ? 'paket menunggu kamu di pos satpam' : 'paket belum diambil di pos satpam'}
            {peran !== 'penghuni' && jumlahLewat > 0 && <strong className="paket-lewat-teks"> · {jumlahLewat} lewat batas</strong>}
          </span>
        </div>
        {peran === 'pos' && (
          <button type="button" className="btn btn--utama" onClick={() => setCatat(true)}>
            <IconTambah size={16} />
            Catat paket baru
          </button>
        )}
      </div>

      {tampil.length === 0 ? (
        <KeadaanKosong
          ikon={<IconPaket size={26} />}
          judul={peran === 'penghuni' ? 'Tidak ada paket untukmu' : 'Rak paket kosong'}
          isi={peran === 'penghuni' ? 'Begitu ada paket di pos satpam, kodenya muncul di sini dan di lonceng notifikasi.' : 'Semua paket sudah diambil. Catat paket baru saat kurir datang.'}
          aksi={
            peran === 'pos' ? (
              <button type="button" className="btn btn--utama" onClick={() => setCatat(true)}>
                <IconTambah size={16} />
                Catat paket baru
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid--barang">
          {tampil.map((p, i) => (
            <KartuPaket key={p.id} p={p} indeks={i} peran={peran} sekarang={sekarang} fokus={fokusId === p.id} kata={kata} onAmbil={setAmbil} />
          ))}
        </div>
      )}

      {peran === 'penghuni' && lain > 0 && (
        <p className="petunjuk paket-lain">
          Ada {lain} paket lain di pos untuk penghuni lain. Namanya tidak ditampilkan di sini demi privasi.
        </p>
      )}

      {riwayatTampil.length > 0 && (
        <section aria-labelledby="judul-riwayat-paket">
          <h2 className="seksi-judul" id="judul-riwayat-paket">
            Sudah diambil
            <button type="button" className="btn btn--tipis" aria-expanded={riwayat} onClick={() => setRiwayat((r) => !r)}>
              {riwayat ? 'Sembunyikan' : `Tampilkan ${riwayatTampil.length}`}
            </button>
          </h2>
          {riwayat && (
            <div className="grid grid--barang">
              {riwayatTampil.map((p, i) => (
                <KartuPaket key={p.id} p={p} indeks={i} peran={peran} sekarang={sekarang} fokus={false} kata={kata} onAmbil={setAmbil} />
              ))}
            </div>
          )}
        </section>
      )}

      <ModalAmbil
        paket={ambil}
        onTutup={() => setAmbil(null)}
        onSelesai={(p) => {
          dispatch({ type: 'paket/ambil', id: p.id })
          toast(`Paket ${p.penerima} (rak ${p.rak}) sudah diserahkan`)
          setAmbil(null)
        }}
      />
      <ModalCatat
        open={catat}
        onTutup={() => setCatat(false)}
        pakai={menunggu.map((p) => p.rak)}
        onSimpan={(d) => {
          dispatch({ type: 'paket/tambah', data: d })
          toast(`Paket ${d.penerima} dicatat di rak ${d.rak}. Penghuni diberi tahu lewat notifikasi.`)
          setCatat(false)
        }}
      />
    </div>
  )
}

function ModalAmbil({ paket, onTutup, onSelesai }: { paket: Paket | null; onTutup: () => void; onSelesai: (p: Paket) => void }) {
  const [kode, setKode] = useState('')
  const [manual, setManual] = useState(false)
  const [galat, setGalat] = useState('')
  const [goyang, setGoyang] = useState(0)

  const tutup = () => {
    onTutup()
    setKode('')
    setManual(false)
    setGalat('')
  }
  const kirim = (e: FormEvent) => {
    e.preventDefault()
    if (!paket) return
    if (!manual && kode.trim().toUpperCase() !== paket.kode) {
      setGalat('Kode tidak cocok. Minta penerima membuka kode di papan, atau cek KTM.')
      setGoyang((n) => n + 1)
      return
    }
    onSelesai(paket)
    setKode('')
    setManual(false)
    setGalat('')
  }

  return (
    <Modal
      open={paket !== null}
      onClose={tutup}
      title="Serahkan paket"
      subtitle={paket ? `${paket.kurir} untuk ${paket.penerima}, kamar ${paket.kamar}, rak ${paket.rak}` : undefined}
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button type="submit" form="form-ambil" className="btn btn--sukses">
            <IconCentang size={16} strokeWidth={2.5} />
            Tandai diambil
          </button>
        </>
      }
    >
      <form id="form-ambil" className="form" onSubmit={kirim} noValidate>
        <Field label="Kode ambil dari penerima" wajib={!manual} error={galat} goyang={goyang} hint="Contoh: B3-4821">
          {(p) => <input {...p} className="input mono" value={kode} disabled={manual} maxLength={12} autoComplete="off" onChange={(e) => setKode(e.target.value)} data-autofocus />}
        </Field>
        <label className="cek">
          <input type="checkbox" checked={manual} onChange={(e) => { setManual(e.target.checked); setGalat('') }} />
          <span className="cek-kotak" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
          <span>
            Penerima lupa kode
            <span className="cek-sub">Periksa KTM atau kartu penghuni, lalu serahkan.</span>
          </span>
        </label>
      </form>
    </Modal>
  )
}

function ModalCatat({ open, onTutup, pakai, onSimpan }: { open: boolean; onTutup: () => void; pakai: string[]; onSimpan: (d: Omit<Paket, 'id' | 'tiba' | 'status'>) => void }) {
  const rakKosong = RAK.find((r) => !pakai.includes(r)) ?? RAK[0]
  const [nama, setNama] = useState('')
  const [kurir, setKurir] = useState(KURIR[0])
  const [resi, setResi] = useState('')
  const [rak, setRak] = useState('')
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)

  const orang = SEMUA_PENGHUNI.find((p) => p.nama.toLowerCase() === nama.trim().toLowerCase())

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    const g: Record<string, string> = {}
    if (!orang) g.nama = 'Nama belum ada di daftar penghuni. Pilih dari saran yang muncul.'
    setGalat(g)
    if (g.nama || !orang) {
      setGoyang((n) => n + 1)
      return
    }
    const r = rak || rakKosong
    const batas = new Date(Date.now() + 7 * HARI)
    batas.setHours(17, 0, 0, 0)
    onSimpan({
      penerima: orang.nama,
      penerimaId: orang.id,
      kamar: orang.kamar,
      kurir,
      resi: resi.trim() || `PKT${Date.now().toString().slice(-8)}`,
      rak: r,
      kode: kodePaket(r),
      batas: batas.getTime(),
    })
    setNama('')
    setResi('')
    setRak('')
    setGalat({})
  }

  return (
    <Modal
      open={open}
      onClose={onTutup}
      title="Catat paket baru"
      subtitle="Penerima langsung dapat notifikasi berisi rak dan kode ambil."
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-catat" className="btn btn--utama">
            Simpan dan beri tahu
          </button>
        </>
      }
    >
      <form id="form-catat" className="form" onSubmit={kirim} noValidate>
        <Field label="Nama penerima" wajib error={galat.nama} goyang={goyang} hint={orang ? `Kamar ${orang.kamar}, lantai ${orang.lantai}` : undefined}>
          {(p) => (
            <>
              <input {...p} className="input" list="daftar-penghuni" value={nama} autoComplete="off" placeholder="Ketik nama, misalnya Rani" onChange={(e) => setNama(e.target.value)} data-autofocus />
              <datalist id="daftar-penghuni">
                {SEMUA_PENGHUNI.map((x) => (
                  <option key={x.nama} value={x.nama}>{`Kamar ${x.kamar}`}</option>
                ))}
              </datalist>
            </>
          )}
        </Field>
        <div className="field">
          <span className="field-label">Kurir</span>
          <PilihChip label="Kurir" nilai={kurir} onUbah={setKurir} pilihan={KURIR.map((k) => ({ id: k, label: k }))} />
        </div>
        <div className="form-baris">
          <Field label="Nomor resi">
            {(p) => <input {...p} className="input mono" value={resi} maxLength={24} placeholder="Boleh dikosongkan" onChange={(e) => setResi(e.target.value)} />}
          </Field>
          <Field label="Rak" wajib hint="Rak kosong dipilih otomatis.">
            {(p) => (
              <select {...p} className="input" value={rak || rakKosong} onChange={(e) => setRak(e.target.value)}>
                {RAK.map((r) => (
                  <option key={r} value={r}>
                    {r}
                    {pakai.includes(r) ? ' (terisi)' : ''}
                  </option>
                ))}
              </select>
            )}
          </Field>
        </div>
        <p className="petunjuk">Batas ambil otomatis 7 hari dari sekarang, pukul 17.00. Setelah itu paket dikembalikan ke kurir.</p>
      </form>
    </Modal>
  )
}

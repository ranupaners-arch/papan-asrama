import { useMemo, useState, type FormEvent } from 'react'
import type { Barang, JenisBarang, Peran, StatusBarang, Temuan } from '../types'
import { JENIS_BARANG, StatusBadge, ikonJenis } from '../components/Badges'
import { Field, PilihChip } from '../components/Form'
import { IconSihir, IconCentang, IconJam, IconLokasi, IconPulihkan, IconSampah, IconTambah, IconTelepon, IconOrang, IconKotak } from '../components/Icons'
import { KeadaanKosong, Sorot } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { uid } from '../lib/store'
import { FotoKartu, PilihFoto, type StatusFoto } from '../components/PilihFoto'
import { SAYA, type Pasangan } from '../lib/asrama'
import { keInputLokal, waktuRelatif } from '../lib/time'

type Saring = 'semua' | StatusBarang

const KUNCI_PELAPOR = 'papan-asrama:pelapor'

function bacaPelapor(): string {
  try {
    return localStorage.getItem(KUNCI_PELAPOR) ?? ''
  } catch {
    return ''
  }
}

interface Props {
  data: Barang[]
  sekarang: number
  peran: Peran
  pasangan: Pasangan[]
  temuan: Temuan[]
  fokusId: string | null
  kata: string
  onLihatTemuan: (t: Temuan, b: Barang) => void
  onLapor: (b: Omit<Barang, 'dilaporkan' | 'status'>) => void
  onKetemu: (b: Barang, catatan: string) => void
  onCariLagi: (b: Barang) => void
  onHapus: (b: Barang) => void
}

export function PanelBarang({ data, sekarang, peran, pasangan, temuan, fokusId, kata, onLihatTemuan, onLapor, onKetemu, onCariLagi, onHapus }: Props) {
  const pengurus = peran === 'pengelola'
  const bolehLapor = peran === 'penghuni'
  const [saring, setSaring] = useState<Saring>('semua')
  const [form, setForm] = useState(false)
  const [tandai, setTandai] = useState<Barang | null>(null)
  const [baruId, setBaruId] = useState<string | null>(null)

  const hitung = useMemo(
    () => ({
      semua: data.length,
      dicari: data.filter((b) => b.status === 'dicari').length,
      ketemu: data.filter((b) => b.status === 'ketemu').length,
    }),
    [data],
  )

  const tampil = useMemo(
    () =>
      data
        .filter((b) => saring === 'semua' || b.status === saring)
        .sort((a, b) => (a.status === b.status ? b.dilaporkan - a.dilaporkan : a.status === 'dicari' ? -1 : 1)),
    [data, saring],
  )

  const opsi: { id: Saring; label: string }[] = [
    { id: 'semua', label: 'Semua' },
    { id: 'dicari', label: 'Masih dicari' },
    { id: 'ketemu', label: 'Sudah ketemu' },
  ]

  return (
    <div className="panel-isi">
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Saring barang">
          {opsi.map((o) => (
            <button
              key={o.id}
              type="button"
              className="chip"
              aria-pressed={saring === o.id}
              data-aktif={saring === o.id || undefined}
              onClick={() => setSaring(o.id)}
            >
              {o.label}
              <span className="chip-jumlah">{hitung[o.id]}</span>
            </button>
          ))}
        </div>
        {bolehLapor && (
          <button type="button" className="btn btn--utama" onClick={() => setForm(true)}>
            <IconTambah size={16} />
            Lapor barang hilang
          </button>
        )}
      </div>

      {tampil.length === 0 ? (
        <KeadaanKosong
          ikon={<IconKotak size={26} />}
          judul={saring === 'ketemu' ? 'Belum ada barang yang ketemu' : 'Tidak ada barang yang dicari'}
          isi={
            saring === 'ketemu'
              ? 'Kalau ada barang yang kembali, tandai di sini supaya penghuni lain tahu.'
              : 'Semua aman. Kalau ada barangmu yang hilang, lapor di sini supaya cepat ketemu.'
          }
          aksi={
            bolehLapor ? (
              <button type="button" className="btn btn--utama" onClick={() => setForm(true)}>
                <IconTambah size={16} />
                Lapor barang hilang
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="grid grid--barang">
          {tampil.map((b, i) => (
            <article
              key={b.id}
              id={`item-${b.id}`}
              className={`kartu barang rise${b.status === 'ketemu' ? ' is-selesai' : ''}${fokusId === b.id || baruId === b.id ? ' is-fokus' : ''}`}
              style={{ ['--i' as string]: i }}
            >
              <div className="barang-atas">
                <span className="barang-ikon" aria-hidden="true">
                  {ikonJenis(b.jenis, 22)}
                </span>
                <div className="barang-judul">
                  <h3 className="kartu-judul">
                    <Sorot teks={b.nama} kata={kata} />
                  </h3>
                  <span className="meta-teks">{b.jenis}</span>
                </div>
                <StatusBadge status={b.status} />
              </div>
              <FotoKartu url={b.fotoUrl} nama={b.nama} />
              <p className="kartu-isi kartu-isi--penuh">
                <Sorot teks={b.ciri} kata={kata} />
              </p>
              <ul className="info-daftar">
                <li>
                  <IconLokasi size={15} />
                  <span>
                    Terakhir di <Sorot teks={b.lokasi} kata={kata} />
                  </span>
                </li>
                <li>
                  <IconJam size={15} />
                  Hilang {waktuRelatif(b.waktuHilang, sekarang)}
                </li>
                <li>
                  <IconOrang size={15} />
                  <span>
                    Pelapor: <Sorot teks={b.pelapor} kata={kata} />
                  </span>
                </li>
                <li>
                  <IconTelepon size={15} />
                  {b.kontak}
                </li>
              </ul>
              {b.status === 'dicari' &&
                pasangan
                  .filter((p) => p.hilangId === b.id)
                  .slice(0, 1)
                  .map((p) => {
                    const t = temuan.find((x) => x.id === p.temuanId)
                    if (!t) return null
                    return (
                      <div className="cocok" key={p.temuanId}>
                        <p className="cocok-judul">
                          <IconSihir size={15} />
                          Mungkin cocok, {p.skor}% mirip
                        </p>
                        <p className="cocok-isi">
                          <strong>{t.nama}</strong> ditemukan di {t.lokasiTemu}, disimpan di {t.lokasiSimpan}.
                        </p>
                        <p className="meta-teks">{p.alasan.join(' · ')}</p>
                        <button type="button" className="btn" onClick={() => onLihatTemuan(t, b)}>
                          Lihat temuan
                        </button>
                      </div>
                    )
                  })}
              {b.status === 'ketemu' && (
                <p className="catatan">
                  <IconCentang size={15} strokeWidth={2.5} />
                  <span>
                    Ketemu {b.ketemuPada ? waktuRelatif(b.ketemuPada, sekarang) : ''}.
                    {b.catatanKetemu ? ` ${b.catatanKetemu}` : ''}
                  </span>
                </p>
              )}
              <div className="barang-aksi">
                {peran === 'pos' ? (
                  <span className="meta-teks">Petugas pos memproses lewat tab Ditemukan.</span>
                ) : b.status === 'dicari' ? (
                  <button type="button" className="btn btn--sukses-garis" onClick={() => setTandai(b)}>
                    <IconCentang size={16} strokeWidth={2.25} />
                    Tandai sudah ketemu
                  </button>
                ) : (
                  <button type="button" className="btn btn--tipis" onClick={() => onCariLagi(b)}>
                    <IconPulihkan size={16} />
                    Belum ketemu, cari lagi
                  </button>
                )}
                {pengurus && (
                  <button type="button" className="icon-btn icon-btn--bahaya" aria-label={`Hapus laporan ${b.nama}`} title="Hapus laporan" onClick={() => onHapus(b)}>
                    <IconSampah size={17} />
                  </button>
                )}
              </div>
            </article>
          ))}
        </div>
      )}

      <FormBarang
        open={form}
        onTutup={() => setForm(false)}
        onSimpan={(b) => {
          setSaring((s) => (s === 'ketemu' ? 'semua' : s))
          setBaruId(b.id)
          window.setTimeout(() => setBaruId((x) => (x === b.id ? null : x)), 2400)
          setForm(false)
          onLapor(b)
        }}
      />

      <ModalKetemu
        barang={tandai}
        onTutup={() => setTandai(null)}
        onSimpan={(b, catatan) => {
          setTandai(null)
          onKetemu(b, catatan)
        }}
      />
    </div>
  )
}

function FormBarang({
  open,
  onTutup,
  onSimpan,
}: {
  open: boolean
  onTutup: () => void
  onSimpan: (b: Omit<Barang, 'dilaporkan' | 'status'>) => void
}) {
  const [nama, setNama] = useState('')
  const [jenis, setJenis] = useState<JenisBarang>('Perlengkapan')
  const [ciri, setCiri] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [kapan, setKapan] = useState(() => keInputLokal(Date.now()))
  const [pelapor, setPelapor] = useState(() => bacaPelapor() || SAYA.nama)
  const [kontak, setKontak] = useState(`Kamar ${SAYA.kamar}`)
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)
  const [foto, setFoto] = useState<StatusFoto | null>(null)
  const [mengirim, setMengirim] = useState(false)

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    if (mengirim) return
    const g: Record<string, string> = {}
    if (nama.trim().length < 3) g.nama = 'Tulis nama barangnya, misalnya "Botol minum biru".'
    if (ciri.trim().length < 8) g.ciri = 'Tambahkan ciri-ciri supaya mudah dikenali, misalnya warna, merek, atau tanda khusus.'
    if (lokasi.trim().length < 3) g.lokasi = 'Isi tempat terakhir kamu melihat barang ini.'
    if (!kapan || Number.isNaN(new Date(kapan).getTime())) g.kapan = 'Pilih perkiraan waktu hilang.'
    else if (new Date(kapan).getTime() > Date.now() + 60_000) g.kapan = 'Waktu hilang tidak boleh di masa depan.'
    if (pelapor.trim().length < 2) g.pelapor = 'Isi namamu supaya penemu tahu harus mencari siapa.'
    if (kontak.trim().length < 3) g.kontak = 'Isi nomor kamar atau kontak lain agar mudah dihubungi.'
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
    try {
      localStorage.setItem(KUNCI_PELAPOR, pelapor.trim())
    } catch {
      // abaikan
    }
    onSimpan({
      fotoPath,
      id: uid('b'),
      nama: nama.trim(),
      jenis,
      ciri: ciri.trim(),
      lokasi: lokasi.trim(),
      waktuHilang: new Date(kapan).getTime(),
      pelapor: pelapor.trim(),
      kontak: kontak.trim(),
    })
    setNama('')
    setCiri('')
    setLokasi('')
    setJenis('Perlengkapan')
    setKapan(keInputLokal(Date.now()))
    setGalat({})
    foto?.reset()
  }

  return (
    <Modal
      open={open}
      onClose={onTutup}
      title="Lapor barang hilang"
      subtitle="Laporanmu tampil di papan supaya penghuni lain ikut membantu mencari."
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-barang" className="btn btn--utama" disabled={mengirim}>
            {mengirim ? 'Mengunggah foto' : 'Posting laporan'}
          </button>
        </>
      }
    >
      <form id="form-barang" className="form" onSubmit={kirim} noValidate>
        <Field label="Nama barang" wajib error={galat.nama} goyang={goyang}>
          {(p) => <input {...p} className="input" value={nama} maxLength={70} placeholder="Contoh: Payung lipat hitam" onChange={(e) => setNama(e.target.value)} data-autofocus />}
        </Field>
        <div className="field">
          <span className="field-label">Jenis barang</span>
          <PilihChip label="Jenis barang" nilai={jenis} onUbah={setJenis} pilihan={JENIS_BARANG.map((j) => ({ id: j, label: j }))} />
        </div>
        <Field label="Ciri-ciri" wajib error={galat.ciri} goyang={goyang}>
          {(p) => <textarea {...p} className="input input--area" rows={3} value={ciri} maxLength={300} placeholder="Warna, merek, stiker, atau tanda lain" onChange={(e) => setCiri(e.target.value)} />}
        </Field>
        <div className="form-baris">
          <Field label="Terakhir terlihat di" wajib error={galat.lokasi} goyang={goyang}>
            {(p) => <input {...p} className="input" value={lokasi} maxLength={70} placeholder="Contoh: Ruang cuci" onChange={(e) => setLokasi(e.target.value)} />}
          </Field>
          <Field label="Perkiraan waktu hilang" wajib error={galat.kapan} goyang={goyang}>
            {(p) => <input {...p} className="input" type="datetime-local" value={kapan} max={keInputLokal(Date.now())} onChange={(e) => setKapan(e.target.value)} />}
          </Field>
        </div>
        <PilihFoto kontrol={setFoto} />
        {galat.foto && <p className="field-error" role="alert">{galat.foto}</p>}
        <div className="form-baris">
          <Field label="Nama pelapor" wajib error={galat.pelapor} goyang={goyang}>
            {(p) => <input {...p} className="input" value={pelapor} maxLength={40} autoComplete="off" onChange={(e) => setPelapor(e.target.value)} />}
          </Field>
          <Field label="Nomor kamar atau kontak" wajib error={galat.kontak} goyang={goyang} hint="Hanya penghuni asrama yang melihat papan ini.">
            {(p) => <input {...p} className="input" value={kontak} maxLength={40} placeholder="Contoh: Kamar 214" autoComplete="off" onChange={(e) => setKontak(e.target.value)} />}
          </Field>
        </div>
      </form>
    </Modal>
  )
}

function ModalKetemu({
  barang,
  onTutup,
  onSimpan,
}: {
  barang: Barang | null
  onTutup: () => void
  onSimpan: (b: Barang, catatan: string) => void
}) {
  const [catatan, setCatatan] = useState('')
  const tutup = () => {
    onTutup()
    setCatatan('')
  }
  return (
    <Modal
      open={barang !== null}
      onClose={tutup}
      title="Tandai sudah ketemu?"
      size="sm"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button
            type="button"
            className="btn btn--sukses"
            data-autofocus
            onClick={() => {
              if (barang) onSimpan(barang, catatan.trim())
              setCatatan('')
            }}
          >
            <IconCentang size={16} strokeWidth={2.5} />
            Ya, sudah ketemu
          </button>
        </>
      }
    >
      {barang && (
        <div className="form">
          <p className="konfirmasi-isi">
            <strong>{barang.nama}</strong> akan ditandai sudah ketemu dan pindah ke bagian bawah daftar. Kamu bisa membukanya lagi kalau ternyata keliru.
          </p>
          <Field label="Catatan, misalnya di mana ketemunya">
            {(p) => <input {...p} className="input" value={catatan} maxLength={120} placeholder="Contoh: Dititip di pos satpam" onChange={(e) => setCatatan(e.target.value)} />}
          </Field>
        </div>
      )}
    </Modal>
  )
}

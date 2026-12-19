import { useEffect, useState, type FormEvent } from 'react'
import type { Kegiatan, PiketHari } from '../types'
import { Field, PilihChip } from '../components/Form'
import { IconTambah, IconTutup } from '../components/Icons'
import { Modal } from '../components/Modal'
import { SEMUA_PENGHUNI } from '../lib/asrama'
import { MODE_ASLI } from '../lib/supabase'
import { NAMA_HARI, keInputLokal } from '../lib/time'

/* ---------- Piket ---------- */

export interface DataPiket {
  tugas: string
  area: string
  nama: string[]
}

export function bersihkanNama(teks: string): string[] {
  return [...new Set(teks.split(/[\n,]/).map((n) => n.trim().replace(/\s+/g, ' ')).filter(Boolean))].slice(0, 12)
}

export function FormPiket({ hari, data, onTutup, onSimpan }: { hari: number | null; data: PiketHari | null; onTutup: () => void; onSimpan: (d: DataPiket) => void }) {
  const [tugas, setTugas] = useState('')
  const [area, setArea] = useState('')
  const [nama, setNama] = useState('')
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)

  useEffect(() => {
    if (hari === null || !data) return
    setTugas(data.tugas === 'Belum diatur' ? '' : data.tugas)
    setArea(data.area)
    setNama(data.nama.join('\n'))
    setGalat({})
  }, [hari, data])

  const daftar = bersihkanNama(nama)
  // Pengingat dan tukar giliran mencocokkan nama dengan nama profil, jadi nama di luar daftar tidak akan menerima pengingat.
  const asing = MODE_ASLI && SEMUA_PENGHUNI.length > 0 ? daftar.filter((n) => !SEMUA_PENGHUNI.some((p) => p.nama === n)) : []

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    const g: Record<string, string> = {}
    if (tugas.trim().length < 3) g.tugas = 'Tulis tugasnya, misalnya "Sapu dan pel".'
    setGalat(g)
    if (g.tugas) return setGoyang((n) => n + 1)
    onSimpan({ tugas: tugas.trim(), area: area.trim(), nama: daftar })
  }

  return (
    <Modal
      open={hari !== null}
      onClose={onTutup}
      title={hari !== null ? `Atur piket hari ${NAMA_HARI[hari]}` : 'Atur piket'}
      subtitle="Berlaku tiap minggu pada hari ini."
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-piket" className="btn btn--utama">
            Simpan
          </button>
        </>
      }
    >
      <form id="form-piket" className="form" onSubmit={kirim} noValidate>
        <Field label="Tugas" wajib error={galat.tugas} goyang={goyang}>
          {(p) => <input {...p} className="input" value={tugas} maxLength={60} placeholder="Contoh: Bersihkan dapur" onChange={(e) => setTugas(e.target.value)} data-autofocus />}
        </Field>
        <Field label="Area">
          {(p) => <input {...p} className="input" value={area} maxLength={60} placeholder="Contoh: Dapur lantai 1" onChange={(e) => setArea(e.target.value)} />}
        </Field>
        <Field label="Petugas" hint={`Satu nama per baris, ${daftar.length} nama. Kosongkan bila hari ini libur piket.`}>
          {(p) => <textarea {...p} className="input input--area" rows={4} value={nama} placeholder={'Salsa\nRahma'} onChange={(e) => setNama(e.target.value)} />}
        </Field>
        {asing.length > 0 && (
          <p className="petunjuk" role="status">
            Nama {asing.join(', ')} tidak ada di daftar penghuni aktif. Pengingat piket dan tukar giliran hanya bekerja untuk nama yang sama persis dengan nama di profil.
          </p>
        )}
      </form>
    </Modal>
  )
}

/* ---------- Kegiatan ---------- */

export type DataKegiatan = Omit<Kegiatan, 'terdaftar' | 'ikut'>

const DURASI = [30, 60, 90, 120, 180, 240]

export function FormKegiatan({ buka, awal, onTutup, onSimpan }: { buka: boolean; awal: Kegiatan | null; onTutup: () => void; onSimpan: (d: DataKegiatan) => void }) {
  const [judul, setJudul] = useState('')
  const [deskripsi, setDeskripsi] = useState('')
  const [lokasi, setLokasi] = useState('')
  const [mulai, setMulai] = useState('')
  const [durasi, setDurasi] = useState(60)
  const [penyelenggara, setPenyelenggara] = useState('')
  const [kuota, setKuota] = useState('0')
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)

  useEffect(() => {
    if (!buka) return
    const besok = new Date()
    besok.setDate(besok.getDate() + 1)
    besok.setHours(19, 0, 0, 0)
    setJudul(awal?.judul ?? '')
    setDeskripsi(awal?.deskripsi ?? '')
    setLokasi(awal?.lokasi ?? '')
    setMulai(keInputLokal(awal?.mulai ?? besok.getTime()))
    setDurasi(awal?.durasiMenit ?? 60)
    setPenyelenggara(awal?.penyelenggara ?? '')
    setKuota(String(awal?.kuota ?? 0))
    setGalat({})
  }, [buka, awal])

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    const g: Record<string, string> = {}
    const t = new Date(mulai).getTime()
    const k = Number(kuota)
    if (judul.trim().length < 5) g.judul = 'Judul minimal 5 huruf.'
    if (lokasi.trim().length < 3) g.lokasi = 'Isi tempat kegiatan.'
    if (!mulai || Number.isNaN(t)) g.mulai = 'Pilih tanggal dan jam mulai.'
    if (!Number.isInteger(k) || k < 0 || k > 500) g.kuota = 'Isi angka 0 sampai 500. 0 berarti tanpa batas.'
    setGalat(g)
    if (Object.keys(g).length) return setGoyang((n) => n + 1)
    onSimpan({ id: awal?.id ?? '', judul: judul.trim(), deskripsi: deskripsi.trim(), lokasi: lokasi.trim(), mulai: t, durasiMenit: durasi, penyelenggara: penyelenggara.trim() || 'Pengurus asrama', kuota: k })
  }

  return (
    <Modal
      open={buka}
      onClose={onTutup}
      title={awal ? 'Ubah kegiatan' : 'Tambah kegiatan'}
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-kegiatan" className="btn btn--utama">
            {awal ? 'Simpan perubahan' : 'Tambah kegiatan'}
          </button>
        </>
      }
    >
      <form id="form-kegiatan" className="form" onSubmit={kirim} noValidate>
        <Field label="Judul" wajib error={galat.judul} goyang={goyang}>
          {(p) => <input {...p} className="input" value={judul} maxLength={90} onChange={(e) => setJudul(e.target.value)} data-autofocus />}
        </Field>
        <Field label="Deskripsi">
          {(p) => <textarea {...p} className="input input--area" rows={3} value={deskripsi} maxLength={400} placeholder="Apa yang perlu dibawa atau disiapkan" onChange={(e) => setDeskripsi(e.target.value)} />}
        </Field>
        <div className="form-baris">
          <Field label="Tempat" wajib error={galat.lokasi} goyang={goyang}>
            {(p) => <input {...p} className="input" value={lokasi} maxLength={70} onChange={(e) => setLokasi(e.target.value)} />}
          </Field>
          <Field label="Mulai" wajib error={galat.mulai} goyang={goyang}>
            {(p) => <input {...p} className="input" type="datetime-local" value={mulai} onChange={(e) => setMulai(e.target.value)} />}
          </Field>
        </div>
        <div className="field">
          <span className="field-label">Lama</span>
          <PilihChip label="Lama kegiatan" nilai={String(durasi)} onUbah={(v) => setDurasi(Number(v))} pilihan={DURASI.map((d) => ({ id: String(d), label: d < 60 ? `${d} menit` : `${d / 60} jam`.replace('1.5 jam', '1,5 jam') }))} />
        </div>
        <div className="form-baris">
          <Field label="Penyelenggara">
            {(p) => <input {...p} className="input" value={penyelenggara} maxLength={60} placeholder="Pengurus asrama" onChange={(e) => setPenyelenggara(e.target.value)} />}
          </Field>
          <Field label="Kuota" error={galat.kuota} goyang={goyang} hint="0 berarti tanpa batas.">
            {(p) => <input {...p} className="input" type="number" inputMode="numeric" min={0} max={500} value={kuota} onChange={(e) => setKuota(e.target.value)} />}
          </Field>
        </div>
      </form>
    </Modal>
  )
}

/* ---------- Polling ---------- */

export interface DataPolling {
  pertanyaan: string
  konteks: string
  berakhir: number
  opsi: string[]
}

export function FormPolling({ buka, onTutup, onSimpan }: { buka: boolean; onTutup: () => void; onSimpan: (d: DataPolling) => void }) {
  const [pertanyaan, setPertanyaan] = useState('')
  const [konteks, setKonteks] = useState('')
  const [berakhir, setBerakhir] = useState('')
  const [opsi, setOpsi] = useState(['', ''])
  const [galat, setGalat] = useState<Record<string, string>>({})
  const [goyang, setGoyang] = useState(0)

  useEffect(() => {
    if (!buka) return
    setPertanyaan('')
    setKonteks('')
    setBerakhir(keInputLokal(Date.now() + 3 * 24 * 3600_000))
    setOpsi(['', ''])
    setGalat({})
  }, [buka])

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    const g: Record<string, string> = {}
    const t = new Date(berakhir).getTime()
    const isi = [...new Set(opsi.map((o) => o.trim()).filter(Boolean))]
    if (pertanyaan.trim().length < 5) g.pertanyaan = 'Tulis pertanyaannya, minimal 5 huruf.'
    if (isi.length < 2) g.opsi = 'Isi minimal dua pilihan yang berbeda.'
    if (!berakhir || Number.isNaN(t) || t <= Date.now()) g.berakhir = 'Pilih waktu berakhir di masa depan.'
    setGalat(g)
    if (Object.keys(g).length) return setGoyang((n) => n + 1)
    onSimpan({ pertanyaan: pertanyaan.trim(), konteks: konteks.trim(), berakhir: t, opsi: isi })
  }

  return (
    <Modal
      open={buka}
      onClose={onTutup}
      title="Buat polling"
      subtitle="Satu orang satu suara. Pilihan tidak bisa diubah setelah polling dibuat."
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-polling" className="btn btn--utama">
            Buat polling
          </button>
        </>
      }
    >
      <form id="form-polling" className="form" onSubmit={kirim} noValidate>
        <Field label="Pertanyaan" wajib error={galat.pertanyaan} goyang={goyang}>
          {(p) => <input {...p} className="input" value={pertanyaan} maxLength={120} placeholder="Contoh: Kerja bakti bulan ini hari apa?" onChange={(e) => setPertanyaan(e.target.value)} data-autofocus />}
        </Field>
        <Field label="Keterangan">
          {(p) => <input {...p} className="input" value={konteks} maxLength={160} placeholder="Contoh: Dipilih hari dengan suara terbanyak" onChange={(e) => setKonteks(e.target.value)} />}
        </Field>
        <fieldset className="opsi-form">
          <legend className="field-label">
            Pilihan <span className="field-wajib" aria-hidden="true">*</span>
          </legend>
          {opsi.map((o, i) => (
            <div key={i} className="opsi-form-baris">
              <input className="input" aria-label={`Pilihan ${i + 1}`} value={o} maxLength={60} placeholder={`Pilihan ${i + 1}`} onChange={(e) => setOpsi((a) => a.map((x, j) => (j === i ? e.target.value : x)))} />
              {opsi.length > 2 && (
                <button type="button" className="pil-btn pil-btn--ikon" aria-label={`Hapus pilihan ${i + 1}`} onClick={() => setOpsi((a) => a.filter((_, j) => j !== i))}>
                  <IconTutup size={16} />
                </button>
              )}
            </div>
          ))}
          {galat.opsi && <p className="field-error">{galat.opsi}</p>}
          {opsi.length < 6 && (
            <button type="button" className="btn btn--tipis" onClick={() => setOpsi((a) => [...a, ''])}>
              <IconTambah size={16} />
              Tambah pilihan
            </button>
          )}
        </fieldset>
        <Field label="Berakhir" wajib error={galat.berakhir} goyang={goyang}>
          {(p) => <input {...p} className="input" type="datetime-local" value={berakhir} onChange={(e) => setBerakhir(e.target.value)} />}
        </Field>
      </form>
    </Modal>
  )
}

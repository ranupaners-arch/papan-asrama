import { useState, type FormEvent } from 'react'
import type { KategoriInfo, Pengumuman, Peran } from '../types'
import { KATEGORI, KategoriBadge } from '../components/Badges'
import { Field, PilihChip, PilihLantai } from '../components/Form'
import { CentangSukses, IconArsip, IconJam, IconLonceng, IconMata, IconOrang, IconSampah, IconSemat } from '../components/Icons'
import { Hitungan } from '../components/Kecil'
import { BacaBar } from './Pengumuman'
import { aktif, belumBaca, labelAudiens, untukSaya } from '../lib/asrama'
import { Modal } from '../components/Modal'
import { hariTanggalJam, keInputLokal } from '../lib/time'

export function DetailPengumuman({
  data,
  peran,
  sudah,
  sekarang,
  onTutup,
  onSematkan,
  onHapus,
  onBaca,
  onIngatkan,
}: {
  data: Pengumuman | null
  peran: Peran
  sudah: boolean
  sekarang: number
  onTutup: () => void
  onSematkan: (p: Pengumuman) => void
  onHapus: (p: Pengumuman) => void
  onBaca: (p: Pengumuman) => void
  onIngatkan: (p: Pengumuman, n: number) => void
}) {
  const belum = data ? belumBaca(data, sudah) : []
  const kedaluwarsa = data ? !aktif(data, sekarang) : false
  return (
    <Modal
      open={data !== null}
      onClose={onTutup}
      title={data?.judul ?? ''}
      size="lg"
      footer={
        data && peran === 'pengelola' ? (
          <>
            <button type="button" className="btn btn--bahaya-lembut" onClick={() => onHapus(data)}>
              <IconSampah size={16} />
              Hapus
            </button>
            {!kedaluwarsa && (
              <button type="button" className="btn" onClick={() => onSematkan(data)}>
                <IconSemat size={16} />
                {data.sematkan ? 'Lepas sematan' : 'Sematkan di atas'}
              </button>
            )}
          </>
        ) : data && peran === 'penghuni' && untukSaya(data.lantai) && !kedaluwarsa ? (
          sudah ? (
            <span className="sudah-baca" key="sudah">
              <CentangSukses size={14} />
              Sudah kamu baca
            </span>
          ) : (
            <button type="button" className="btn btn--utama" onClick={() => onBaca(data)}>
              <IconMata size={16} />
              Sudah saya baca
            </button>
          )
        ) : undefined
      }
    >
      {data && (
        <article className="detail">
          <div className="detail-meta">
            <KategoriBadge kategori={data.kategori} />
            <span className="badge badge--audiens">
              <IconOrang size={13} />
              {labelAudiens(data.lantai)}
            </span>
            {data.sematkan && !kedaluwarsa && (
              <span className="badge badge--semat">
                <IconSemat size={13} />
                Disematkan
              </span>
            )}
            {kedaluwarsa && (
              <span className="badge badge--umum">
                <IconArsip size={13} />
                Arsip
              </span>
            )}
            <span className="meta-teks">
              {data.penulis} <span aria-hidden="true">·</span> {hariTanggalJam(data.waktu)}
            </span>
          </div>
          {data.tenggat && (
            <p className={`tenggat tenggat--besar${kedaluwarsa ? ' tenggat--lewat' : ''}`}>
              <IconJam size={16} />
              {hariTanggalJam(data.tenggat)}
              {!kedaluwarsa && (
                <>
                  <span aria-hidden="true">·</span> <Hitungan mulai={data.tenggat} durasiMenit={0} />
                </>
              )}
            </p>
          )}
          <div className="detail-isi">
            {data.isi.split('\n\n').map((para, i) => (
              <p key={i}>{para}</p>
            ))}
          </div>
          {peran === 'pengelola' && (
            <section className="detail-baca" aria-label="Status pembaca">
              <BacaBar p={data} />
              {belum.length > 0 ? (
                <>
                  <p className="detail-baca-judul">Belum baca ({belum.length})</p>
                  <ul className="nama-daftar">
                    {belum.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                  {!kedaluwarsa && (
                    <button type="button" className="btn" onClick={() => onIngatkan(data, belum.length)}>
                      <IconLonceng size={16} />
                      Ingatkan {belum.length} penghuni
                    </button>
                  )}
                </>
              ) : (
                <p className="detail-baca-judul">Semua penghuni sasaran sudah membaca.</p>
              )}
            </section>
          )}
        </article>
      )}
    </Modal>
  )
}

export function FormPengumuman({
  open,
  onTutup,
  onSimpan,
}: {
  open: boolean
  onTutup: () => void
  onSimpan: (d: Omit<Pengumuman, 'id' | 'waktu' | 'sudahBaca'>) => void
}) {
  const [judul, setJudul] = useState('')
  const [isi, setIsi] = useState('')
  const [kategori, setKategori] = useState<KategoriInfo>('umum')
  const [sematkan, setSematkan] = useState(false)
  const [lantai, setLantai] = useState<number[]>([])
  const [tenggat, setTenggat] = useState('')
  const [galat, setGalat] = useState<{ judul?: string; isi?: string }>({})
  const [goyang, setGoyang] = useState(0)

  const reset = () => {
    setJudul('')
    setIsi('')
    setKategori('umum')
    setSematkan(false)
    setLantai([])
    setTenggat('')
    setGalat({})
  }

  const kirim = (e: FormEvent) => {
    e.preventDefault()
    const g: typeof galat = {}
    if (judul.trim().length < 5) g.judul = 'Judul minimal 5 huruf supaya jelas dibaca di daftar.'
    if (isi.trim().length < 10) g.isi = 'Isi pengumuman masih terlalu singkat. Tulis minimal satu kalimat.'
    setGalat(g)
    if (g.judul || g.isi) {
      setGoyang((n) => n + 1)
      return
    }
    const t = tenggat ? new Date(tenggat).getTime() : undefined
    onSimpan({ judul: judul.trim(), isi: isi.trim(), kategori, sematkan, penulis: 'Pak Heru, pengurus', lantai, tenggat: t, kedaluwarsa: t })
    reset()
  }

  const tutup = () => {
    onTutup()
  }

  return (
    <Modal
      open={open}
      onClose={tutup}
      title="Buat pengumuman"
      subtitle="Tampil di papan untuk semua penghuni."
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button type="submit" form="form-pengumuman" className="btn btn--utama">
            Posting pengumuman
          </button>
        </>
      }
    >
      <form id="form-pengumuman" className="form" onSubmit={kirim} noValidate>
        <Field label="Judul" wajib error={galat.judul} goyang={goyang}>
          {(p) => (
            <input
              {...p}
              className="input"
              value={judul}
              maxLength={90}
              placeholder="Contoh: Air mati Sabtu pagi"
              onChange={(e) => setJudul(e.target.value)}
              data-autofocus
            />
          )}
        </Field>
        <div className="field">
          <span className="field-label" id="lbl-kat">
            Kategori
          </span>
          <PilihChip
            label="Kategori pengumuman"
            nilai={kategori}
            onUbah={setKategori}
            pilihan={(Object.keys(KATEGORI) as KategoriInfo[]).map((k) => ({ id: k, label: KATEGORI[k].label }))}
          />
        </div>
        <div className="field">
          <span className="field-label">Untuk siapa</span>
          <PilihLantai nilai={lantai} onUbah={setLantai} />
        </div>
        <Field label="Isi pengumuman" wajib error={galat.isi} goyang={goyang} hint="Pisahkan paragraf dengan satu baris kosong.">
          {(p) => (
            <textarea {...p} className="input input--area" rows={6} value={isi} onChange={(e) => setIsi(e.target.value)} />
          )}
        </Field>
        <Field label="Tenggat atau waktu acara" hint="Dipakai untuk hitung mundur. Setelah lewat, pengumuman pindah ke arsip otomatis.">
          {(p) => <input {...p} className="input" type="datetime-local" value={tenggat} min={keInputLokal(Date.now())} onChange={(e) => setTenggat(e.target.value)} />}
        </Field>
        <label className="cek">
          <input type="checkbox" checked={sematkan} onChange={(e) => setSematkan(e.target.checked)} />
          <span className="cek-kotak" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
          <span>
            Sematkan di atas papan
            <span className="cek-sub">Cocok untuk info yang harus dibaca semua orang.</span>
          </span>
        </label>
      </form>
    </Modal>
  )
}

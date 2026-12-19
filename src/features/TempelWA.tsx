import { useMemo, useState } from 'react'
import { AI_TERSEDIA, uraiDenganAI } from '../lib/aiWa'
import type { HasilWA } from '../lib/wa'
import type { KategoriInfo, Pengumuman } from '../types'
import { KATEGORI, KategoriBadge } from '../components/Badges'
import { Field, PilihChip, PilihLantai } from '../components/Form'
import { IconCentang, IconJam, IconOrang, IconSemat, IconSihir } from '../components/Icons'
import { Hitungan } from '../components/Kecil'
import { Modal } from '../components/Modal'
import { labelAudiens } from '../lib/asrama'
import { keInputLokal } from '../lib/time'
import { contohWA, urai } from '../lib/wa'

type Data = Omit<Pengumuman, 'id' | 'waktu' | 'sudahBaca'>

interface Ubahan {
  judul?: string
  kategori?: KategoriInfo
  lantai?: number[]
  tenggat?: string
  sematkan?: boolean
}

/** Pengelola menempel teks mentah grup WhatsApp, papan mengubahnya jadi kartu terstruktur. */
export function TempelWA({ open, onTutup, onSimpan }: { open: boolean; onTutup: () => void; onSimpan: (d: Data) => void }) {
  const [teks, setTeks] = useState('')
  const [ubah, setUbah] = useState<Ubahan>({})
  const [sekarang] = useState(() => Date.now())

  const [ai, setAi] = useState<HasilWA | null>(null)
  const [aiStatus, setAiStatus] = useState<'diam' | 'proses' | 'galat'>('diam')
  const [aiPesan, setAiPesan] = useState('')

  const aturan = useMemo(() => (teks.trim() ? urai(teks, Date.now()) : null), [teks])
  const hasil = ai ?? aturan

  const isi = (t: string) => {
    setTeks(t)
    setUbah({})
    setAi(null)
    setAiStatus('diam')
  }

  const rapikanAI = async () => {
    setAiStatus('proses')
    setAiPesan('')
    try {
      const h = await uraiDenganAI(teks)
      setUbah({})
      setAi(h)
      setAiStatus('diam')
    } catch (e) {
      setAiPesan(e instanceof Error ? e.message : 'AI belum bisa dipakai.')
      setAiStatus('galat')
    }
  }

  const judul = ubah.judul ?? hasil?.judul ?? ''
  const kategori = ubah.kategori ?? hasil?.kategori ?? 'umum'
  const lantai = ubah.lantai ?? hasil?.lantai ?? []
  const tenggatStr = ubah.tenggat ?? (hasil?.tenggat ? keInputLokal(hasil.tenggat) : '')
  const tenggat = tenggatStr ? new Date(tenggatStr).getTime() : undefined
  const sematkan = ubah.sematkan ?? hasil?.sematkan ?? false
  const kedaluwarsa = ubah.tenggat !== undefined ? tenggat : hasil?.kedaluwarsa

  const tutup = () => {
    onTutup()
  }

  const posting = () => {
    if (!hasil || judul.trim().length < 5) return
    onSimpan({
      judul: judul.trim(),
      isi: hasil.isi,
      kategori,
      penulis: hasil.penulis,
      sematkan,
      lantai,
      tenggat,
      kedaluwarsa,
      dariWA: true,
    })
    setTeks('')
    setUbah({})
  }

  return (
    <Modal
      open={open}
      onClose={tutup}
      title="Tempel dari WhatsApp"
      subtitle="Salin pesan dari grup, tempel di sini. Papan memilah mana yang pengumuman dan mengubahnya jadi kartu."
      size="lg"
      footer={
        <>
          <button type="button" className="btn" onClick={tutup}>
            Batal
          </button>
          <button type="button" className="btn btn--utama" disabled={!hasil || judul.trim().length < 5} onClick={posting}>
            <IconCentang size={16} strokeWidth={2.25} />
            Posting kartu
          </button>
        </>
      }
    >
      <div className="form tempel">
        <Field label="Teks dari grup WhatsApp" hint="Boleh langsung berisi banyak pesan, termasuk obrolan biasa.">
          {(p) => (
            <textarea
              {...p}
              className="input input--area input--wa"
              rows={7}
              value={teks}
              placeholder="[19/12/26 18.30] Pak Heru: Mohon perhatian, air akan dimatikan hari Sabtu jam 08.00 sampai 12.00..."
              onChange={(e) => isi(e.target.value)}
              data-autofocus
            />
          )}
        </Field>
        <div className="contoh-wa">
          <span className="petunjuk">Belum punya teks? Coba contoh:</span>
          <button type="button" className="chip" onClick={() => isi(contohWA('air', sekarang))}>
            Air mati, 6 pesan
          </button>
          <button type="button" className="chip" onClick={() => isi(contohWA('iuran', sekarang))}>
            Iuran kas, 4 pesan
          </button>
        </div>

        {AI_TERSEDIA && (
          <div className="tempel-ai">
            <button type="button" className="btn" disabled={teks.trim().length < 20 || aiStatus === 'proses'} onClick={() => void rapikanAI()}>
              <IconSihir size={16} />
              {aiStatus === 'proses' ? 'AI sedang membaca' : ai ? 'Rapikan ulang dengan AI' : 'Rapikan dengan AI'}
            </button>
            <p className="petunjuk" role={aiStatus === 'galat' ? 'alert' : undefined}>
              {aiStatus === 'galat'
                ? `${aiPesan} Hasil di bawah memakai aturan biasa, tetap bisa disunting.`
                : 'Teks dikirim ke layanan AI dengan nomor telepon dan email disamarkan. Hasilnya tetap kamu periksa sebelum posting.'}
            </p>
          </div>
        )}

        {teks.trim() && !hasil && (
          <p className="tempel-kosong">Belum ada pengumuman yang bisa dikenali. Tambahkan teks yang lebih lengkap.</p>
        )}

        {hasil && (
          <div className="tempel-hasil rise" style={{ ['--i' as string]: 0 }} key={teks.length > 0 ? 'ada' : 'kosong'}>
            <p className="tempel-ringkas">
              <IconSihir size={16} />
              {ai ? (
                <>
                  <strong>Dirapikan AI.</strong> Periksa judul, tanggal, dan audiens sebelum posting.
                </>
              ) : hasil.jumlahPesan > 1 ? (
                <>
                  Dari <strong>{hasil.jumlahPesan} pesan</strong>, 1 dikenali sebagai pengumuman. {hasil.diabaikan} obrolan dilewati.
                </>
              ) : (
                <>Pengumuman dikenali dan dirapikan.</>
              )}
            </p>

            <article className="kartu kartu--info tempel-kartu" data-kategori={kategori}>
              <div className="kartu-atas">
                <KategoriBadge kategori={kategori} />
                <span className="badge badge--audiens">
                  <IconOrang size={13} />
                  {labelAudiens(lantai)}
                </span>
                {sematkan && (
                  <span className="semat">
                    <IconSemat size={14} />
                    <span className="sr-only">Disematkan</span>
                  </span>
                )}
              </div>
              <h3 className="kartu-judul">{judul || 'Judul kartu'}</h3>
              <p className="kartu-isi">{hasil.isi.split('\n\n')[0]}</p>
              {tenggat && (
                <p className="tenggat">
                  <IconJam size={14} />
                  Tenggat <Hitungan mulai={tenggat} durasiMenit={0} />
                </p>
              )}
            </article>

            <div className="tempel-edit">
              <p className="petunjuk">
                Hasil tebakan, bisa diubah.
                {hasil.alasanKategori.length > 0 && (
                  <>
                    {' '}
                    Kategori dari kata: <em>{hasil.alasanKategori.join(', ')}</em>.
                  </>
                )}
                {hasil.nominal && (
                  <>
                    {' '}
                    Nominal terdeteksi: <strong>{hasil.nominal}</strong>.
                  </>
                )}
              </p>
              <Field label="Judul kartu" wajib error={judul.trim().length < 5 ? 'Judul minimal 5 huruf.' : undefined}>
                {(p) => <input {...p} className="input" value={judul} maxLength={90} onChange={(e) => setUbah((u) => ({ ...u, judul: e.target.value }))} />}
              </Field>
              <div className="field">
                <span className="field-label">Kategori</span>
                <PilihChip
                  label="Kategori"
                  nilai={kategori}
                  onUbah={(k) => setUbah((u) => ({ ...u, kategori: k }))}
                  pilihan={(Object.keys(KATEGORI) as KategoriInfo[]).map((k) => ({ id: k, label: KATEGORI[k].label }))}
                />
              </div>
              <div className="field">
                <span className="field-label">Audiens</span>
                <PilihLantai nilai={lantai} onUbah={(l) => setUbah((u) => ({ ...u, lantai: l }))} />
              </div>
              <Field label="Tenggat atau waktu acara" hint="Kosongkan kalau tidak ada. Setelah lewat, kartu masuk arsip otomatis.">
                {(p) => (
                  <input {...p} className="input" type="datetime-local" value={tenggatStr} onChange={(e) => setUbah((u) => ({ ...u, tenggat: e.target.value }))} />
                )}
              </Field>
              <label className="cek">
                <input type="checkbox" checked={sematkan} onChange={(e) => setUbah((u) => ({ ...u, sematkan: e.target.checked }))} />
                <span className="cek-kotak" aria-hidden="true">
                  <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    <path d="m5 12.5 4.5 4.5L19 7.5" />
                  </svg>
                </span>
                <span>
                  Sematkan di atas papan
                  <span className="cek-sub">Disarankan untuk pengumuman penting yang tenggatnya dekat.</span>
                </span>
              </label>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}

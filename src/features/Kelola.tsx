import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react'
import { Field, PilihChip } from '../components/Form'
import { IconPerisai, IconUnduh } from '../components/Icons'
import { useKonfirmasi } from '../components/Konfirmasi'
import { Modal } from '../components/Modal'
import { useToast } from '../components/Toast'
import { ASRAMA, NAMA_PERAN } from '../lib/asrama'
import { keCsv, unduh } from '../lib/csv'
import { NAMA_BULAN, barisLaporan, laporanBulanan } from '../lib/laporan'
import { useSesi } from '../lib/sesi'
import { useBoard } from '../lib/store'
import { MODE_ASLI, supabase } from '../lib/supabase'
import type { Peran } from '../types'

interface Orang {
  id: string
  nama: string
  kamar: string | null
  lantai: number | null
  peran: Peran
  aktif: boolean
}

/** Bagian pengelola: laporan bulanan, kode undangan, dan daftar penghuni. */
export function PanelKelola({ sekarang }: { sekarang: number }) {
  return (
    <div className="panel-isi">
      <LaporanBulanan sekarang={sekarang} />
      {MODE_ASLI ? (
        <>
          <KodeUndangan />
          <DaftarPenghuni />
        </>
      ) : (
        <section className="kartu kelola-seksi" aria-labelledby="judul-kelola-demo">
          <h2 className="seksi-judul" id="judul-kelola-demo">
            <IconPerisai size={16} />
            Kode undangan dan penghuni
          </h2>
          <p className="petunjuk">Bagian ini aktif di mode asli (tersambung ke Supabase). Di demo, data penghuni hanya contoh.</p>
        </section>
      )}
    </div>
  )
}

function LaporanBulanan({ sekarang }: { sekarang: number }) {
  const { state } = useBoard()
  const toast = useToast()
  const opsi = useMemo(() => {
    const d = new Date(sekarang)
    return Array.from({ length: 12 }, (_, i) => {
      const x = new Date(d.getFullYear(), d.getMonth() - i, 1)
      return { tahun: x.getFullYear(), bulan: x.getMonth() }
    })
  }, [sekarang])
  const [pilih, setPilih] = useState(0)
  const { tahun, bulan } = opsi[pilih]
  const lap = useMemo(() => laporanBulanan(state, tahun, bulan, sekarang), [state, tahun, bulan, sekarang])
  const baris = barisLaporan(lap)
  const judul = `${NAMA_BULAN[bulan]} ${tahun}`
  const kosong = baris.every(([, , n]) => n === 0 || n === '-')

  const unduhCsv = () => {
    const csv = keCsv([['Laporan bulanan', ASRAMA.nama, judul], [], ['Bagian', 'Metrik', 'Nilai'], ...baris])
    unduh(`laporan-asrama-${tahun}-${String(bulan + 1).padStart(2, '0')}.csv`, csv)
    toast(`Laporan ${judul} diunduh`)
  }

  return (
    <section className="kartu kelola-seksi laporan-cetak" aria-labelledby="judul-laporan">
      <div className="seksi-kepala">
        <h2 className="seksi-judul" id="judul-laporan">
          Laporan bulanan
        </h2>
        <p className="petunjuk">Ringkasan dari data papan untuk satu bulan. Cocok untuk rapat pengurus.</p>
      </div>
      <div className="kelola-alat">
        <Field label="Bulan" wajib>
          {(p) => (
            <select {...p} className="input" value={pilih} onChange={(e) => setPilih(Number(e.target.value))}>
              {opsi.map((o, i) => (
                <option key={i} value={i}>
                  {NAMA_BULAN[o.bulan]} {o.tahun}
                </option>
              ))}
            </select>
          )}
        </Field>
        <div className="kelola-aksi">
          <button type="button" className="btn btn--utama" onClick={unduhCsv}>
            <IconUnduh size={16} />
            Unduh CSV
          </button>
          <button type="button" className="btn" onClick={() => window.print()}>
            Cetak atau simpan PDF
          </button>
        </div>
      </div>
      <h3 className="cetak-judul">
        {ASRAMA.nama}, {judul}
      </h3>
      {kosong && <p className="petunjuk">Belum ada catatan di bulan ini.</p>}
      <table className="tabel">
        <caption className="sr-only">Laporan {judul}</caption>
        <thead>
          <tr>
            <th scope="col">Bagian</th>
            <th scope="col">Metrik</th>
            <th scope="col" className="tabel-angka">
              Nilai
            </th>
          </tr>
        </thead>
        <tbody>
          {baris.map(([b, m, n], i) => (
            <tr key={i}>
              <td>{baris[i - 1]?.[0] === b ? '' : b}</td>
              <td>{m}</td>
              <td className="tabel-angka">{n}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  )
}

function KodeUndangan() {
  const toast = useToast()
  const konfirmasi = useKonfirmasi()
  const [kode, setKode] = useState<string | null>(null)
  const [galat, setGalat] = useState('')

  useEffect(() => {
    void supabase!.rpc('kode_undangan_saya').then(({ data, error }) => {
      if (error) setGalat('Kode belum bisa dimuat.')
      else setKode(String(data))
    })
  }, [])

  const salin = async () => {
    if (!kode) return
    try {
      await navigator.clipboard.writeText(kode)
      toast('Kode disalin')
    } catch {
      toast('Salin manual dari layar', { nada: 'info' })
    }
  }

  const putar = async () => {
    const ya = await konfirmasi({
      judul: 'Buat kode undangan baru?',
      isi: 'Kode lama langsung tidak berlaku. Penghuni yang sudah tergabung tidak terpengaruh.',
      tombol: 'Buat kode baru',
    })
    if (!ya) return
    const { data, error } = await supabase!.rpc('putar_kode_undangan')
    if (error) toast('Kode gagal diganti. Coba lagi.', { nada: 'bahaya' })
    else {
      setKode(String(data))
      toast('Kode undangan diganti')
    }
  }

  return (
    <section className="kartu kelola-seksi" aria-labelledby="judul-kode">
      <div className="seksi-kepala">
        <h2 className="seksi-judul" id="judul-kode">
          Kode undangan
        </h2>
        <p className="petunjuk">Bagikan ke penghuni baru. Mereka masuk dengan email, memasukkan kode ini, lalu mengisi kamar dan lantai.</p>
      </div>
      {galat ? (
        <p className="masuk-galat" role="alert">{galat}</p>
      ) : (
        <div className="kelola-kode">
          <output className="kode-besar mono" aria-label="Kode undangan saat ini">
            {kode ?? '........'}
          </output>
          <div className="kelola-aksi">
            <button type="button" className="btn" onClick={() => void salin()} disabled={!kode}>
              Salin
            </button>
            <button type="button" className="btn" onClick={() => void putar()} disabled={!kode}>
              Buat kode baru
            </button>
          </div>
        </div>
      )}
    </section>
  )
}

type Saring = 'semua' | 'aktif' | 'nonaktif'

function DaftarPenghuni() {
  const { profil } = useSesi()
  const toast = useToast()
  const konfirmasi = useKonfirmasi()
  const [daftar, setDaftar] = useState<Orang[] | null>(null)
  const [saring, setSaring] = useState<Saring>('aktif')
  const [kata, setKata] = useState('')
  const [ubah, setUbah] = useState<Orang | null>(null)

  const muat = useCallback(async () => {
    const { data, error } = await supabase!.from('profil').select('id, nama, kamar, lantai, peran, aktif').order('lantai').order('kamar')
    if (error) toast('Daftar penghuni gagal dimuat.', { nada: 'bahaya' })
    else setDaftar(data as Orang[])
  }, [toast])

  useEffect(() => {
    void muat()
  }, [muat])

  const tampil = useMemo(() => {
    const q = kata.trim().toLowerCase()
    return (daftar ?? []).filter((o) => (saring === 'semua' || (saring === 'aktif') === o.aktif) && (!q || `${o.nama} ${o.kamar ?? ''}`.toLowerCase().includes(q)))
  }, [daftar, saring, kata])

  const simpan = async (o: Orang, d: { aktif: boolean; peran: Peran; kamar: string; lantai: number }) => {
    const { error } = await supabase!.rpc('ubah_penghuni', { p_id: o.id, p_aktif: d.aktif, p_peran: d.peran, p_kamar: d.kamar, p_lantai: d.lantai })
    if (error) {
      toast(error.code === 'P0001' ? error.message : 'Perubahan gagal disimpan.', { nada: 'bahaya' })
      return false
    }
    toast(d.aktif ? `Data ${o.nama} disimpan` : `${o.nama} dinonaktifkan`)
    await muat()
    return true
  }

  const nonaktifkan = async (o: Orang) => {
    const ya = await konfirmasi({
      judul: `Nonaktifkan ${o.nama}?`,
      isi: 'Akun ini langsung tidak bisa membuka papan dan tidak lagi menerima notifikasi. Riwayat laporannya tetap ada. Bisa diaktifkan lagi kapan saja.',
      tombol: 'Nonaktifkan',
      nada: 'bahaya',
    })
    if (ya) await simpan(o, { aktif: false, peran: o.peran === 'pos' ? 'pos' : 'penghuni', kamar: o.kamar ?? '', lantai: o.lantai ?? 1 })
  }

  const jumlahAktif = (daftar ?? []).filter((o) => o.aktif).length

  return (
    <section className="kartu kelola-seksi" aria-labelledby="judul-penghuni">
      <div className="seksi-kepala">
        <h2 className="seksi-judul" id="judul-penghuni">
          Penghuni
        </h2>
        <p className="petunjuk">{daftar ? `${jumlahAktif} akun aktif dari ${daftar.length} yang pernah bergabung.` : 'Memuat daftar'}</p>
      </div>
      <div className="kelola-alat">
        <PilihChip<Saring>
          label="Status akun"
          nilai={saring}
          onUbah={setSaring}
          pilihan={[
            { id: 'aktif', label: 'Aktif' },
            { id: 'nonaktif', label: 'Nonaktif' },
            { id: 'semua', label: 'Semua' },
          ]}
        />
        <input type="search" className="input kelola-cari" placeholder="Cari nama atau kamar" aria-label="Cari penghuni" value={kata} onChange={(e) => setKata(e.target.value)} />
      </div>
      {daftar && tampil.length === 0 ? (
        <p className="petunjuk">{daftar.length <= 1 ? 'Belum ada penghuni. Bagikan kode undangan di atas.' : 'Tidak ada yang cocok.'}</p>
      ) : (
        <ul className="penghuni-daftar">
          {tampil.map((o) => {
            const sendiri = o.id === profil?.id
            const terkunci = sendiri || o.peran === 'pengelola'
            return (
              <li key={o.id} className={`penghuni-baris${o.aktif ? '' : ' is-nonaktif'}`}>
                <div className="penghuni-info">
                  <strong>{o.nama || '(tanpa nama)'}</strong>
                  {sendiri && <span className="meta-teks"> (kamu)</span>}
                  <span className="meta-teks">
                    {o.kamar ? `Kamar ${o.kamar}` : 'Kamar belum diisi'}
                    {o.lantai ? `, lantai ${o.lantai}` : ''}
                  </span>
                </div>
                <span className="badge badge--fasilitas">{NAMA_PERAN[o.peran]}</span>
                {!o.aktif && <span className="badge badge--dicari">Nonaktif</span>}
                {!terkunci && (
                  <div className="kelola-aksi">
                    <button type="button" className="btn btn--tipis" onClick={() => setUbah(o)}>
                      Ubah
                    </button>
                    {o.aktif ? (
                      <button type="button" className="btn btn--tipis" onClick={() => void nonaktifkan(o)}>
                        Nonaktifkan
                      </button>
                    ) : (
                      <button type="button" className="btn btn--tipis" onClick={() => void simpan(o, { aktif: true, peran: o.peran === 'pos' ? 'pos' : 'penghuni', kamar: o.kamar ?? '', lantai: o.lantai ?? 1 })}>
                        Aktifkan
                      </button>
                    )}
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
      <p className="petunjuk">Peran pengelola diberikan pemilik lewat SQL, tidak dari layar ini.</p>
      <FormUbah orang={ubah} onTutup={() => setUbah(null)} onSimpan={simpan} />
    </section>
  )
}

function FormUbah({ orang, onTutup, onSimpan }: { orang: Orang | null; onTutup: () => void; onSimpan: (o: Orang, d: { aktif: boolean; peran: Peran; kamar: string; lantai: number }) => Promise<boolean> }) {
  const [kamar, setKamar] = useState('')
  const [lantai, setLantai] = useState('')
  const [peran, setPeran] = useState<Peran>('penghuni')
  const [aktif, setAktif] = useState(true)
  const [galat, setGalat] = useState('')
  const [proses, setProses] = useState(false)

  useEffect(() => {
    if (!orang) return
    setKamar(orang.kamar ?? '')
    setLantai(String(orang.lantai ?? ''))
    setPeran(orang.peran === 'pos' ? 'pos' : 'penghuni')
    setAktif(orang.aktif)
    setGalat('')
  }, [orang])

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    if (!orang) return
    const l = Number(lantai)
    if (!Number.isInteger(l) || l < 1 || l > 20) {
      setGalat('Lantai antara 1 sampai 20.')
      return
    }
    setProses(true)
    const ok = await onSimpan(orang, { aktif, peran, kamar, lantai: l })
    setProses(false)
    if (ok) onTutup()
  }

  return (
    <Modal
      open={orang !== null}
      onClose={onTutup}
      title={orang ? `Ubah ${orang.nama}` : 'Ubah penghuni'}
      size="md"
      footer={
        <>
          <button type="button" className="btn" onClick={onTutup}>
            Batal
          </button>
          <button type="submit" form="form-ubah-penghuni" className="btn btn--utama" disabled={proses}>
            Simpan
          </button>
        </>
      }
    >
      <form id="form-ubah-penghuni" className="form" onSubmit={kirim} noValidate>
        <div className="form-baris">
          <Field label="Kamar">{(p) => <input {...p} className="input" value={kamar} maxLength={8} onChange={(e) => setKamar(e.target.value)} data-autofocus />}</Field>
          <Field label="Lantai" wajib error={galat}>
            {(p) => <input {...p} className="input" type="number" inputMode="numeric" min={1} max={20} value={lantai} onChange={(e) => setLantai(e.target.value)} />}
          </Field>
        </div>
        <div className="field">
          <span className="field-label">Peran</span>
          <PilihChip<Peran>
            label="Peran"
            nilai={peran}
            onUbah={setPeran}
            pilihan={[
              { id: 'penghuni', label: 'Penghuni' },
              { id: 'pos', label: 'Petugas pos' },
            ]}
          />
        </div>
        <label className="cek">
          <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} />
          <span className="cek-kotak" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="m5 12.5 4.5 4.5L19 7.5" />
            </svg>
          </span>
          <span>
            Akun aktif
            <span className="cek-sub">Akun nonaktif tidak bisa membuka papan.</span>
          </span>
        </label>
      </form>
    </Modal>
  )
}

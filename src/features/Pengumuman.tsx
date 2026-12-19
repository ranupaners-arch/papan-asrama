import { useMemo, useState } from 'react'
import type { KategoriInfo, Pengumuman, Peran } from '../types'
import { KATEGORI, KategoriBadge } from '../components/Badges'
import { keCsv, unduh } from '../lib/csv'
import { CentangSukses, IconArsip, IconCari, IconJam, IconMata, IconOrang, IconSampah, IconSemat, IconSihir, IconTambah, IconTutup, IconUnduh } from '../components/Icons'
import { AngkaHalus, Hitungan, KeadaanKosong, Sorot } from '../components/Kecil'
import { aktif, labelAudiens, totalSasaran, untukSaya } from '../lib/asrama'
import { tanggalPendek, waktuRelatif } from '../lib/time'

type Saring = 'semua' | KategoriInfo
type Tampilan = 'aktif' | 'arsip'

function unduhArsip(daftar: Pengumuman[], kata: string) {
  const f = (t?: number) => (t ? new Date(t).toISOString().slice(0, 16).replace('T', ' ') : '')
  const baris = [
    ['Diposting', 'Kategori', 'Judul', 'Isi', 'Penulis', 'Audiens', 'Tenggat', 'Kedaluwarsa', 'Sudah baca'],
    ...daftar.map((p) => [f(p.waktu), KATEGORI[p.kategori].label, p.judul, p.isi, p.penulis, labelAudiens(p.lantai), f(p.tenggat), f(p.kedaluwarsa), p.sudahBaca]),
  ]
  const tgl = new Date().toISOString().slice(0, 10)
  unduh(`arsip-pengumuman${kata.trim() ? '-pencarian' : ''}-${tgl}.csv`, keCsv(baris))
}

interface Props {
  data: Pengumuman[]
  dibaca: string[]
  sekarang: number
  peran: Peran
  fokusId: string | null
  onBuka: (id: string) => void
  onBaca: (p: Pengumuman) => void
  onSematkan: (p: Pengumuman) => void
  onHapus: (p: Pengumuman) => void
  onBaru: () => void
  onTempel: () => void
}

export function BacaBar({ p, ringkas }: { p: Pengumuman; ringkas?: boolean }) {
  const total = totalSasaran(p)
  const persen = Math.round((p.sudahBaca / total) * 100)
  const rendah = persen < 80
  return (
    <div className={`baca${rendah ? ' baca--rendah' : ''}`}>
      <div className="baca-baris">
        <span className="baca-teks">
          <IconMata size={14} />
          <strong>
            <AngkaHalus nilai={p.sudahBaca} /> dari {total}
          </strong>{' '}
          {ringkas ? 'sudah baca' : 'penghuni sudah baca'}
        </span>
        <span className="baca-persen">{persen}%</span>
      </div>
      <div className="baca-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={p.sudahBaca} aria-label="Penghuni yang sudah membaca">
        <span style={{ width: `${persen}%` }} />
      </div>
    </div>
  )
}

function Kartu({
  p,
  indeks,
  besar,
  sudah,
  sekarang,
  peran,
  fokus,
  kata,
  arsip,
  onBuka,
  onBaca,
  onSematkan,
  onHapus,
}: {
  p: Pengumuman
  indeks: number
  besar?: boolean
  sudah: boolean
  sekarang: number
  peran: Peran
  fokus: boolean
  kata: string
  arsip?: boolean
  onBuka: (id: string) => void
  onBaca: (p: Pengumuman) => void
  onSematkan: (p: Pengumuman) => void
  onHapus: (p: Pengumuman) => void
}) {
  const relevan = untukSaya(p.lantai)
  const pengelola = peran === 'pengelola'
  const perluBaca = peran === 'penghuni' && relevan && !sudah && !arsip
  return (
    <article
      id={`item-${p.id}`}
      className={`kartu kartu--info rise${besar ? ' kartu--sematan' : ''}${fokus ? ' is-fokus' : ''}${arsip ? ' is-arsip' : ''}${peran === 'penghuni' && !relevan ? ' is-lain' : ''}`}
      style={{ ['--i' as string]: Math.min(indeks, 10) }}
      data-kategori={p.kategori}
    >
      <div className="kartu-atas">
        <KategoriBadge kategori={p.kategori} />
        <span className="badge badge--audiens">
          <IconOrang size={13} />
          {labelAudiens(p.lantai)}
        </span>
        {p.sematkan && !arsip && (
          <span className="semat" title="Disematkan">
            <IconSemat size={14} />
            <span className="sr-only">Disematkan</span>
          </span>
        )}
        {perluBaca && (
          <span className="baru">
            <span className="titik" aria-hidden="true" />
            Baru
          </span>
        )}
      </div>
      <h3 className="kartu-judul">
        <button type="button" className="kartu-tautan" onClick={() => onBuka(p.id)}>
          <Sorot teks={p.judul} kata={kata} />
        </button>
      </h3>
      <p className="kartu-isi">
        <Sorot teks={p.isi.split('\n\n')[0]} kata={kata} />
      </p>
      {p.tenggat && (
        <p className={`tenggat${arsip ? ' tenggat--lewat' : ''}`}>
          <IconJam size={14} />
          {arsip ? (
            <>Berakhir {tanggalPendek(p.kedaluwarsa ?? p.tenggat)}</>
          ) : (
            <>
              Tenggat <Hitungan mulai={p.tenggat} durasiMenit={0} pendek />
            </>
          )}
        </p>
      )}
      {pengelola && !arsip && <BacaBar p={p} ringkas />}
      <div className="kartu-bawah">
        <span className="meta-teks">
          {p.dariWA && (
            <>
              <span className="dari-wa">dari WA</span> <span aria-hidden="true">·</span>{' '}
            </>
          )}
          {p.penulis} <span aria-hidden="true">·</span> {waktuRelatif(p.waktu, sekarang)}
        </span>
        {pengelola && (
          <span className="kartu-aksi">
            {!arsip && (
              <button
                type="button"
                className="icon-btn icon-btn--kecil"
                aria-pressed={p.sematkan}
                aria-label={p.sematkan ? `Lepas sematan: ${p.judul}` : `Sematkan: ${p.judul}`}
                title={p.sematkan ? 'Lepas sematan' : 'Sematkan di atas'}
                onClick={() => onSematkan(p)}
              >
                <IconSemat size={16} />
              </button>
            )}
            <button type="button" className="icon-btn icon-btn--kecil icon-btn--bahaya" aria-label={`Hapus: ${p.judul}`} title="Hapus" onClick={() => onHapus(p)}>
              <IconSampah size={16} />
            </button>
          </span>
        )}
      </div>
      {peran === 'penghuni' && relevan && !arsip && (
        <div className="baca-aksi">
          {sudah ? (
            <span className="sudah-baca" key="sudah">
              <CentangSukses size={14} />
              Sudah kamu baca
            </span>
          ) : (
            <button type="button" className="btn btn--utama btn--penuh" onClick={() => onBaca(p)}>
              <IconMata size={16} />
              Sudah saya baca
            </button>
          )}
        </div>
      )}
      {peran === 'penghuni' && !relevan && !arsip && <p className="bukan-untukmu">Untuk {labelAudiens(p.lantai).toLowerCase()}, tidak perlu kamu baca.</p>}
    </article>
  )
}

export function PanelPengumuman({ data, dibaca, sekarang, peran, fokusId, onBuka, onBaca, onSematkan, onHapus, onBaru, onTempel }: Props) {
  const [saring, setSaring] = useState<Saring>('semua')
  const [tampil, setTampil] = useState<Tampilan>('aktif')
  const [cariArsip, setCariArsip] = useState('')

  const { dalam, arsip } = useMemo(() => {
    const dalam = data.filter((p) => aktif(p, sekarang))
    const arsip = data.filter((p) => !aktif(p, sekarang)).sort((a, b) => (b.kedaluwarsa ?? 0) - (a.kedaluwarsa ?? 0))
    return { dalam, arsip }
  }, [data, sekarang])

  const hitung = useMemo(() => {
    const h: Record<Saring, number> = { semua: dalam.length, penting: 0, fasilitas: 0, keuangan: 0, umum: 0 }
    for (const p of dalam) h[p.kategori]++
    return h
  }, [dalam])

  const terfilter = useMemo(
    () => dalam.filter((p) => saring === 'semua' || p.kategori === saring).sort((a, b) => b.waktu - a.waktu),
    [dalam, saring],
  )
  const disematkan = terfilter.filter((p) => p.sematkan)
  const lainnya = terfilter.filter((p) => !p.sematkan)

  const arsipTampil = useMemo(() => {
    const q = cariArsip.trim().toLowerCase()
    if (!q) return arsip
    return arsip.filter((p) => `${p.judul} ${p.isi} ${p.penulis} ${KATEGORI[p.kategori].label}`.toLowerCase().includes(q))
  }, [arsip, cariArsip])

  const chip: { id: Saring; label: string }[] = [
    { id: 'semua', label: 'Semua' },
    ...(Object.keys(KATEGORI) as KategoriInfo[]).map((k) => ({ id: k, label: KATEGORI[k].label })),
  ]

  const propsKartu = { sekarang, peran, onBuka, onBaca, onSematkan, onHapus }
  const sudah = (id: string) => dibaca.includes(id)

  return (
    <div className="panel-isi">
      <div className="toolbar">
        <div className="chips" role="group" aria-label="Tampilan pengumuman">
          <button type="button" className="chip" aria-pressed={tampil === 'aktif'} data-aktif={tampil === 'aktif' || undefined} onClick={() => setTampil('aktif')}>
            Aktif<span className="chip-jumlah">{dalam.length}</span>
          </button>
          <button type="button" className="chip" aria-pressed={tampil === 'arsip'} data-aktif={tampil === 'arsip' || undefined} onClick={() => setTampil('arsip')}>
            <IconArsip size={14} />
            Arsip<span className="chip-jumlah">{arsip.length}</span>
          </button>
        </div>
        {peran === 'pengelola' && (
          <div className="toolbar-aksi">
            <button type="button" className="btn" onClick={onBaru}>
              <IconTambah size={16} />
              Tulis manual
            </button>
            <button type="button" className="btn btn--utama" onClick={onTempel}>
              <IconSihir size={16} />
              Tempel dari WhatsApp
            </button>
          </div>
        )}
      </div>

      {tampil === 'arsip' ? (
        <section aria-labelledby="judul-arsip" className="arsip">
          <div className="seksi-kepala">
            <h2 className="seksi-judul" id="judul-arsip">
              <IconArsip size={16} />
              Arsip pengumuman
            </h2>
            <p className="petunjuk">Pengumuman pindah ke sini otomatis setelah tenggatnya lewat.</p>
          </div>
          <div className="cari-arsip">
            <IconCari size={17} className="cari-arsip-ikon" />
            <input
              type="search"
              className="input"
              placeholder="Cari di arsip, misalnya fumigasi atau iuran"
              aria-label="Cari di arsip pengumuman"
              value={cariArsip}
              onChange={(e) => setCariArsip(e.target.value)}
            />
            {cariArsip && (
              <button type="button" className="cari-arsip-hapus" aria-label="Hapus pencarian arsip" onClick={() => setCariArsip('')}>
                <IconTutup size={15} />
              </button>
            )}
          </div>
          {arsipTampil.length > 0 && (
            <div className="arsip-unduh">
              <p className="petunjuk">
                {cariArsip ? `${arsipTampil.length} dari ${arsip.length} arsip cocok dengan pencarian.` : `${arsip.length} pengumuman di arsip.`}
              </p>
              <button type="button" className="btn btn--tipis" onClick={() => unduhArsip(arsipTampil, cariArsip)}>
                <IconUnduh size={16} />
                Unduh {cariArsip ? 'hasil' : 'arsip'} (CSV)
              </button>
            </div>
          )}
          {arsipTampil.length === 0 ? (
            <KeadaanKosong
              ikon={<IconArsip size={26} />}
              judul={cariArsip ? 'Tidak ada arsip yang cocok' : 'Arsip masih kosong'}
              isi={cariArsip ? 'Coba kata lain, misalnya judul atau nama pengurus.' : 'Pengumuman yang sudah lewat tenggatnya akan muncul di sini.'}
            />
          ) : (
            <div className="grid grid--info">
              {arsipTampil.map((p, i) => (
                <Kartu key={p.id} p={p} indeks={i} sudah arsip kata={cariArsip} fokus={fokusId === p.id} {...propsKartu} />
              ))}
            </div>
          )}
        </section>
      ) : (
        <>
          <div className="chips" role="group" aria-label="Saring pengumuman">
            {chip.map((c) => (
              <button key={c.id} type="button" className="chip" aria-pressed={saring === c.id} data-aktif={saring === c.id || undefined} onClick={() => setSaring(c.id)}>
                {c.label}
                <span className="chip-jumlah">{hitung[c.id]}</span>
              </button>
            ))}
          </div>

          {terfilter.length === 0 ? (
            <KeadaanKosong
              judul="Belum ada pengumuman di kategori ini"
              isi="Coba kategori lain, atau lihat semua pengumuman."
              aksi={
                <button type="button" className="btn" onClick={() => setSaring('semua')}>
                  Lihat semua
                </button>
              }
            />
          ) : (
            <>
              {disematkan.length > 0 && (
                <section aria-labelledby="judul-semat">
                  <h2 className="seksi-judul" id="judul-semat">
                    <IconSemat size={16} />
                    Disematkan
                  </h2>
                  <div className="grid grid--semat">
                    {disematkan.map((p, i) => (
                      <Kartu key={p.id} p={p} indeks={i} besar sudah={sudah(p.id)} kata="" fokus={fokusId === p.id} {...propsKartu} />
                    ))}
                  </div>
                </section>
              )}
              {lainnya.length > 0 && (
                <section aria-labelledby="judul-terbaru">
                  <h2 className="seksi-judul" id="judul-terbaru">
                    Terbaru
                  </h2>
                  <div className="grid grid--info">
                    {lainnya.map((p, i) => (
                      <Kartu key={p.id} p={p} indeks={i + disematkan.length} sudah={sudah(p.id)} kata="" fokus={fokusId === p.id} {...propsKartu} />
                    ))}
                  </div>
                </section>
              )}
            </>
          )}
        </>
      )}
    </div>
  )
}

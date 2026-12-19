import type { ReactNode } from 'react'
import type { BoardState, Peran, TabId } from '../types'
import { SAYA, aktif, totalSasaran, untukSaya } from '../lib/asrama'
import { indeksHari, jamMenit, sapaan, tanggalPanjang } from '../lib/time'
import { AngkaHalus, Hitungan } from './Kecil'
import { IconKalender, IconPiket } from './Icons'

interface Angka {
  tab: TabId
  label: string
  nilai: number
  sub: ReactNode
  nada: string
}

const NAMA = { penghuni: 'Salsa', pengelola: 'Pak Heru', pos: 'Pak Wahyu' } as const

/** Sapaan, dua fakta hari ini, dan empat angka yang bisa diklik. Tampil di halaman "Hari ini". */
export function Ringkasan({ state, peran, sekarang, onPilih }: { state: BoardState; peran: Peran; sekarang: number; onPilih: (t: TabId) => void }) {
  const d = new Date(sekarang)
  const hari = state.piket[indeksHari(d)]
  const berikut = state.kegiatan.filter((k) => k.mulai + k.durasiMenit * 60_000 > sekarang).sort((a, b) => a.mulai - b.mulai)[0]

  const dalam = state.pengumuman.filter((p) => aktif(p, sekarang))
  const belum = dalam.filter((p) => untukSaya(p.lantai) && !state.dibaca.includes(p.id)).length
  const semat = dalam.filter((p) => p.sematkan).length
  const rataBaca = dalam.length ? Math.round((dalam.reduce((n, p) => n + p.sudahBaca / totalSasaran(p), 0) / dalam.length) * 100) : 0
  const menunggu = state.paket.filter((p) => p.status === 'menunggu')
  const milikku = menunggu.filter((p) => p.penerima === SAYA.nama)
  const lewat = menunggu.filter((p) => p.batas < sekarang).length
  const terbuka = state.laporan.filter((l) => l.status !== 'selesai')
  const terdampak = terbuka.reduce((n, l) => n + l.terdampak, 0)
  const baru = terbuka.filter((l) => l.status === 'baru').length
  const dicari = state.barang.filter((b) => b.status === 'dicari').length
  const ketemu = state.barang.length - dicari

  const angka: Angka[] = [
    {
      tab: 'pengumuman',
      label: 'Pengumuman aktif',
      nilai: dalam.length,
      sub: peran === 'pengelola' ? `Terbaca rata-rata ${rataBaca}%` : `${belum} belum kamu baca, ${semat} disematkan`,
      nada: 'indigo',
    },
    {
      tab: 'paket',
      label: peran === 'penghuni' ? 'Paketmu di pos' : 'Paket di pos',
      nilai: peran === 'penghuni' ? milikku.length : menunggu.length,
      sub: peran === 'penghuni' ? (milikku[0] ? `Rak ${milikku[0].rak}, kode ${milikku[0].kode}` : 'Tidak ada paket untukmu') : `${lewat} lewat batas ambil`,
      nada: 'sky',
    },
    {
      tab: 'kerusakan',
      label: 'Laporan terbuka',
      nilai: terbuka.length,
      sub: `${terdampak} penghuni terdampak, ${baru} belum ditangani`,
      nada: 'rose',
    },
    {
      tab: 'barang',
      label: 'Barang masih dicari',
      nilai: dicari,
      sub: `${ketemu} sudah ketemu`,
      nada: 'amber',
    },
  ]

  return (
    <section className="ringkasan" aria-label="Ringkasan hari ini">
      <div className="sambut">
        <div className="sambut-teks">
          <p className="sambut-tgl">{tanggalPanjang(d)}</p>
          <h1 className="sambut-judul">
            {sapaan(d)}, {NAMA[peran]}
          </h1>
        </div>
        <ul className="sambut-fakta">
          <li>
            <button type="button" onClick={() => onPilih('piket')}>
              <span className="fakta-ikon"><IconPiket size={16} /></span>
              <span className="fakta-teks">
                <span className="fakta-label">Piket hari ini</span>
                <strong>{hari.nama.length ? hari.nama.join(', ') : 'Belum ada petugas'}</strong>
                <span className="fakta-sub">{hari.tugas}</span>
              </span>
            </button>
          </li>
          <li>
            <button type="button" onClick={() => onPilih('kegiatan')}>
              <span className="fakta-ikon"><IconKalender size={16} /></span>
              <span className="fakta-teks">
                <span className="fakta-label">Kegiatan terdekat</span>
                <strong>{berikut ? berikut.judul : 'Belum ada jadwal'}</strong>
                <span className="fakta-sub">
                  {berikut ? (
                    <>
                      {jamMenit(berikut.mulai)}, <Hitungan mulai={berikut.mulai} durasiMenit={berikut.durasiMenit} />
                    </>
                  ) : (
                    'Cek lagi nanti'
                  )}
                </span>
              </span>
            </button>
          </li>
        </ul>
      </div>

      <ul className="angka">
        {angka.map((a) => (
          <li key={a.tab}>
            <button type="button" className={`angka-btn angka--${a.nada}`} onClick={() => onPilih(a.tab)}>
              <span className="angka-label">{a.label}</span>
              <span className="angka-nilai">
                <AngkaHalus nilai={a.nilai} />
              </span>
              <span className="angka-sub">{a.sub}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}

import type { ReactNode } from 'react'
import type { TabId } from '../types'
import type { Hasil } from '../lib/search'
import { IconAlat, IconBeranda, IconCari, IconInfo, IconKalender, IconKotak, IconMegafon, IconPaket, IconPanahKanan, IconPerisai, IconPiket, IconRuang } from '../components/Icons'
import { KeadaanKosong, Sorot } from '../components/Kecil'

const IKON: Record<TabId, ReactNode> = {
  hari: <IconBeranda size={18} />,
  paket: <IconPaket size={18} />,
  kerusakan: <IconAlat size={18} />,
  ruang: <IconRuang size={18} />,
  info: <IconInfo size={18} />,
  pengumuman: <IconMegafon size={18} />,
  piket: <IconPiket size={18} />,
  kegiatan: <IconKalender size={18} />,
  barang: <IconKotak size={18} />,
  kelola: <IconPerisai size={18} />,
}

export function HasilCari({ hasil, kata, onPilih, onHapus }: { hasil: Hasil[]; kata: string; onPilih: (h: Hasil) => void; onHapus: () => void }) {
  if (hasil.length === 0) {
    return (
      <div className="panel-isi">
        <KeadaanKosong
          ikon={<IconCari size={26} />}
          judul={`Tidak ada hasil untuk "${kata.trim()}"`}
          isi="Coba kata lain, misalnya nama orang, nama barang, atau tempat."
          aksi={
            <button type="button" className="btn" onClick={onHapus}>
              Hapus pencarian
            </button>
          }
        />
      </div>
    )
  }
  return (
    <div className="panel-isi">
      <div className="seksi-kepala">
        <h2 className="seksi-judul">
          <IconCari size={16} />
          {hasil.length} hasil untuk &ldquo;{kata.trim()}&rdquo;
        </h2>
        <button type="button" className="btn btn--tipis" onClick={onHapus}>
          Hapus pencarian
        </button>
      </div>
      <ul className="hasil">
        {hasil.map((h, i) => (
          <li key={`${h.tab}-${h.id}`} className="rise" style={{ ['--i' as string]: Math.min(i, 8) }}>
            <button type="button" className="hasil-item" onClick={() => onPilih(h)}>
              <span className={`hasil-ikon hasil-ikon--${h.tab}`}>{IKON[h.tab]}</span>
              <span className="hasil-teks">
                <span className="hasil-label">{h.label}</span>
                <span className="hasil-judul">
                  <Sorot teks={h.judul} kata={kata} />
                </span>
                <span className="hasil-ringkas">
                  <Sorot teks={h.ringkas} kata={kata} />
                </span>
              </span>
              <IconPanahKanan size={16} className="hasil-panah" />
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}

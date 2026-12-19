import type { ReactNode } from 'react'
import type { BoardState, Laporan, Pengumuman, Peran, TabId } from '../types'
import { IconAlat, IconCentang, IconJam, IconKalender, IconKotak, IconMegafon, IconMata, IconOrang, IconPaket, IconPanahKanan, IconPiket, IconPolling, IconRuang } from '../components/Icons'
import { Hitungan } from '../components/Kecil'
import { RUANG, SAYA, aktif, cocokkan, totalSasaran, untukSaya } from '../lib/asrama'
import { HARI, indeksHari, jamMenit, NAMA_HARI } from '../lib/time'

interface Butir {
  id: string
  ikon: ReactNode
  nada: 'indigo' | 'teal' | 'amber' | 'rose'
  judul: string
  isi: ReactNode
  tab: TabId
  targetId?: string
  aksi?: { label: string; onKlik: () => void; ikon?: ReactNode }
}

interface Props {
  state: BoardState
  peran: Peran
  sekarang: number
  onPindah: (t: TabId, id?: string) => void
  onBaca: (p: Pengumuman) => void
  onSama: (l: Laporan) => void
}

export function HariIni({ state, peran, sekarang, onPindah, onBaca, onSama }: Props) {
  const dalam = state.pengumuman.filter((p) => aktif(p, sekarang))
  const menunggu = state.paket.filter((p) => p.status === 'menunggu')
  const terbuka = state.laporan.filter((l) => l.status !== 'selesai')
  const lewatBatas = menunggu.filter((p) => p.batas < sekarang)
  const hari0 = new Date(sekarang)
  hari0.setHours(0, 0, 0, 0)
  const awal = hari0.getTime()
  const akhir = awal + HARI

  const perhatian: Butir[] = []

  if (peran === 'penghuni') {
    for (const p of menunggu.filter((x) => x.penerima === SAYA.nama)) {
      perhatian.push({
        id: p.id,
        ikon: <IconPaket size={18} />,
        nada: 'teal',
        judul: `Paket ${p.kurir} menunggu di rak ${p.rak}`,
        isi: (
          <>
            Kode ambil <strong className="mono">{p.kode}</strong>. Batas ambil <Hitungan mulai={p.batas} durasiMenit={0} pendek />.
          </>
        ),
        tab: 'paket',
        targetId: p.id,
      })
    }
    for (const p of dalam.filter((x) => untukSaya(x.lantai) && !state.dibaca.includes(x.id)).sort((a, b) => Number(b.sematkan) - Number(a.sematkan)).slice(0, 3)) {
      perhatian.push({
        id: p.id,
        ikon: <IconMegafon size={18} />,
        nada: 'indigo',
        judul: p.judul,
        isi: p.tenggat ? (
          <>
            Belum kamu baca. Tenggat <Hitungan mulai={p.tenggat} durasiMenit={0} pendek />.
          </>
        ) : (
          'Belum kamu baca.'
        ),
        tab: 'pengumuman',
        targetId: p.id,
        aksi: { label: 'Sudah saya baca', onKlik: () => onBaca(p), ikon: <IconMata size={15} /> },
      })
    }
    for (const l of terbuka.filter((x) => x.lantai === SAYA.lantai && !x.saya && x.urgensi !== 'rendah').slice(0, 1)) {
      perhatian.push({
        id: l.id,
        ikon: <IconAlat size={18} />,
        nada: 'rose',
        judul: l.judul,
        isi: `${l.terdampak} penghuni terdampak di lantaimu. Mengalami hal yang sama? Cukup satu ketukan, tidak perlu lapor ulang.`,
        tab: 'kerusakan',
        targetId: l.id,
        aksi: { label: 'Saya juga mengalami', onKlik: () => onSama(l), ikon: <IconOrang size={15} /> },
      })
    }
    for (const p of cocokkan(state.barang, state.temuan).filter((x) => state.barang.find((b) => b.id === x.hilangId)?.pelapor === SAYA.nama)) {
      const t = state.temuan.find((x) => x.id === p.temuanId)
      if (t)
        perhatian.push({
          id: `cocok-${t.id}`,
          ikon: <IconKotak size={18} />,
          nada: 'amber',
          judul: `${t.nama} mungkin barangmu, ${p.skor}% mirip`,
          isi: `Ditemukan di ${t.lokasiTemu}, disimpan di ${t.lokasiSimpan}. Klaim dengan ciri yang hanya kamu tahu.`,
          tab: 'barang',
          targetId: t.id,
        })
    }
    for (const v of state.polling.filter((x) => !x.dipilih && x.berakhir > sekarang).slice(0, 1)) {
      perhatian.push({
        id: v.id,
        ikon: <IconPolling size={18} />,
        nada: 'indigo',
        judul: v.pertanyaan,
        isi: (
          <>
            Polling warga belum kamu isi. Ditutup <Hitungan mulai={v.berakhir} durasiMenit={0} pendek />.
          </>
        ),
        tab: 'kegiatan',
        targetId: v.id,
      })
    }
  }

  if (peran === 'pengelola') {
    for (const l of terbuka.filter((x) => x.status === 'baru').sort((a, b) => b.terdampak - a.terdampak).slice(0, 3)) {
      perhatian.push({
        id: l.id,
        ikon: <IconAlat size={18} />,
        nada: 'rose',
        judul: `${l.judul}`,
        isi: `${l.terdampak} penghuni terdampak, urgensi ${l.urgensi}. Belum ada yang menangani.`,
        tab: 'kerusakan',
        targetId: l.id,
      })
    }
    for (const p of dalam.filter((x) => Math.round((x.sudahBaca / totalSasaran(x)) * 100) < 90).sort((a, b) => a.sudahBaca / totalSasaran(a) - b.sudahBaca / totalSasaran(b)).slice(0, 2)) {
      perhatian.push({
        id: p.id,
        ikon: <IconMata size={18} />,
        nada: 'indigo',
        judul: p.judul,
        isi: `Baru dibaca ${p.sudahBaca} dari ${totalSasaran(p)} penghuni. Buka untuk melihat siapa yang belum dan kirim pengingat.`,
        tab: 'pengumuman',
        targetId: p.id,
      })
    }
    if (lewatBatas.length > 0)
      perhatian.push({
        id: 'lewat',
        ikon: <IconPaket size={18} />,
        nada: 'amber',
        judul: `${lewatBatas.length} paket melewati batas ambil`,
        isi: 'Koordinasikan retur ke kurir dengan petugas pos.',
        tab: 'paket',
      })
  }

  if (peran === 'pos') {
    const segera = menunggu.filter((p) => p.batas >= sekarang && p.batas - sekarang < 2 * HARI)
    perhatian.push({
      id: 'menunggu',
      ikon: <IconPaket size={18} />,
      nada: 'teal',
      judul: `${menunggu.length} paket belum diambil di rak`,
      isi: `${lewatBatas.length} lewat batas, ${segera.length} batasnya kurang dari 2 hari.`,
      tab: 'paket',
    })
    for (const p of lewatBatas.slice(0, 2))
      perhatian.push({
        id: p.id,
        ikon: <IconPaket size={18} />,
        nada: 'rose',
        judul: `Retur ${p.kurir} untuk ${p.penerima}, rak ${p.rak}`,
        isi: 'Lewat batas ambil. Siapkan pengembalian ke kurir.',
        tab: 'paket',
        targetId: p.id,
      })
    for (const t of state.temuan.filter((x) => x.status === 'diklaim'))
      perhatian.push({
        id: t.id,
        ikon: <IconKotak size={18} />,
        nada: 'amber',
        judul: `Serahkan ${t.nama} ke ${t.klaimOleh}`,
        isi: (
          <>
            Klaim lolos verifikasi. Kode klaim <strong className="mono">{t.kodeKlaim}</strong>.
          </>
        ),
        tab: 'barang',
        targetId: t.id,
      })
    const belumDiklaim = state.temuan.filter((x) => x.status === 'disimpan').length
    if (belumDiklaim > 0)
      perhatian.push({
        id: 'temuan',
        ikon: <IconKotak size={18} />,
        nada: 'indigo',
        judul: `${belumDiklaim} barang temuan menunggu pemilik`,
        isi: 'Tersimpan di rak temuan dan ruang pengurus.',
        tab: 'barang',
      })
  }

  // Jadwal hari ini
  const jadwal: { waktu: number; ikon: ReactNode; judul: string; ket: string; tab: TabId; targetId?: string }[] = []
  const hariIdx = indeksHari(new Date(sekarang))
  const piket = state.piket[hariIdx]
  if (piket.nama.length > 0) jadwal.push({ waktu: awal + 6 * 3_600_000, ikon: <IconPiket size={16} />, judul: `Piket: ${piket.tugas}`, ket: piket.nama.join(', '), tab: 'piket' })
  for (const k of state.kegiatan.filter((x) => x.mulai >= awal && x.mulai < akhir))
    jadwal.push({ waktu: k.mulai, ikon: <IconKalender size={16} />, judul: k.judul, ket: `${k.lokasi}, ${k.terdaftar} terdaftar`, tab: 'kegiatan', targetId: k.id })
  for (const b of state.booking.filter((x) => x.mulai >= awal && x.mulai < akhir))
    jadwal.push({ waktu: b.mulai, ikon: <IconRuang size={16} />, judul: `${RUANG[b.ruang].nama} dipakai ${b.nama}`, ket: `${jamMenit(b.mulai)} sampai ${jamMenit(b.selesai)}, ${b.keperluan}`, tab: 'ruang', targetId: b.id })
  for (const p of dalam.filter((x) => x.tenggat && x.tenggat >= awal && x.tenggat < akhir))
    jadwal.push({ waktu: p.tenggat ?? awal, ikon: <IconMegafon size={16} />, judul: p.judul, ket: 'Tenggat hari ini', tab: 'pengumuman', targetId: p.id })
  for (const v of state.polling.filter((x) => x.berakhir >= awal && x.berakhir < akhir && x.berakhir > sekarang))
    jadwal.push({ waktu: v.berakhir, ikon: <IconPolling size={16} />, judul: `Polling ditutup: ${v.pertanyaan}`, ket: '', tab: 'kegiatan', targetId: v.id })
  jadwal.sort((a, b) => a.waktu - b.waktu)

  return (
    <div className="panel-isi">
      <div className="hari-kolom">
        <section aria-labelledby="judul-perhatian">
          <h2 className="seksi-judul" id="judul-perhatian">
            {peran === 'penghuni' ? 'Perlu kamu lakukan' : peran === 'pengelola' ? 'Perlu perhatian pengelola' : 'Tugas pos hari ini'}
            <span className="chip-jumlah">{perhatian.length}</span>
          </h2>
          {perhatian.length === 0 ? (
            <p className="hari-kosong rise" style={{ ['--i' as string]: 0 }}>
              <IconCentang size={20} strokeWidth={2.25} />
              Tidak ada yang mendesak. Semua beres untuk saat ini.
            </p>
          ) : (
            <ul className="butir-daftar">
              {perhatian.map((b, i) => (
                <li key={b.id} className={`butir butir--${b.nada} rise`} style={{ ['--i' as string]: i }}>
                  <button type="button" className="butir-utama" onClick={() => onPindah(b.tab, b.targetId)}>
                    <span className="butir-ikon">{b.ikon}</span>
                    <span className="butir-teks">
                      <strong>{b.judul}</strong>
                      <span>{b.isi}</span>
                    </span>
                    {!b.aksi && <IconPanahKanan size={16} className="hasil-panah" />}
                  </button>
                  {b.aksi && (
                    <button type="button" className="btn btn--utama butir-aksi" onClick={b.aksi.onKlik}>
                      {b.aksi.ikon}
                      {b.aksi.label}
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="judul-jadwal-hari">
          <h2 className="seksi-judul" id="judul-jadwal-hari">
            <IconJam size={16} />
            Jadwal hari ini
          </h2>
          <ol className="garis-waktu">
            {jadwal.map((j, i) => (
              <li key={`${j.judul}-${i}`} className="rise" style={{ ['--i' as string]: i }} data-lewat={j.waktu < sekarang - 3_600_000 || undefined}>
                <button type="button" onClick={() => onPindah(j.tab, j.targetId)}>
                  <span className="garis-jam">{j.judul.startsWith('Piket') ? 'Seharian' : jamMenit(j.waktu)}</span>
                  <span className="garis-titik" aria-hidden="true">
                    {j.ikon}
                  </span>
                  <span className="garis-teks">
                    <strong>{j.judul}</strong>
                    {j.ket && <span>{j.ket}</span>}
                  </span>
                </button>
              </li>
            ))}
          </ol>
        </section>
      </div>
    </div>
  )
}

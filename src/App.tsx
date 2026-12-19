import { useCallback, useEffect, useMemo, useState } from 'react'
import type { Barang, Kegiatan, Laporan, Notif, Pengumuman, Peran, SlotPiket, TabId } from './types'
import { Topbar } from './components/Topbar'
import { Merek, NavBawah, NavSisi, type NavItem } from './components/Navigasi'
import { Akun } from './components/Akun'
import { PeranSwitch } from './components/PeranSwitch'
import { Ringkasan } from './components/Ringkasan'
import { IconAlat, IconBeranda, IconInfo, IconKalender, IconKotak, IconMegafon, IconPaket, IconPerisai, IconPiket, IconPulihkan, IconRuang } from './components/Icons'
import { useKonfirmasi } from './components/Konfirmasi'
import { useToast } from './components/Toast'
import { PanelBarangTemuan } from './features/BarangTemuan'
import { HariIni } from './features/HariIni'
import { HasilCari } from './features/HasilCari'
import { PanelInfo } from './features/Info'
import { PanelKelola } from './features/Kelola'
import { PanelKegiatan } from './features/Kegiatan'
import { PanelKerusakan } from './features/Kerusakan'
import { PanelPaket } from './features/Paket'
import { PanelPengumuman } from './features/Pengumuman'
import { DetailPengumuman, FormPengumuman } from './features/PengumumanModal'
import { PanelPiket } from './features/Piket'
import { PanelPolling } from './features/Polling'
import { PanelRuang } from './features/Ruang'
import { TempelWA } from './features/TempelWA'
import { ASRAMA, SAYA, NAMA_PERAN, aktif, totalSasaran, untukSaya } from './lib/asrama'
import { useNow, useTema } from './lib/hooks'
import { useSesi } from './lib/sesi'
import { MODE_ASLI } from './lib/supabase'
import { cari, type Hasil } from './lib/search'
import { useBoard } from './lib/store'
import { NAMA_HARI } from './lib/time'

const URUTAN: TabId[] = ['hari', 'pengumuman', 'paket', 'kerusakan', 'barang', 'piket', 'kegiatan', 'ruang', 'info', 'kelola']

export default function App() {
  const { state, dispatch, memuat } = useBoard()
  const toast = useToast()
  const konfirmasi = useKonfirmasi()
  const [tema, balikTema] = useTema()
  const { peran, setPeran, bolehGantiPeran } = useSesi()
  const sekarang = useNow(15_000)

  const [tab, setTab] = useState<TabId>('hari')
  const [arah, setArah] = useState<1 | -1>(1)
  const [kata, setKata] = useState('')
  const [detailId, setDetailId] = useState<string | null>(null)
  const [formBaru, setFormBaru] = useState(false)
  const [tempel, setTempel] = useState(false)
  const [fokusId, setFokusId] = useState<string | null>(null)

  const pilihTab = useCallback(
    (t: TabId) => {
      setArah(URUTAN.indexOf(t) >= URUTAN.indexOf(tab) ? 1 : -1)
      setTab(t)
      setKata('')
    },
    [tab],
  )

  // Gulir ke item yang dipilih dari hasil pencarian, lalu lepas sorotannya.
  useEffect(() => {
    if (!fokusId) return
    const t1 = window.setTimeout(() => {
      document.getElementById(`item-${fokusId}`)?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
    }, 120)
    const t2 = window.setTimeout(() => setFokusId(null), 2600)
    return () => {
      window.clearTimeout(t1)
      window.clearTimeout(t2)
    }
  }, [fokusId])

  const hasil = useMemo(() => cari(state, kata, peran, sekarang), [state, kata, peran, sekarang])
  const mencari = kata.trim().length > 0

  const bukaDetail = (id: string) => setDetailId(id)

  const pindah = useCallback(
    (t: TabId, id?: string) => {
      setArah(URUTAN.indexOf(t) >= URUTAN.indexOf(tab) ? 1 : -1)
      setTab(t)
      setKata('')
      setFokusId(id ?? null)
    },
    [tab],
  )

  const baca = (p: Pengumuman) => {
    dispatch({ type: 'pengumuman/dibaca', id: p.id })
    toast(`Tercatat sudah kamu baca. ${p.sudahBaca + 1} dari ${totalSasaran(p)} penghuni sudah baca.`)
  }

  const ingatkan = (p: Pengumuman, n: number) => toast(`Pengingat terkirim ke ${n} penghuni yang belum membaca "${p.judul}"`)

  const sama = (l: Laporan) => {
    dispatch({ type: 'laporan/sama', id: l.id })
    toast(`Tercatat. Sekarang ${l.terdampak + 1} penghuni terdampak, tidak perlu lapor ulang.`)
  }

  const gantiPeran = (p: Peran) => {
    if (p === peran) return
    setPeran(p)
    if (p === 'pos' && tab !== 'paket') pindah('paket')
    if (p !== 'pos' && tab === 'paket' && peran === 'pos') pindah('hari')
    toast(`Tampil sebagai ${NAMA_PERAN[p].toLowerCase()}. Aksi yang muncul menyesuaikan peran.`, { nada: 'info' })
  }

  const notifPeran = useMemo(() => state.notif.filter((n) => n.untuk.includes(peran)).sort((a, b) => b.waktu - a.waktu), [state.notif, peran])
  const bukaNotif = (n: Notif) => {
    dispatch({ type: 'notif/baca', id: n.id })
    pindah(n.tab, n.targetId)
  }

  const pilihHasil = (h: Hasil) => {
    if (h.tab === 'pengumuman') {
      pindah('pengumuman')
      bukaDetail(h.id)
      return
    }
    pindah(h.tab, h.id)
  }

  const sematkan = (p: Pengumuman) => {
    dispatch({ type: 'pengumuman/sematkan', id: p.id })
    toast(p.sematkan ? 'Sematan dilepas' : 'Disematkan di atas papan')
  }

  const hapusPengumuman = async (p: Pengumuman) => {
    const ya = await konfirmasi({
      judul: 'Hapus pengumuman ini?',
      isi: (
        <>
          <strong>{p.judul}</strong> akan hilang dari papan untuk semua penghuni. Tindakan ini tidak bisa dibatalkan.
        </>
      ),
      tombol: 'Hapus pengumuman',
      nada: 'bahaya',
    })
    if (!ya) return
    dispatch({ type: 'pengumuman/hapus', id: p.id })
    toast('Pengumuman dihapus', { nada: 'info' })
  }

  const tukarPiket = (a: SlotPiket, b: SlotPiket) => {
    dispatch({ type: 'piket/tukar', a, b })
    toast(`${a.nama} (${NAMA_HARI[a.hari]}) dan ${b.nama} (${NAMA_HARI[b.hari]}) sudah bertukar giliran`)
  }

  const ikut = (k: Kegiatan) => {
    dispatch({ type: 'kegiatan/ikut', id: k.id })
    toast(k.ikut ? `Pendaftaran ${k.judul} dibatalkan` : `Kamu terdaftar di ${k.judul}`, { nada: k.ikut ? 'info' : 'sukses' })
  }

  const lapor = (b: Omit<Barang, 'dilaporkan' | 'status'>) => {
    dispatch({ type: 'barang/tambah', data: b })
    toast('Laporan diposting. Semoga cepat ketemu.')
  }

  const ketemu = (b: Barang, catatan: string) => {
    dispatch({ type: 'barang/status', id: b.id, status: 'ketemu', catatan: catatan || undefined })
    toast(`Kabar baik, ${b.nama} sudah ketemu`)
  }

  const cariLagi = async (b: Barang) => {
    const ya = await konfirmasi({
      judul: 'Buka lagi pencarian?',
      isi: (
        <>
          <strong>{b.nama}</strong> kembali ditandai &ldquo;Masih dicari&rdquo; dan catatan penemuan dihapus.
        </>
      ),
      tombol: 'Ya, cari lagi',
    })
    if (!ya) return
    dispatch({ type: 'barang/status', id: b.id, status: 'dicari' })
    toast(`${b.nama} ditandai masih dicari`, { nada: 'info' })
  }

  const hapusBarang = async (b: Barang) => {
    const ya = await konfirmasi({
      judul: 'Hapus laporan ini?',
      isi: (
        <>
          Laporan <strong>{b.nama}</strong> akan dihapus dari papan. Tindakan ini tidak bisa dibatalkan.
        </>
      ),
      tombol: 'Hapus laporan',
      nada: 'bahaya',
    })
    if (!ya) return
    dispatch({ type: 'barang/hapus', id: b.id })
    toast('Laporan dihapus', { nada: 'info' })
  }

  const resetData = async () => {
    const ya = await konfirmasi({
      judul: 'Kembalikan ke data contoh?',
      isi: 'Semua perubahan yang kamu buat di browser ini (laporan, pengumuman, tukar piket, pendaftaran) akan diganti dengan data contoh awal.',
      tombol: 'Kembalikan data contoh',
      nada: 'bahaya',
    })
    if (!ya) return
    dispatch({ type: 'reset' })
    setKata('')
    setDetailId(null)
    toast('Data contoh dipulihkan', { nada: 'info' })
  }

  const dicari = state.barang.filter((b) => b.status === 'dicari').length
  const belumDibaca = state.pengumuman.filter((p) => aktif(p, sekarang) && untukSaya(p.lantai) && !state.dibaca.includes(p.id)).length
  const paketJumlah = state.paket.filter((p) => p.status === 'menunggu' && (peran !== 'penghuni' || p.penerima === SAYA.nama)).length
  const rusakTerbuka = state.laporan.filter((l) => l.status !== 'selesai').length
  const tabs: NavItem<TabId>[] = [
    { id: 'hari', label: 'Hari ini', ikon: <IconBeranda size={18} /> },
    { id: 'pengumuman', label: 'Pengumuman', ikon: <IconMegafon size={18} />, jumlah: peran === 'penghuni' ? belumDibaca : 0 },
    { id: 'paket', label: 'Paket', ikon: <IconPaket size={18} />, jumlah: paketJumlah },
    { id: 'kerusakan', label: 'Kerusakan', ikon: <IconAlat size={18} />, jumlah: rusakTerbuka },
    { id: 'barang', label: 'Barang', ikon: <IconKotak size={18} />, jumlah: dicari },
    { id: 'piket', label: 'Jadwal piket', ikon: <IconPiket size={18} /> },
    { id: 'kegiatan', label: 'Kegiatan', ikon: <IconKalender size={18} /> },
    { id: 'ruang', label: 'Ruang bersama', ikon: <IconRuang size={18} /> },
    { id: 'info', label: 'Tata tertib', ikon: <IconInfo size={18} /> },
    ...(peran === 'pengelola' ? [{ id: 'kelola' as TabId, label: 'Kelola', ikon: <IconPerisai size={18} /> }] : []),
  ]

  const idUtama: TabId[] = peran === 'pos' ? ['hari', 'paket', 'barang', 'pengumuman'] : ['hari', 'pengumuman', 'piket', 'barang']
  const navUtama = idUtama.map((id) => tabs.find((t) => t.id === id)!)
  const navLain = tabs.filter((t) => !idUtama.includes(t.id))
  const labelTab = tabs.find((t) => t.id === tab)?.label ?? ''

  const detail = state.pengumuman.find((p) => p.id === detailId) ?? null
  const tanggal = new Date(sekarang)

  return (
    <div className="app">
      <a href="#konten" className="lewati">
        Lompat ke konten
      </a>
      <aside className="sisi">
        <Merek />
        <div className="sisi-peran">
          {bolehGantiPeran ? (
            <>
              <p className="sisi-judul" id="judul-peran">
                Lihat papan sebagai
              </p>
              <PeranSwitch peran={peran} onUbah={gantiPeran} />
            </>
          ) : (
            <Akun />
          )}
        </div>
        <NavSisi items={tabs} aktif={tab} onPilih={pilihTab} />
        <p className="sisi-kaki">{MODE_ASLI ? 'Data tersimpan di server asrama dan diperbarui langsung.' : 'Demo Cosmo Hacks 2026. Data contoh, tersimpan di browser ini.'}</p>
      </aside>

      <div className="isi">
        <Topbar
          sekarang={sekarang}
          tema={tema}
          onTema={balikTema}
          notif={notifPeran}
          onNotif={bukaNotif}
          onNotifSemua={() => dispatch({ type: 'notif/semua', untuk: peran })}
          kata={kata}
          onKata={setKata}
          peranHP={bolehGantiPeran ? <PeranSwitch peran={peran} onUbah={gantiPeran} /> : <Akun hp />}
        />

      <main id="konten" className="wadah utama">
        {memuat && (
          <p className="petunjuk" role="status">
            Memuat data asrama
          </p>
        )}
        {!mencari && tab === 'hari' && <Ringkasan state={state} peran={peran} sekarang={sekarang} onPilih={pilihTab} />}
        <div
          key={mencari ? 'cari' : tab}
          id="papan-panel"
          role="region"
          aria-label={mencari ? 'Hasil pencarian' : labelTab}
          className="panel"
          style={{ ['--dx' as string]: `${arah * 12}px` }}
        >
          {mencari ? (
            <HasilCari hasil={hasil} kata={kata} onPilih={pilihHasil} onHapus={() => setKata('')} />
          ) : tab === 'hari' ? (
            <HariIni state={state} peran={peran} sekarang={sekarang} onPindah={pindah} onBaca={baca} onSama={sama} />
          ) : tab === 'pengumuman' ? (
            <PanelPengumuman
              data={state.pengumuman}
              dibaca={state.dibaca}
              sekarang={sekarang}
              peran={peran}
              fokusId={fokusId}
              onBuka={bukaDetail}
              onBaca={baca}
              onSematkan={sematkan}
              onHapus={hapusPengumuman}
              onBaru={() => setFormBaru(true)}
              onTempel={() => setTempel(true)}
            />
          ) : tab === 'paket' ? (
            <PanelPaket peran={peran} sekarang={sekarang} fokusId={fokusId} kata="" />
          ) : tab === 'kerusakan' ? (
            <PanelKerusakan peran={peran} sekarang={sekarang} fokusId={fokusId} kata="" />
          ) : tab === 'piket' ? (
            <PanelPiket
              piket={state.piket}
              selesai={state.piketSelesai}
              sekarang={tanggal}
              fokusId={fokusId}
              kata=""
              onSelesai={(kunci) => dispatch({ type: 'piket/selesai', kunci })}
              onTukar={tukarPiket}
              pengelola={peran === 'pengelola'}
            />
          ) : tab === 'kegiatan' ? (
            <PanelKegiatan data={state.kegiatan} sekarang={sekarang} fokusId={fokusId} kata="" onIkut={ikut} bolehIkut={peran === 'penghuni'} pengelola={peran === 'pengelola'}>
              <PanelPolling peran={peran} sekarang={sekarang} fokusId={fokusId} />
            </PanelKegiatan>
          ) : tab === 'ruang' ? (
            <PanelRuang peran={peran} sekarang={sekarang} fokusId={fokusId} />
          ) : tab === 'info' ? (
            <PanelInfo kata="" />
          ) : tab === 'kelola' ? (
            <PanelKelola sekarang={sekarang} />
          ) : (
            <PanelBarangTemuan
              peran={peran}
              sekarang={sekarang}
              fokusId={fokusId}
              kata=""
              onLapor={lapor}
              onKetemu={ketemu}
              onCariLagi={cariLagi}
              onHapus={hapusBarang}
            />
          )}
        </div>
      </main>

      <footer className="wadah kaki">
        {MODE_ASLI ? (
          <p>Papan {ASRAMA.nama}. Pengumuman, paket, dan laporan tersimpan di server asrama.</p>
        ) : (
          <>
            <p>Papan Asrama Kenanga, proyek Cosmo Hacks 2026. Semua nama dan data di sini fiktif, tersimpan di browser ini.</p>
            <button type="button" className="btn btn--tipis" onClick={resetData}>
              <IconPulihkan size={16} />
              Kembalikan data contoh
            </button>
          </>
        )}
      </footer>
      </div>

      <NavBawah utama={navUtama} lainnya={navLain} aktif={tab} onPilih={pilihTab} />

      <DetailPengumuman
        data={detail}
        peran={peran}
        sudah={detail ? state.dibaca.includes(detail.id) : false}
        sekarang={sekarang}
        onTutup={() => setDetailId(null)}
        onSematkan={sematkan}
        onHapus={hapusPengumuman}
        onBaca={baca}
        onIngatkan={ingatkan}
      />
      <TempelWA
        open={tempel}
        onTutup={() => setTempel(false)}
        onSimpan={(d) => {
          dispatch({ type: 'pengumuman/tambah', data: d })
          setTempel(false)
          pindah('pengumuman')
          toast('Kartu diposting dari teks WhatsApp. Penghuni diberi tahu lewat notifikasi.')
        }}
      />
      <FormPengumuman
        open={formBaru}
        onTutup={() => setFormBaru(false)}
        onSimpan={(d) => {
          dispatch({ type: 'pengumuman/tambah', data: d })
          setFormBaru(false)
          toast(d.sematkan ? 'Pengumuman diposting dan disematkan' : 'Pengumuman diposting')
        }}
      />
    </div>
  )
}

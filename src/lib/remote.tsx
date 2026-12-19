import { useCallback, useEffect, useMemo, useRef, useState, type Dispatch, type ReactNode } from 'react'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { BoardState, Notif, Peran, PiketHari, Temuan } from '../types'
import { useToast } from '../components/Toast'
import { BoardContext, reducer, type Aksi, type Konteks } from './store'
import { useSesi } from './sesi'
import { supabase } from './supabase'
import { SEMUA_PENGHUNI } from './asrama'
import { tautanFoto } from './foto'

type Baris = Record<string, any> // eslint-disable-line @typescript-eslint/no-explicit-any

const ms = (v: unknown): number => (v ? Date.parse(String(v)) : 0)
const iso = (v?: number | null): string | null => (v ? new Date(v).toISOString() : null)
const angka = (v: unknown) => Number(v ?? 0)

function hariKosong(): PiketHari {
  return { tugas: 'Belum diatur', area: '', nama: [] }
}

// Tampilan mengandaikan tujuh hari piket selalu ada, jadi keadaan awal pun harus begitu.
const KOSONG: BoardState = {
  pengumuman: [], piket: Array.from({ length: 7 }, hariKosong), piketSelesai: [], kegiatan: [], barang: [], dibaca: [], paket: [],
  laporan: [], booking: [], polling: [], temuan: [], notif: [],
}

/** Pesan galat ramah untuk kode galat Postgres yang umum. */
export function pesanGalat(e: { code?: string; message?: string } | null | undefined): string {
  if (!e) return 'Terjadi galat. Coba lagi.'
  if (e.code === '23P01') return 'Jam itu sudah dipesan orang lain. Pilih jam lain.'
  if (e.code === '42501') return 'Kamu tidak punya izin untuk aksi ini.'
  if (e.code === '23505') return 'Data ini sudah tercatat.'
  if (e.code === 'P0001' && e.message) return e.message
  if (e.code === '23514') return 'Isian tidak memenuhi batas yang diizinkan.'
  return 'Tidak tersambung ke server. Periksa koneksi lalu coba lagi.'
}

async function ambil<T>(p: PromiseLike<{ data: T | null; error: { code?: string; message?: string } | null }>): Promise<T> {
  const { data, error } = await p
  if (error) throw error
  return (data ?? ([] as unknown)) as T
}

/** Membaca seluruh papan sesuai hak pengguna (RLS memangkas yang tidak boleh dilihat). */
export async function muatPapan(k: SupabaseClient, uid: string, peran: Peran): Promise<BoardState> {
  const [peng, jumlahBaca, dibacaSaya, pembaca, piket, selesai, keg, jmlPeserta, pesertaSaya, barang, paket, lap, riwayat, jmlTerdampak, terdampakSaya, booking, pol, opsi, hasil, suaraSaya, temuan, rahasia, notif, notifDibaca] =
    await Promise.all([
      ambil<Baris[]>(k.from('pengumuman').select('*').order('waktu', { ascending: false })),
      ambil<Baris[]>(k.rpc('jumlah_baca')),
      ambil<Baris[]>(k.from('sudah_dibaca').select('pengumuman_id').eq('profil_id', uid)),
      peran === 'pengelola' ? ambil<Baris[]>(k.from('sudah_dibaca').select('pengumuman_id, profil_id')) : Promise.resolve([] as Baris[]),
      ambil<Baris[]>(k.from('piket').select('*').order('hari')),
      ambil<Baris[]>(k.from('piket_selesai').select('kunci')),
      ambil<Baris[]>(k.from('kegiatan').select('*').order('mulai')),
      ambil<Baris[]>(k.rpc('jumlah_peserta')),
      ambil<Baris[]>(k.from('kegiatan_peserta').select('kegiatan_id').eq('profil_id', uid)),
      ambil<Baris[]>(k.from('barang').select('*').order('dilaporkan', { ascending: false })),
      ambil<Baris[]>(k.from('paket').select('*').order('tiba', { ascending: false })),
      ambil<Baris[]>(k.from('laporan').select('*').order('waktu', { ascending: false })),
      ambil<Baris[]>(k.from('laporan_riwayat').select('*').order('waktu')),
      ambil<Baris[]>(k.rpc('jumlah_terdampak')),
      ambil<Baris[]>(k.from('laporan_terdampak').select('laporan_id').eq('profil_id', uid)),
      ambil<Baris[]>(k.from('booking').select('*').order('mulai')),
      ambil<Baris[]>(k.from('polling').select('*').order('berakhir', { ascending: false })),
      ambil<Baris[]>(k.from('polling_opsi').select('*').order('urut')),
      ambil<Baris[]>(k.rpc('hasil_suara')),
      ambil<Baris[]>(k.from('suara').select('polling_id, opsi_id').eq('profil_id', uid)),
      ambil<Baris[]>(k.from('temuan').select('*').order('waktu_temu', { ascending: false })),
      peran === 'pos' ? ambil<Baris[]>(k.from('temuan_rahasia').select('*')) : Promise.resolve([] as Baris[]),
      ambil<Baris[]>(k.from('notifikasi').select('*').order('waktu', { ascending: false }).limit(60)),
      ambil<Baris[]>(k.from('notifikasi_dibaca').select('notif_id').eq('profil_id', uid)),
    ])

  const jb = new Map(jumlahBaca.map((r) => [r.pengumuman_id, angka(r.jumlah)]))
  const pembacaPer = new Map<string, string[]>()
  for (const r of pembaca) pembacaPer.set(r.pengumuman_id, [...(pembacaPer.get(r.pengumuman_id) ?? []), r.profil_id])

  const jp = new Map(jmlPeserta.map((r) => [r.kegiatan_id, angka(r.jumlah)]))
  const ikut = new Set(pesertaSaya.map((r) => r.kegiatan_id))
  const jt = new Map(jmlTerdampak.map((r) => [r.laporan_id, angka(r.jumlah)]))
  const sayaTerdampak = new Set(terdampakSaya.map((r) => r.laporan_id))
  const suaraPer = new Map(hasil.map((r) => [r.opsi_id, angka(r.jumlah)]))
  const pilihan = new Map(suaraSaya.map((r) => [r.polling_id, r.opsi_id]))
  const rahasiaPer = new Map(rahasia.map((r) => [r.temuan_id, r.ciri_rahasia as string]))
  const dibacaNotif = new Set(notifDibaca.map((r) => r.notif_id))

  const hariPiket: PiketHari[] = Array.from({ length: 7 }, hariKosong)
  for (const r of piket) hariPiket[r.hari] = { tugas: r.tugas, area: r.area, nama: r.nama ?? [] }

  const tautan = await tautanFoto([...barang, ...temuan].map((r) => r.foto_path).filter(Boolean))
  const url = (j?: string | null) => (j ? tautan.get(j) : undefined)

  return {
    pengumuman: peng.map((r) => ({
      id: r.id, judul: r.judul, isi: r.isi, kategori: r.kategori, penulis: r.penulis, waktu: ms(r.waktu),
      sematkan: r.sematkan, lantai: r.lantai?.length ? r.lantai : undefined,
      tenggat: r.tenggat ? ms(r.tenggat) : undefined, kedaluwarsa: r.kedaluwarsa ? ms(r.kedaluwarsa) : undefined,
      sudahBaca: jb.get(r.id) ?? 0, pembaca: peran === 'pengelola' ? (pembacaPer.get(r.id) ?? []) : undefined,
      dariWA: r.dari_wa || undefined,
    })),
    piket: hariPiket,
    piketSelesai: selesai.map((r) => r.kunci),
    kegiatan: keg.map((r) => ({
      id: r.id, judul: r.judul, deskripsi: r.deskripsi, lokasi: r.lokasi, mulai: ms(r.mulai), durasiMenit: r.durasi_menit,
      penyelenggara: r.penyelenggara, kuota: r.kuota, terdaftar: jp.get(r.id) ?? 0, ikut: ikut.has(r.id),
    })),
    barang: barang.map((r) => ({
      id: r.id, nama: r.nama, jenis: r.jenis, ciri: r.ciri, lokasi: r.lokasi, waktuHilang: ms(r.waktu_hilang),
      dilaporkan: ms(r.dilaporkan), pelapor: r.pelapor, kontak: r.kontak, status: r.status,
      ketemuPada: r.ketemu_pada ? ms(r.ketemu_pada) : undefined, catatanKetemu: r.catatan_ketemu ?? undefined,
      fotoPath: r.foto_path ?? undefined, fotoUrl: url(r.foto_path),
    })),
    dibaca: dibacaSaya.map((r) => r.pengumuman_id),
    paket: paket.map((r) => ({
      id: r.id, penerima: r.penerima, penerimaId: r.penerima_id ?? undefined, kamar: r.kamar, kurir: r.kurir, resi: r.resi,
      rak: r.rak, kode: r.kode, tiba: ms(r.tiba), batas: ms(r.batas), status: r.status,
      diambilPada: r.diambil_pada ? ms(r.diambil_pada) : undefined,
    })),
    laporan: lap.map((r) => ({
      id: r.id, judul: r.judul, lokasi: r.lokasi, lantai: r.lantai, kategori: r.kategori, urgensi: r.urgensi,
      deskripsi: r.deskripsi, status: r.status, pelapor: r.pelapor, waktu: ms(r.waktu),
      terdampak: Math.max(1, jt.get(r.id) ?? 1), saya: sayaTerdampak.has(r.id),
      riwayat: riwayat.filter((x) => x.laporan_id === r.id).map((x) => ({ status: x.status, waktu: ms(x.waktu), catatan: x.catatan ?? undefined })),
    })),
    booking: booking.map((r) => ({
      id: r.id, ruang: r.ruang, mulai: ms(r.mulai), selesai: ms(r.selesai), nama: r.nama, keperluan: r.keperluan, milikku: r.profil_id === uid,
    })),
    polling: pol.map((r) => ({
      id: r.id, pertanyaan: r.pertanyaan, konteks: r.konteks, berakhir: ms(r.berakhir),
      opsi: opsi.filter((o) => o.polling_id === r.id).map((o) => ({ id: o.id, teks: o.teks, suara: suaraPer.get(o.id) ?? 0 })),
      dipilih: pilihan.get(r.id),
    })),
    temuan: temuan.map((r) => ({
      id: r.id, nama: r.nama, jenis: r.jenis, ciri: r.ciri, ciriRahasia: rahasiaPer.get(r.id) ?? '', lokasiTemu: r.lokasi_temu,
      lokasiSimpan: r.lokasi_simpan, waktuTemu: ms(r.waktu_temu), penemu: r.penemu, status: r.status, percobaan: r.percobaan,
      klaimOleh: r.klaim_oleh ?? undefined, klaimBarangId: r.klaim_barang_id ?? undefined, kodeKlaim: r.kode_klaim ?? undefined,
      diserahkanPada: r.diserahkan_pada ? ms(r.diserahkan_pada) : undefined,
      fotoPath: r.foto_path ?? undefined, fotoUrl: url(r.foto_path),
    })),
    notif: notif.map<Notif>((r) => ({
      id: r.id, jenis: r.jenis, judul: r.judul, isi: r.isi, waktu: ms(r.waktu), untuk: [peran], tab: r.tab,
      targetId: r.target_id ?? undefined, dibaca: dibacaNotif.has(r.id),
    })),
  }
}

/** Menerjemahkan satu aksi UI menjadi tulis ke database. Melempar galat Supabase bila gagal. */
async function tulis(k: SupabaseClient, s: BoardState, a: Aksi, asramaId: string): Promise<void> {
  const cek = async (p: PromiseLike<{ error: { code?: string; message?: string } | null }>) => {
    const { error } = await p
    if (error) throw error
  }
  switch (a.type) {
    case 'pengumuman/tambah': {
      const d = a.data
      return cek(k.from('pengumuman').insert({
        judul: d.judul, isi: d.isi, kategori: d.kategori, penulis: d.penulis, sematkan: d.sematkan, lantai: d.lantai ?? [],
        tenggat: iso(d.tenggat), kedaluwarsa: iso(d.kedaluwarsa), dari_wa: d.dariWA ?? false,
      }))
    }
    case 'pengumuman/hapus':
      return cek(k.from('pengumuman').delete().eq('id', a.id))
    case 'pengumuman/sematkan': {
      const p = s.pengumuman.find((x) => x.id === a.id)
      return cek(k.from('pengumuman').update({ sematkan: !p?.sematkan }).eq('id', a.id))
    }
    case 'pengumuman/dibaca':
      return cek(k.from('sudah_dibaca').upsert({ pengumuman_id: a.id }, { onConflict: 'pengumuman_id,profil_id', ignoreDuplicates: true }))
    case 'piket/tukar':
      return cek(k.rpc('tukar_piket', { p_hari_a: a.a.hari, p_nama_a: a.a.nama, p_hari_b: a.b.hari, p_nama_b: a.b.nama }))
    case 'piket/selesai':
      return cek(s.piketSelesai.includes(a.kunci)
        ? k.from('piket_selesai').delete().eq('kunci', a.kunci)
        : k.from('piket_selesai').insert({ kunci: a.kunci }))
    case 'kegiatan/ikut': {
      const g = s.kegiatan.find((x) => x.id === a.id)
      return cek(g?.ikut
        ? k.from('kegiatan_peserta').delete().eq('kegiatan_id', a.id)
        : k.from('kegiatan_peserta').insert({ kegiatan_id: a.id }))
    }
    case 'barang/tambah': {
      const d = a.data
      return cek(k.from('barang').insert({
        nama: d.nama, jenis: d.jenis, ciri: d.ciri, lokasi: d.lokasi, waktu_hilang: iso(d.waktuHilang), pelapor: d.pelapor, kontak: d.kontak, foto_path: d.fotoPath ?? null,
      }))
    }
    case 'barang/status':
      return cek(k.from('barang').update(
        a.status === 'ketemu'
          ? { status: 'ketemu', ketemu_pada: new Date().toISOString(), catatan_ketemu: a.catatan ?? null }
          : { status: 'dicari', ketemu_pada: null, catatan_ketemu: null },
      ).eq('id', a.id))
    case 'barang/hapus':
      return cek(k.from('barang').delete().eq('id', a.id))
    case 'paket/tambah': {
      const d = a.data
      const orang = d.penerimaId ? { id: d.penerimaId } : SEMUA_PENGHUNI.find((x) => x.nama === d.penerima && x.kamar === d.kamar)
      return cek(k.from('paket').insert({
        penerima_id: orang?.id ?? null, penerima: d.penerima, kamar: d.kamar, kurir: d.kurir, resi: d.resi, rak: d.rak, kode: d.kode, batas: iso(d.batas),
      }))
    }
    case 'paket/ambil':
      return cek(k.from('paket').update({ status: 'diambil', diambil_pada: new Date().toISOString() }).eq('id', a.id))
    case 'laporan/tambah': {
      const d = a.data
      return cek(k.from('laporan').insert({
        judul: d.judul, lokasi: d.lokasi, lantai: d.lantai, kategori: d.kategori, urgensi: d.urgensi, deskripsi: d.deskripsi, pelapor: d.pelapor,
      }))
    }
    case 'laporan/sama': {
      const l = s.laporan.find((x) => x.id === a.id)
      return cek(l?.saya
        ? k.from('laporan_terdampak').delete().eq('laporan_id', a.id)
        : k.from('laporan_terdampak').insert({ laporan_id: a.id }))
    }
    case 'laporan/status':
      return cek(k.rpc('ubah_status_laporan', { p_id: a.id, p_status: a.status, p_catatan: a.catatan ?? null }))
    case 'booking/tambah': {
      const d = a.data
      return cek(k.from('booking').insert({ ruang: d.ruang, mulai: iso(d.mulai), selesai: iso(d.selesai), nama: d.nama, keperluan: d.keperluan }))
    }
    case 'booking/batal':
      return cek(k.from('booking').delete().eq('id', a.id))
    case 'polling/pilih':
      return cek(k.from('suara').insert({ polling_id: a.id, opsi_id: a.opsi }))
    case 'temuan/tambah': {
      const d = a.data
      const { data, error } = await k.from('temuan').insert({
        nama: d.nama, jenis: d.jenis, ciri: d.ciri, lokasi_temu: d.lokasiTemu, lokasi_simpan: d.lokasiSimpan, waktu_temu: iso(d.waktuTemu), penemu: d.penemu, foto_path: d.fotoPath ?? null,
      }).select('id').single()
      if (error) throw error
      return cek(k.from('temuan_rahasia').insert({ temuan_id: data.id, ciri_rahasia: d.ciriRahasia }))
    }
    case 'temuan/klaim':
      return // Klaim berjalan lewat klaim() di konteks (fungsi server), bukan dispatch.
    case 'temuan/serahkan':
      return cek(k.rpc('serahkan_temuan', { p_id: a.id }))
    case 'piket/atur':
      return cek(k.from('piket').upsert({ asrama_id: asramaId, hari: a.hari, tugas: a.tugas, area: a.area, nama: a.nama }, { onConflict: 'asrama_id,hari' }))
    case 'kegiatan/simpan': {
      const d = a.data
      const baris = { judul: d.judul, deskripsi: d.deskripsi, lokasi: d.lokasi, mulai: iso(d.mulai), durasi_menit: d.durasiMenit, penyelenggara: d.penyelenggara, kuota: d.kuota }
      return cek(s.kegiatan.some((x) => x.id === d.id) ? k.from('kegiatan').update(baris).eq('id', d.id) : k.from('kegiatan').insert(baris))
    }
    case 'kegiatan/hapus':
      return cek(k.from('kegiatan').delete().eq('id', a.id))
    case 'polling/buat': {
      const { data, error } = await k.from('polling').insert({ pertanyaan: a.data.pertanyaan, konteks: a.data.konteks, berakhir: iso(a.data.berakhir) }).select('id').single()
      if (error) throw error
      return cek(k.from('polling_opsi').insert(a.data.opsi.map((teks, urut) => ({ polling_id: data.id, teks, urut }))))
    }
    case 'polling/hapus':
      return cek(k.from('polling').delete().eq('id', a.id))
    case 'notif/baca':
      return cek(k.from('notifikasi_dibaca').upsert({ notif_id: a.id }, { onConflict: 'notif_id,profil_id', ignoreDuplicates: true }))
    case 'notif/semua': {
      const baris = s.notif.filter((n) => !n.dibaca).map((n) => ({ notif_id: n.id }))
      if (!baris.length) return
      return cek(k.from('notifikasi_dibaca').upsert(baris, { onConflict: 'notif_id,profil_id', ignoreDuplicates: true }))
    }
    case 'reset':
      return // Data contoh dimuat lewat seed terpisah, bukan dari aplikasi.
  }
}

/** Penyedia data bersama: baca dari Supabase, tulis lewat aksi yang sama dengan mode demo, segarkan lewat realtime. */
export function RemoteBoardProvider({ children }: { children: ReactNode }) {
  const klien = supabase!
  const { profil, peran } = useSesi()
  const toast = useToast()
  const uid = profil!.id
  const [state, setState] = useState<BoardState>(KOSONG)
  const [memuat, setMemuat] = useState(true)
  const terbaru = useRef(state)
  terbaru.current = state
  const nomor = useRef(0)
  const timer = useRef<number | undefined>(undefined)

  const segarkan = useCallback(async () => {
    const saya = ++nomor.current
    try {
      const baru = await muatPapan(klien, uid, peran)
      if (saya === nomor.current) setState(baru)
    } catch (e) {
      toast(pesanGalat(e as { code?: string }), { nada: 'bahaya' })
    } finally {
      setMemuat(false)
    }
  }, [klien, uid, peran, toast])

  useEffect(() => {
    void segarkan()
    const tunda = () => {
      window.clearTimeout(timer.current)
      timer.current = window.setTimeout(() => void segarkan(), 350)
    }
    const kanal = klien.channel('papan').on('postgres_changes', { event: '*', schema: 'public' }, tunda).subscribe()
    const f = () => document.visibilityState === 'visible' && tunda()
    document.addEventListener('visibilitychange', f)
    return () => {
      window.clearTimeout(timer.current)
      document.removeEventListener('visibilitychange', f)
      void klien.removeChannel(kanal)
    }
  }, [klien, segarkan])

  const dispatch = useCallback<Dispatch<Aksi>>(
    (a) => {
      const sebelum = terbaru.current
      // Perbarui tampilan dulu supaya terasa cepat. Hasil server menggantikannya setelah selesai.
      if (a.type !== 'reset' && a.type !== 'temuan/tambah' && a.type !== 'temuan/klaim' && a.type !== 'polling/buat') {
        setState((s) => reducer(s, a))
      }
      tulis(klien, sebelum, a, profil!.asramaId!)
        .catch((e) => toast(pesanGalat(e), { nada: 'bahaya' }))
        .finally(() => void segarkan())
    },
    [klien, segarkan, toast, profil],
  )

  const klaim = useCallback<Konteks['klaim']>(
    async (t: Temuan, barangId, jawaban) => {
      const { data, error } = await klien.rpc('klaim_temuan', { p_temuan: t.id, p_barang: barangId || null, p_jawaban: jawaban })
      void segarkan()
      if (error) {
        toast(pesanGalat(error), { nada: 'bahaya' })
        return { lolos: false, sisa: 0 }
      }
      const h = data as { lolos: boolean; kode?: string; sisa: number }
      return { lolos: h.lolos, kode: h.kode, sisa: h.sisa }
    },
    [klien, segarkan, toast],
  )

  const nilai = useMemo<Konteks>(() => ({ state, dispatch, klaim, memuat }), [state, dispatch, klaim, memuat])
  return <BoardContext.Provider value={nilai}>{children}</BoardContext.Provider>
}

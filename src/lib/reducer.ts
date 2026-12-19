import type { Barang, Booking, BoardState, Laporan, Notif, Paket, Pengumuman, SlotPiket, StatusBarang, StatusLaporan, Temuan } from '../types'
import { buatContoh } from './seed'
import { kunciMinggu } from './time'

export function uid(awalan: string): string {
  return `${awalan}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export function kunciPiket(hari: number, nama: string, sekarang = new Date()): string {
  return `${kunciMinggu(sekarang)}|${hari}|${nama}`
}

export type Aksi =
  | { type: 'pengumuman/tambah'; data: Omit<Pengumuman, 'id' | 'waktu' | 'sudahBaca'> }
  | { type: 'pengumuman/hapus'; id: string }
  | { type: 'pengumuman/sematkan'; id: string }
  | { type: 'pengumuman/dibaca'; id: string }
  | { type: 'piket/tukar'; a: SlotPiket; b: SlotPiket }
  | { type: 'piket/selesai'; kunci: string }
  | { type: 'kegiatan/ikut'; id: string }
  | { type: 'barang/tambah'; data: Omit<Barang, 'dilaporkan' | 'status'> }
  | { type: 'barang/status'; id: string; status: StatusBarang; catatan?: string }
  | { type: 'barang/hapus'; id: string }
  | { type: 'paket/tambah'; data: Omit<Paket, 'id' | 'tiba' | 'status'> }
  | { type: 'paket/ambil'; id: string }
  | { type: 'laporan/tambah'; data: Omit<Laporan, 'id' | 'waktu' | 'status' | 'terdampak' | 'saya' | 'riwayat'> }
  | { type: 'laporan/sama'; id: string }
  | { type: 'laporan/status'; id: string; status: StatusLaporan; catatan?: string }
  | { type: 'booking/tambah'; data: Omit<Booking, 'id' | 'milikku'> }
  | { type: 'booking/batal'; id: string }
  | { type: 'polling/pilih'; id: string; opsi: string }
  | { type: 'temuan/tambah'; data: Omit<Temuan, 'id' | 'status' | 'percobaan'> }
  | { type: 'temuan/klaim'; id: string; barangId: string; nama: string; lolos: boolean; kode?: string }
  | { type: 'temuan/serahkan'; id: string }
  | { type: 'notif/baca'; id: string }
  | { type: 'notif/semua'; untuk: Notif['untuk'][number] }
  | { type: 'reset' }

function tambahNotif(s: BoardState, n: Omit<Notif, 'id' | 'waktu' | 'dibaca'>): BoardState {
  return { ...s, notif: [{ ...n, id: uid('n'), waktu: Date.now(), dibaca: false }, ...s.notif].slice(0, 60) }
}

export function terapkanAksi(s: BoardState, a: Aksi): BoardState {
  switch (a.type) {
    case 'pengumuman/tambah': {
      const id = uid('a')
      const baru: BoardState = { ...s, pengumuman: [{ ...a.data, id, waktu: Date.now(), sudahBaca: 0 }, ...s.pengumuman] }
      return tambahNotif(baru, {
        jenis: 'pengumuman',
        judul: a.data.kategori === 'penting' ? 'Pengumuman penting' : 'Pengumuman baru',
        isi: a.data.judul,
        untuk: ['penghuni'],
        tab: 'pengumuman',
        targetId: id,
      })
    }
    case 'pengumuman/hapus':
      return { ...s, pengumuman: s.pengumuman.filter((p) => p.id !== a.id) }
    case 'pengumuman/sematkan':
      return { ...s, pengumuman: s.pengumuman.map((p) => (p.id === a.id ? { ...p, sematkan: !p.sematkan } : p)) }
    case 'pengumuman/dibaca':
      if (s.dibaca.includes(a.id)) return s
      return {
        ...s,
        dibaca: [...s.dibaca, a.id],
        pengumuman: s.pengumuman.map((p) => (p.id === a.id ? { ...p, sudahBaca: p.sudahBaca + 1 } : p)),
      }
    case 'piket/tukar': {
      const piket = s.piket.map((p) => ({ ...p, nama: [...p.nama] }))
      const ia = piket[a.a.hari].nama.indexOf(a.a.nama)
      const ib = piket[a.b.hari].nama.indexOf(a.b.nama)
      if (ia < 0 || ib < 0) return s
      piket[a.a.hari].nama[ia] = a.b.nama
      piket[a.b.hari].nama[ib] = a.a.nama
      // Status selesai milik slot lama tidak ikut berpindah.
      const buang = new Set([kunciPiket(a.a.hari, a.a.nama), kunciPiket(a.b.hari, a.b.nama)])
      return { ...s, piket, piketSelesai: s.piketSelesai.filter((k) => !buang.has(k)) }
    }
    case 'piket/selesai':
      return {
        ...s,
        piketSelesai: s.piketSelesai.includes(a.kunci)
          ? s.piketSelesai.filter((k) => k !== a.kunci)
          : [...s.piketSelesai, a.kunci],
      }
    case 'kegiatan/ikut':
      return {
        ...s,
        kegiatan: s.kegiatan.map((k) =>
          k.id === a.id ? { ...k, ikut: !k.ikut, terdaftar: k.terdaftar + (k.ikut ? -1 : 1) } : k,
        ),
      }
    case 'barang/tambah':
      return { ...s, barang: [{ ...a.data, dilaporkan: Date.now(), status: 'dicari' }, ...s.barang] }
    case 'barang/status':
      return {
        ...s,
        barang: s.barang.map((b) =>
          b.id === a.id
            ? a.status === 'ketemu'
              ? { ...b, status: 'ketemu', ketemuPada: Date.now(), catatanKetemu: a.catatan }
              : { ...b, status: 'dicari', ketemuPada: undefined, catatanKetemu: undefined }
            : b,
        ),
      }
    case 'barang/hapus':
      return { ...s, barang: s.barang.filter((b) => b.id !== a.id) }
    case 'paket/tambah': {
      const id = uid('p')
      const baru: BoardState = { ...s, paket: [{ ...a.data, id, tiba: Date.now(), status: 'menunggu' }, ...s.paket] }
      return tambahNotif(baru, {
        jenis: 'paket',
        judul: 'Paket baru di pos satpam',
        isi: `${a.data.kurir} untuk ${a.data.penerima}, rak ${a.data.rak}, kode ambil ${a.data.kode}.`,
        untuk: ['penghuni'],
        tab: 'paket',
        targetId: id,
      })
    }
    case 'paket/ambil':
      return { ...s, paket: s.paket.map((p) => (p.id === a.id ? { ...p, status: 'diambil', diambilPada: Date.now() } : p)) }
    case 'laporan/tambah': {
      const id = uid('l')
      const waktu = Date.now()
      const l: Laporan = { ...a.data, id, waktu, status: 'baru', terdampak: 1, saya: true, riwayat: [{ status: 'baru', waktu }] }
      return tambahNotif({ ...s, laporan: [l, ...s.laporan] }, {
        jenis: 'laporan',
        judul: `Laporan baru: ${a.data.judul}`,
        isi: `Urgensi ${a.data.urgensi}, ${a.data.lokasi}. Belum ada petugas yang menangani.`,
        untuk: ['pengelola'],
        tab: 'kerusakan',
        targetId: id,
      })
    }
    case 'laporan/sama':
      return {
        ...s,
        laporan: s.laporan.map((l) =>
          l.id === a.id ? { ...l, saya: !l.saya, terdampak: Math.max(1, l.terdampak + (l.saya ? -1 : 1)) } : l,
        ),
      }
    case 'laporan/status': {
      const l = s.laporan.find((x) => x.id === a.id)
      if (!l || l.status === a.status) return s
      const baru: BoardState = {
        ...s,
        laporan: s.laporan.map((x) =>
          x.id === a.id ? { ...x, status: a.status, riwayat: [...x.riwayat, { status: a.status, waktu: Date.now(), catatan: a.catatan }] } : x,
        ),
      }
      const label = { baru: 'dibuka lagi', ditangani: 'sedang ditangani', selesai: 'selesai' }[a.status]
      return tambahNotif(baru, {
        jenis: 'laporan',
        judul: `Status laporan berubah: ${label}`,
        isi: `${l.judul}${a.catatan ? `. ${a.catatan}` : ''}`,
        untuk: ['penghuni'],
        tab: 'kerusakan',
        targetId: l.id,
      })
    }
    case 'booking/tambah':
      return { ...s, booking: [...s.booking, { ...a.data, id: uid('r'), milikku: true }] }
    case 'booking/batal':
      return { ...s, booking: s.booking.filter((b) => b.id !== a.id) }
    case 'polling/pilih':
      return {
        ...s,
        polling: s.polling.map((p) =>
          p.id === a.id && !p.dipilih
            ? { ...p, dipilih: a.opsi, opsi: p.opsi.map((o) => (o.id === a.opsi ? { ...o, suara: o.suara + 1 } : o)) }
            : p,
        ),
      }
    case 'temuan/tambah': {
      const id = uid('t')
      const baru: BoardState = { ...s, temuan: [{ ...a.data, id, status: 'disimpan', percobaan: 0 }, ...s.temuan] }
      return tambahNotif(baru, {
        jenis: 'temuan',
        judul: 'Ada barang temuan baru',
        isi: `${a.data.nama}, disimpan di ${a.data.lokasiSimpan}. Cek apakah milikmu.`,
        untuk: ['penghuni'],
        tab: 'barang',
        targetId: id,
      })
    }
    case 'temuan/klaim': {
      const baru: BoardState = {
        ...s,
        temuan: s.temuan.map((t) =>
          t.id === a.id
            ? a.lolos
              ? { ...t, status: 'diklaim', percobaan: t.percobaan + 1, klaimOleh: a.nama, klaimBarangId: a.barangId, kodeKlaim: a.kode }
              : { ...t, percobaan: t.percobaan + 1 }
            : t,
        ),
      }
      const t = s.temuan.find((x) => x.id === a.id)
      return a.lolos && t
        ? tambahNotif(baru, {
            jenis: 'temuan',
            judul: 'Klaim barang temuan lolos verifikasi',
            isi: `${a.nama} mengklaim ${t.nama}. Serahkan dengan kode ${a.kode}.`,
            untuk: ['pos'],
            tab: 'barang',
            targetId: t.id,
          })
        : baru
    }
    case 'temuan/serahkan': {
      const t = s.temuan.find((x) => x.id === a.id)
      if (!t) return s
      return {
        ...s,
        temuan: s.temuan.map((x) => (x.id === a.id ? { ...x, status: 'diserahkan', diserahkanPada: Date.now() } : x)),
        barang: s.barang.map((b) =>
          b.id === t.klaimBarangId
            ? { ...b, status: 'ketemu', ketemuPada: Date.now(), catatanKetemu: `Diserahkan petugas pos setelah klaim terverifikasi.` }
            : b,
        ),
      }
    }
    case 'notif/baca':
      return { ...s, notif: s.notif.map((n) => (n.id === a.id ? { ...n, dibaca: true } : n)) }
    case 'notif/semua':
      return { ...s, notif: s.notif.map((n) => (n.untuk.includes(a.untuk) ? { ...n, dibaca: true } : n)) }
    case 'reset':
      return buatContoh()
  }
}


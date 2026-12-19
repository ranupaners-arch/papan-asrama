export type TabId =
  | 'hari'
  | 'pengumuman'
  | 'paket'
  | 'kerusakan'
  | 'barang'
  | 'piket'
  | 'kegiatan'
  | 'ruang'
  | 'info'
  | 'kelola'

export type Peran = 'penghuni' | 'pengelola' | 'pos'

export type KategoriInfo = 'penting' | 'fasilitas' | 'keuangan' | 'umum'

export interface Pengumuman {
  id: string
  judul: string
  isi: string
  kategori: KategoriInfo
  penulis: string
  waktu: number
  sematkan: boolean
  /** Lantai sasaran. Kosong atau tidak ada berarti semua penghuni. */
  lantai?: number[]
  /** Waktu yang dihitung mundur (batas bayar, mulai acara, dan sebagainya). */
  tenggat?: number
  /** Setelah waktu ini pengumuman pindah ke arsip. */
  kedaluwarsa?: number
  /** Jumlah penghuni sasaran yang sudah menekan "Sudah baca". */
  sudahBaca: number
  /** Id profil yang sudah membaca. Hanya terisi untuk pengelola di mode asli. */
  pembaca?: string[]
  dariWA?: boolean
}

export interface PiketHari {
  tugas: string
  area: string
  nama: string[]
}

export interface Kegiatan {
  id: string
  judul: string
  deskripsi: string
  lokasi: string
  mulai: number
  durasiMenit: number
  penyelenggara: string
  kuota: number
  terdaftar: number
  ikut: boolean
}

export type StatusBarang = 'dicari' | 'ketemu'

export type JenisBarang =
  | 'Elektronik'
  | 'Dompet dan kartu'
  | 'Kunci'
  | 'Pakaian'
  | 'Perlengkapan'
  | 'Lainnya'

export interface Barang {
  id: string
  nama: string
  jenis: JenisBarang
  ciri: string
  lokasi: string
  /** Kapan barang terakhir terlihat. */
  waktuHilang: number
  dilaporkan: number
  pelapor: string
  kontak: string
  status: StatusBarang
  ketemuPada?: number
  catatanKetemu?: string
  /** Jalur foto di storage dan tautan sementaranya (mode asli). */
  fotoPath?: string
  fotoUrl?: string
}

export interface Paket {
  id: string
  penerima: string
  kamar: string
  kurir: string
  resi: string
  rak: string
  kode: string
  /** Id profil penerima. Dipakai mode asli supaya paket hanya terlihat pemiliknya. */
  penerimaId?: string
  tiba: number
  batas: number
  status: 'menunggu' | 'diambil'
  diambilPada?: number
}

export type KategoriRusak = 'listrik' | 'air' | 'fasilitas'
export type Urgensi = 'rendah' | 'sedang' | 'tinggi'
export type StatusLaporan = 'baru' | 'ditangani' | 'selesai'

export interface Laporan {
  id: string
  judul: string
  lokasi: string
  lantai: 1 | 2 | 3
  kategori: KategoriRusak
  urgensi: Urgensi
  deskripsi: string
  status: StatusLaporan
  pelapor: string
  waktu: number
  /** Jumlah penghuni yang mengalami hal yang sama, termasuk pelapor. */
  terdampak: number
  /** Perangkat ini sudah menekan "Saya juga mengalami". */
  saya: boolean
  riwayat: { status: StatusLaporan; waktu: number; catatan?: string }[]
}

export type RuangId = 'belajar' | 'dapur' | 'lapangan' | 'musholla'

export interface Booking {
  id: string
  ruang: RuangId
  mulai: number
  selesai: number
  nama: string
  keperluan: string
  milikku: boolean
}

export interface Polling {
  id: string
  pertanyaan: string
  konteks: string
  berakhir: number
  opsi: { id: string; teks: string; suara: number }[]
  /** Id opsi yang dipilih di perangkat ini. Satu perangkat satu suara. */
  dipilih?: string
}

export type StatusTemuan = 'disimpan' | 'diklaim' | 'diserahkan'

export interface Temuan {
  id: string
  nama: string
  jenis: JenisBarang
  /** Ciri umum yang boleh dilihat semua penghuni. */
  ciri: string
  /** Ciri pembeda yang hanya dilihat petugas. Dipakai untuk memeriksa klaim. */
  ciriRahasia: string
  lokasiTemu: string
  lokasiSimpan: string
  waktuTemu: number
  penemu: string
  status: StatusTemuan
  percobaan: number
  klaimOleh?: string
  klaimBarangId?: string
  kodeKlaim?: string
  diserahkanPada?: number
  fotoPath?: string
  fotoUrl?: string
}

export interface Notif {
  id: string
  jenis: 'paket' | 'pengumuman' | 'laporan' | 'temuan' | 'polling' | 'ruang' | 'piket'
  judul: string
  isi: string
  waktu: number
  untuk: Peran[]
  tab: TabId
  targetId?: string
  dibaca: boolean
}

export interface BoardState {
  pengumuman: Pengumuman[]
  /** Indeks 0 = Senin sampai 6 = Minggu. */
  piket: PiketHari[]
  /** Kunci `${awalMinggu}|${hari}|${nama}`. */
  piketSelesai: string[]
  kegiatan: Kegiatan[]
  barang: Barang[]
  dibaca: string[]
  paket: Paket[]
  laporan: Laporan[]
  booking: Booking[]
  polling: Polling[]
  temuan: Temuan[]
  notif: Notif[]
}

export interface SlotPiket {
  hari: number
  nama: string
}

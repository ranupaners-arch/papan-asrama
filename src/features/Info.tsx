import { useState } from 'react'
import { IconGembok, IconJam, IconPanahBawah, IconPeringatan, IconTelepon } from '../components/Icons'
import { Sorot } from '../components/Kecil'

const JAM = [
  { jam: '22.00', judul: 'Gerbang dikunci', isi: 'Pulang lewat jam ini, lapor ke pos satpam dan tulis di buku keluar masuk.' },
  { jam: '21.00', judul: 'Batas tamu', isi: 'Tamu hanya di ruang tamu lantai 1 dan wajib lapor ke pos.' },
  { jam: '22.00', judul: 'Jam tenang', isi: 'Sampai 05.00. Pelankan suara, musik, dan panggilan video di koridor.' },
]

const ATURAN: { judul: string; butir: string[] }[] = [
  {
    judul: 'Keluar masuk dan tamu',
    butir: [
      'Gerbang dikunci pukul 22.00. Izin pulang larut diajukan ke pengelola sebelum jam 18.00.',
      'Menginap di luar asrama lebih dari satu malam: isi buku izin di pos satpam.',
      'Tamu lawan jenis hanya di ruang tamu dan tidak naik ke area kamar.',
    ],
  },
  {
    judul: 'Kebersihan dan piket',
    butir: [
      'Piket dijalankan sesuai jadwal. Berhalangan? Tukar giliran lewat papan ini, jangan hilang begitu saja.',
      'Sampah dipilah di tempat belakang. Jangan menumpuk di koridor.',
      'Dapur dan ruang cuci dibersihkan setelah dipakai. Mesin cuci maksimal 2 jam per giliran.',
    ],
  },
  {
    judul: 'Listrik dan fasilitas',
    butir: [
      'Alat listrik berdaya besar (kompor listrik, setrika, pemanas air) dilarang di kamar.',
      'Matikan lampu, kipas, dan AC ruang bersama saat pergi.',
      'Ada yang rusak? Lapor lewat tab Kerusakan. Cek dulu apakah sudah ada laporan sama.',
    ],
  },
  {
    judul: 'Paket dan barang',
    butir: [
      'Paket dititipkan di pos satpam, diambil dengan kode ambil. Batas ambil 7 hari, setelah itu diretur.',
      'Barang temuan disimpan di pos atau ruang pengurus. Klaim dengan ciri pembeda yang hanya pemilik tahu.',
    ],
  },
  {
    judul: 'Larangan dan sanksi',
    butir: [
      'Dilarang merokok, minuman keras, dan membawa hewan peliharaan.',
      'Pelanggaran: teguran lisan, teguran tertulis, lalu pemanggilan bersama pengelola.',
    ],
  },
]

const KONTAK = [
  { nama: 'Pak Heru', peran: 'Pengelola asrama', jam: '08.00 sampai 20.00', telp: '0812-0000-0101' },
  { nama: 'Pos satpam, Pak Wahyu', peran: 'Satpam, paket, dan barang temuan', jam: '24 jam', telp: '0812-0000-0102' },
  { nama: 'Bu Ratna', peran: 'Bendahara, iuran kas', jam: '16.00 sampai 20.00', telp: '0812-0000-0103' },
  { nama: 'Dimas', peran: 'Seksi fasilitas, kerusakan', jam: '10.00 sampai 22.00', telp: '0812-0000-0104' },
  { nama: 'Klinik Sehat Kenanga', peran: 'Klinik, 400 m dari asrama', jam: '07.00 sampai 21.00', telp: '021-0000-0123' },
  { nama: 'Darurat nasional', peran: 'Ambulans, polisi, pemadam', jam: '24 jam', telp: '112' },
]

export function PanelInfo({ kata }: { kata: string }) {
  const [buka, setBuka] = useState<number | null>(0)
  return (
    <div className="panel-isi info">
      <section aria-labelledby="judul-jam">
        <h2 className="seksi-judul" id="judul-jam">
          <IconJam size={16} />
          Jam penting
        </h2>
        <ul className="jam-daftar">
          {JAM.map((j, i) => (
            <li key={j.judul} className="kartu jam-kartu rise" style={{ ['--i' as string]: i }}>
              <span className="jam-angka">{j.jam}</span>
              <strong>{j.judul}</strong>
              <span className="meta-teks">{j.isi}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="info-kolom">
        <section aria-labelledby="judul-aturan">
          <h2 className="seksi-judul" id="judul-aturan">
            <IconGembok size={16} />
            Tata tertib ringkas
          </h2>
          <div className="aturan">
            {ATURAN.map((a, i) => (
              <div key={a.judul} className="aturan-item" data-buka={buka === i || undefined}>
                <h3>
                  <button type="button" className="aturan-tombol" aria-expanded={buka === i} onClick={() => setBuka(buka === i ? null : i)}>
                    <Sorot teks={a.judul} kata={kata} />
                    <IconPanahBawah size={18} className="aturan-panah" />
                  </button>
                </h3>
                <div className="aturan-isi" inert={buka !== i}>
                  <ul>
                    {a.butir.map((b) => (
                      <li key={b}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="judul-kontak">
          <h2 className="seksi-judul" id="judul-kontak">
            <IconTelepon size={16} />
            Kontak penting
          </h2>
          <ul className="kontak">
            {KONTAK.map((k) => (
              <li key={k.nama} className="kontak-item">
                <span className="kontak-teks">
                  <strong>{k.nama}</strong>
                  <span className="meta-teks">{k.peran}</span>
                  <span className="meta-teks">{k.jam}</span>
                </span>
                <a className="btn" href={`tel:${k.telp.replace(/-/g, '')}`} aria-label={`Telepon ${k.nama}, ${k.telp}`}>
                  <IconTelepon size={16} />
                  <span className="mono">{k.telp}</span>
                </a>
              </li>
            ))}
          </ul>
          <p className="petunjuk kontak-catatan">
            <IconPeringatan size={14} />
            Nomor di papan ini contoh fiktif untuk demo.
          </p>
        </section>
      </div>
    </div>
  )
}

import { useState, type FormEvent, type ReactNode } from 'react'
import { Merek } from '../components/Navigasi'
import { Field } from '../components/Form'
import { MODE_ASLI, supabase } from '../lib/supabase'
import { useSesi } from '../lib/sesi'

function Kartu({ judul, isi, children }: { judul: string; isi?: ReactNode; children?: ReactNode }) {
  return (
    <main className="masuk" id="konten">
      <div className="masuk-kartu rise">
        <Merek />
        <h1 className="masuk-judul">{judul}</h1>
        {isi && <p className="masuk-isi">{isi}</p>}
        {children}
      </div>
    </main>
  )
}

type Cara = 'link' | 'sandi'

function LayarMasuk() {
  const [cara, setCara] = useState<Cara>('link')
  const [daftar, setDaftar] = useState(false)
  const [email, setEmail] = useState('')
  const [sandi, setSandi] = useState('')
  const [proses, setProses] = useState(false)
  const [terkirim, setTerkirim] = useState<string | null>(null)
  const [galat, setGalat] = useState('')
  const [galatEmail, setGalatEmail] = useState('')
  const [goyang, setGoyang] = useState(0)

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    setGalat('')
    const alamat = email.trim()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(alamat)) {
      setGalatEmail('Tulis alamat email yang lengkap, misalnya nama@kampus.ac.id.')
      setGoyang((n) => n + 1)
      return
    }
    setGalatEmail('')
    setProses(true)
    const k = supabase!
    const redirect = window.location.origin
    if (cara === 'link') {
      const { error } = await k.auth.signInWithOtp({ email: alamat, options: { emailRedirectTo: redirect } })
      if (error) setGalat(error.message)
      else setTerkirim(alamat)
    } else if (daftar) {
      if (sandi.length < 8) {
        setGalat('Kata sandi minimal 8 karakter.')
      } else {
        const { data, error } = await k.auth.signUp({ email: alamat, password: sandi, options: { emailRedirectTo: redirect } })
        if (error) setGalat(error.message)
        else if (!data.session) setTerkirim(alamat)
      }
    } else {
      const { error } = await k.auth.signInWithPassword({ email: alamat, password: sandi })
      if (error) setGalat('Email atau kata sandi belum cocok.')
    }
    setProses(false)
  }

  if (terkirim) {
    return (
      <Kartu judul="Cek emailmu" isi={<>Kami mengirim tautan ke <strong>{terkirim}</strong>. Buka tautannya di perangkat ini untuk masuk. Kalau belum ada, cek folder spam.</>}>
        <button type="button" className="btn btn--penuh" onClick={() => setTerkirim(null)}>
          Pakai email lain
        </button>
      </Kartu>
    )
  }

  return (
    <Kartu judul={daftar ? 'Buat akun' : 'Masuk ke papan'} isi="Pakai email kampus atau email yang kamu daftarkan ke pengelola asrama.">
      <div className="chips masuk-cara" role="radiogroup" aria-label="Cara masuk">
        <button type="button" role="radio" aria-checked={cara === 'link'} className="chip" data-aktif={cara === 'link' || undefined} onClick={() => { setCara('link'); setDaftar(false); setGalat('') }}>
          Tautan ke email
        </button>
        <button type="button" role="radio" aria-checked={cara === 'sandi'} className="chip" data-aktif={cara === 'sandi' || undefined} onClick={() => { setCara('sandi'); setGalat('') }}>
          Kata sandi
        </button>
      </div>
      <form className="form" onSubmit={kirim} noValidate>
        <Field label="Email" wajib error={galatEmail} goyang={goyang}>
          {(p) => <input {...p} className="input" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@kampus.ac.id" data-autofocus />}
        </Field>
        {cara === 'sandi' && (
          <Field label="Kata sandi" wajib hint={daftar ? 'Minimal 8 karakter.' : undefined}>
            {(p) => <input {...p} className="input" type="password" autoComplete={daftar ? 'new-password' : 'current-password'} value={sandi} onChange={(e) => setSandi(e.target.value)} />}
          </Field>
        )}
        {galat && <p className="masuk-galat" role="alert">{galat}</p>}
        <button type="submit" className="btn btn--utama btn--penuh" disabled={proses}>
          {proses ? 'Memproses' : cara === 'link' ? 'Kirim tautan masuk' : daftar ? 'Daftar' : 'Masuk'}
        </button>
      </form>
      {cara === 'sandi' && (
        <button type="button" className="btn btn--tipis btn--penuh" onClick={() => { setDaftar((d) => !d); setGalat('') }}>
          {daftar ? 'Sudah punya akun? Masuk' : 'Belum punya akun? Daftar'}
        </button>
      )}
    </Kartu>
  )
}

function LayarGabung() {
  const { profil, keluar, muatUlangProfil, email } = useSesi()
  const [kode, setKode] = useState('')
  const [nama, setNama] = useState(profil?.nama ?? '')
  const [kamar, setKamar] = useState('')
  const [lantai, setLantai] = useState('')
  const [proses, setProses] = useState(false)
  const [galat, setGalat] = useState('')

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    const l = Number(lantai)
    if (!kode.trim() || nama.trim().length < 2 || !Number.isInteger(l) || l < 1 || l > 20) {
      setGalat('Isi kode undangan, nama (minimal 2 huruf), dan lantai antara 1 sampai 20.')
      return
    }
    setProses(true)
    setGalat('')
    const { data, error } = await supabase!.rpc('gabung_asrama', { p_kode: kode, p_nama: nama, p_kamar: kamar, p_lantai: l })
    if (error) setGalat(error.code === 'P0001' ? error.message : 'Belum berhasil bergabung. Coba lagi.')
    else if (typeof data === 'string' && data) setGalat(`${data}. Periksa lagi dengan pengelola asrama.`)
    else await muatUlangProfil()
    setProses(false)
  }

  return (
    <Kartu judul="Gabung ke asramamu" isi={<>Masuk sebagai {email}. Minta kode undangan ke pengelola asrama.</>}>
      <form className="form" onSubmit={kirim} noValidate>
        <Field label="Kode undangan" wajib>
          {(p) => <input {...p} className="input mono" value={kode} autoCapitalize="characters" autoComplete="off" onChange={(e) => setKode(e.target.value)} data-autofocus />}
        </Field>
        <Field label="Nama panggilan" wajib hint="Nama ini tampil di paket, piket, dan laporanmu.">
          {(p) => <input {...p} className="input" value={nama} maxLength={40} onChange={(e) => setNama(e.target.value)} />}
        </Field>
        <div className="form-baris">
          <Field label="Kamar">
            {(p) => <input {...p} className="input" value={kamar} maxLength={8} placeholder="308" onChange={(e) => setKamar(e.target.value)} />}
          </Field>
          <Field label="Lantai" wajib>
            {(p) => <input {...p} className="input" type="number" inputMode="numeric" min={1} max={20} value={lantai} placeholder="3" onChange={(e) => setLantai(e.target.value)} />}
          </Field>
        </div>
        {galat && <p className="masuk-galat" role="alert">{galat}</p>}
        <button type="submit" className="btn btn--utama btn--penuh" disabled={proses}>
          {proses ? 'Menggabungkan' : 'Gabung'}
        </button>
      </form>
      <button type="button" className="btn btn--tipis btn--penuh" onClick={() => void keluar()}>
        Keluar
      </button>
    </Kartu>
  )
}

/** Menahan aplikasi sampai pengguna masuk dan aktif. Di mode demo langsung lewat. */
export function Gerbang({ children }: { children: ReactNode }) {
  const { status, keluar, muatUlangProfil, pesanGalat } = useSesi()
  if (!MODE_ASLI || status === 'siap') return <>{children}</>
  if (status === 'memuat') return <Kartu judul="Memuat papan" isi="Sebentar ya." />
  if (status === 'keluar') return <LayarMasuk />
  if (status === 'gabung') return <LayarGabung />
  if (status === 'nonaktif')
    return (
      <Kartu judul="Akunmu sedang nonaktif" isi="Pengelola asrama menonaktifkan akses ini. Hubungi pengelola kalau menurutmu ini keliru.">
        <button type="button" className="btn btn--penuh" onClick={() => void keluar()}>
          Keluar
        </button>
      </Kartu>
    )
  return (
    <Kartu judul="Papan belum bisa dibuka" isi={pesanGalat ?? 'Terjadi galat. Coba lagi.'}>
      <button type="button" className="btn btn--utama btn--penuh" onClick={() => void muatUlangProfil()}>
        Coba lagi
      </button>
      <button type="button" className="btn btn--tipis btn--penuh" onClick={() => void keluar()}>
        Keluar
      </button>
    </Kartu>
  )
}

import { useState, type FormEvent } from 'react'
import { authClient } from '../lib/auth-client'
import { Merek } from './Navigasi'

/** Halaman login dan daftar. Akun baru selalu berperan penghuni. */
export function Login() {
  const [mode, setMode] = useState<'masuk' | 'daftar'>('masuk')
  const [nama, setNama] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [galat, setGalat] = useState('')
  const [sibuk, setSibuk] = useState(false)

  const kirim = async (e: FormEvent) => {
    e.preventDefault()
    setGalat('')
    setSibuk(true)
    const hasil =
      mode === 'masuk'
        ? await authClient.signIn.email({ email, password })
        : await authClient.signUp.email({ name: nama, email, password })
    setSibuk(false)
    if (hasil.error) {
      setGalat(hasil.error.message || 'Gagal. Periksa email dan password.')
    }
    // Berhasil: sesi berubah, App otomatis menampilkan papan.
  }

  return (
    <div className="login-layar">
      <form className="login-kartu" onSubmit={kirim}>
        <Merek />
        <h1>{mode === 'masuk' ? 'Masuk ke papan' : 'Daftar akun penghuni'}</h1>
        <p className="login-sub">
          {mode === 'masuk'
            ? 'Role kamu mengikuti akun, tidak bisa diganti sendiri.'
            : 'Akun baru selalu berperan penghuni. Pengelola yang menaikkan role.'}
        </p>
        {mode === 'daftar' && (
          <label className="login-field">
            Nama
            <input value={nama} onChange={(e) => setNama(e.target.value)} required autoComplete="name" />
          </label>
        )}
        <label className="login-field">
          Email
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
        </label>
        <label className="login-field">
          Password
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            minLength={8}
            autoComplete={mode === 'masuk' ? 'current-password' : 'new-password'}
          />
        </label>
        {galat && <p className="login-galat">{galat}</p>}
        <button type="submit" className="btn btn--utama login-tombol" disabled={sibuk}>
          {sibuk ? 'Sebentar...' : mode === 'masuk' ? 'Masuk' : 'Daftar'}
        </button>
        <button
          type="button"
          className="btn btn--tipis"
          onClick={() => {
            setMode(mode === 'masuk' ? 'daftar' : 'masuk')
            setGalat('')
          }}
        >
          {mode === 'masuk' ? 'Belum punya akun? Daftar' : 'Sudah punya akun? Masuk'}
        </button>
        <p className="login-demo">
          Akun demo (password papan-demo-123): salsa@asrama.local penghuni, heru@asrama.local pengelola,
          wahyu@asrama.local petugas pos.
        </p>
      </form>
    </div>
  )
}

import type { HasilWA } from './wa'
import { MODE_ASLI, supabase } from './supabase'

/** Tombol AI hanya ada di mode asli. Di demo, aturan klien (wa.ts) tetap jalan. */
export const AI_TERSEDIA = MODE_ASLI

interface HasilServer {
  judul: string
  isi: string
  kategori: HasilWA['kategori']
  lantai: number[]
  tenggat: string | null
  kedaluwarsa: string | null
  sematkan: boolean
  penulis: string
}

/** Memanggil edge function urai-wa. Melempar Error dengan pesan siap tampil bila gagal. */
export async function uraiDenganAI(teks: string): Promise<HasilWA> {
  const kerja = supabase!.functions.invoke<{ hasil?: HasilServer; galat?: string }>('urai-wa', { body: { teks } })
  const batas = new Promise<never>((_, tolak) => setTimeout(() => tolak(new Error('AI terlalu lama menjawab.')), 25_000))
  const { data, error } = await Promise.race([kerja, batas])
  if (error || !data?.hasil) {
    const pesan = data?.galat ?? (error?.message?.includes('503') ? 'Layanan AI belum disiapkan.' : 'AI belum bisa dipakai saat ini.')
    throw new Error(pesan)
  }
  const h = data.hasil
  return {
    judul: h.judul,
    isi: h.isi.split('\n').filter(Boolean).join('\n\n'),
    kategori: h.kategori,
    alasanKategori: [],
    lantai: h.lantai,
    tenggat: h.tenggat ? Date.parse(h.tenggat) : undefined,
    kedaluwarsa: h.kedaluwarsa ? Date.parse(h.kedaluwarsa) : undefined,
    penulis: h.penulis,
    sematkan: h.sematkan,
    jumlahPesan: 1,
    diabaikan: 0,
  }
}

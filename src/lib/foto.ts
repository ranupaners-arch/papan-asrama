import { supabase } from './supabase'

/** Batas berkas setelah dikompres. Bucket di database menolak lebih dari 1.572.864 byte. */
export const BATAS_BYTE = 1_500_000
/** Batas berkas asli yang mau dibaca di browser, sebelum dikompres. */
export const BATAS_ASLI = 15 * 1024 * 1024
const SISI_MAKS = 1280
const BUCKET = 'foto-barang'

export class GalatFoto extends Error {}

/** Mengecilkan foto ke JPEG maksimal 1280 px dan di bawah BATAS_BYTE. */
export async function kompres(file: File): Promise<Blob> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) throw new GalatFoto('Pakai foto JPG, PNG, atau WebP.')
  if (file.size > BATAS_ASLI) throw new GalatFoto('Foto terlalu besar (maksimal 15 MB). Pilih foto lain.')
  let gambar: ImageBitmap
  try {
    gambar = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new GalatFoto('Foto tidak bisa dibaca. Coba foto lain.')
  }
  let sisi = Math.min(1, SISI_MAKS / Math.max(gambar.width, gambar.height))
  for (let langkah = 0; langkah < 6; langkah++) {
    const kanvas = document.createElement('canvas')
    kanvas.width = Math.max(1, Math.round(gambar.width * sisi))
    kanvas.height = Math.max(1, Math.round(gambar.height * sisi))
    const ctx = kanvas.getContext('2d')
    if (!ctx) throw new GalatFoto('Browser ini tidak bisa memproses foto.')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, kanvas.width, kanvas.height)
    ctx.drawImage(gambar, 0, 0, kanvas.width, kanvas.height)
    const mutu = Math.max(0.5, 0.82 - langkah * 0.06)
    const blob = await new Promise<Blob | null>((r) => kanvas.toBlob(r, 'image/jpeg', mutu))
    if (blob && blob.size <= BATAS_BYTE) {
      gambar.close()
      return blob
    }
    sisi *= 0.8
  }
  gambar.close()
  throw new GalatFoto('Foto masih terlalu besar setelah dikecilkan. Pilih foto lain.')
}

/** Mengunggah ke jalur <asrama>/<acak>.jpg dan mengembalikan jalurnya. */
export async function unggahFoto(asramaId: string, blob: Blob): Promise<string> {
  const jalur = `${asramaId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase!.storage.from(BUCKET).upload(jalur, blob, { contentType: 'image/jpeg', upsert: false })
  if (error) throw new GalatFoto('Foto gagal diunggah. Periksa koneksi lalu coba lagi.')
  return jalur
}

/** Tautan sementara (1 jam) untuk banyak jalur sekaligus. Bucket bersifat privat. */
export async function tautanFoto(jalur: string[]): Promise<Map<string, string>> {
  const hasil = new Map<string, string>()
  const unik = [...new Set(jalur)]
  if (!unik.length) return hasil
  const { data } = await supabase!.storage.from(BUCKET).createSignedUrls(unik, 3600)
  for (const x of data ?? []) if (x.path && x.signedUrl) hasil.set(x.path, x.signedUrl)
  return hasil
}

export async function hapusFoto(jalur: string): Promise<void> {
  await supabase!.storage.from(BUCKET).remove([jalur])
}

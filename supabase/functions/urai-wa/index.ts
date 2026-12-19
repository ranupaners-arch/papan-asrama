// Edge function: merapikan teks WhatsApp menjadi kartu pengumuman lewat layanan AI (KukerKey).
// Hanya pengelola aktif yang boleh memanggil. Hasil selalu disunting manusia sebelum diposting.
//
// Secret yang harus diisi pemilik (supabase secrets set ...), JANGAN ditulis di repo:
//   KUKERKEY_API_KEY   kunci API KukerKey
//   KUKERKEY_BASE_URL  alamat dasar API, mis. https://.../v1  (diasumsikan kompatibel OpenAI chat/completions)
//   KUKERKEY_MODEL     nama model yang dipakai
// SUPABASE_URL dan SUPABASE_ANON_KEY sudah disediakan Supabase.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { MAKS_TEKS, perintahSistem, saring, sensorKontak } from './validasi.ts'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ galat: 'Metode tidak didukung' }, 405)

  const auth = req.headers.get('Authorization') ?? ''
  const klien = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: auth } },
  })
  const { data: u } = await klien.auth.getUser()
  if (!u.user) return json({ galat: 'Masuk dulu' }, 401)
  const { data: profil } = await klien.from('profil').select('peran, aktif').eq('id', u.user.id).maybeSingle()
  if (!profil?.aktif || profil.peran !== 'pengelola') return json({ galat: 'Hanya pengelola' }, 403)

  const kunci = Deno.env.get('KUKERKEY_API_KEY')
  const dasar = Deno.env.get('KUKERKEY_BASE_URL')
  const model = Deno.env.get('KUKERKEY_MODEL')
  if (!kunci || !dasar || !model) return json({ galat: 'Layanan AI belum disiapkan pemilik' }, 503)

  let teks = ''
  try {
    teks = String((await req.json()).teks ?? '')
  } catch {
    return json({ galat: 'Isi permintaan tidak valid' }, 400)
  }
  teks = teks.trim()
  if (teks.length < 20) return json({ galat: 'Teks terlalu pendek' }, 400)
  if (teks.length > MAKS_TEKS) return json({ galat: `Teks maksimal ${MAKS_TEKS} huruf` }, 413)

  const batas = new AbortController()
  const timer = setTimeout(() => batas.abort(), 20_000)
  try {
    const r = await fetch(`${dasar.replace(/\/$/, '')}/chat/completions`, {
      method: 'POST',
      signal: batas.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${kunci}` },
      body: JSON.stringify({
        model,
        temperature: 0.1,
        response_format: { type: 'json_object' },
        messages: [
          { role: 'system', content: perintahSistem(new Date()) },
          { role: 'user', content: sensorKontak(teks) },
        ],
      }),
    })
    if (!r.ok) return json({ galat: 'Layanan AI menolak permintaan' }, 502)
    const isi = (await r.json())?.choices?.[0]?.message?.content
    let mentah: unknown = null
    try {
      mentah = JSON.parse(String(isi).replace(/^```(?:json)?|```$/g, '').trim())
    } catch {
      return json({ galat: 'Jawaban AI tidak bisa dibaca' }, 502)
    }
    const hasil = saring(mentah)
    if (!hasil) return json({ galat: 'Jawaban AI tidak lengkap' }, 502)
    return json({ hasil })
  } catch {
    return json({ galat: 'Layanan AI tidak menjawab' }, 504)
  } finally {
    clearTimeout(timer)
  }
})

// Edge function: mengirim web push saat baris baru masuk ke tabel notifikasi.
// Dipanggil oleh Database Webhook (Database > Webhooks > INSERT pada public.notifikasi) dengan
// header HTTP "x-webhook-secret" berisi nilai PUSH_WEBHOOK_SECRET.
//
// Secret (supabase secrets set ...), JANGAN ditulis di repo:
//   PUSH_WEBHOOK_SECRET  string acak panjang, sama dengan header di webhook
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY, VAPID_SUBJECT (mailto:email@pemilik)
// SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY disediakan Supabase untuk fungsi.
import { createClient } from 'npm:@supabase/supabase-js@2'
import webpush from 'npm:web-push@3'

interface Notif {
  id: string
  asrama_id: string
  untuk_profil: string | null
  untuk_peran: string[]
  lantai: number[]
  jenis: string
  judul: string
  isi: string
  tab: string
  target_id: string | null
}

// Layar kunci bisa dibaca orang lain. Kode ambil dan kode klaim tidak ikut dikirim lewat push.
function badan(n: Notif): string {
  if (n.jenis === 'paket') return 'Ada paket untukmu di pos. Buka papan untuk melihat rak dan kode ambil.'
  if (n.jenis === 'temuan') return 'Buka papan untuk detailnya.'
  return n.isi.slice(0, 140)
}

Deno.serve(async (req) => {
  const rahasia = Deno.env.get('PUSH_WEBHOOK_SECRET')
  if (!rahasia || req.headers.get('x-webhook-secret') !== rahasia) return new Response('Tidak diizinkan', { status: 401 })

  let n: Notif
  try {
    const b = await req.json()
    if (b.type !== 'INSERT' || b.table !== 'notifikasi') return new Response('Dilewati', { status: 200 })
    n = b.record
  } catch {
    return new Response('Isi tidak valid', { status: 400 })
  }

  webpush.setVapidDetails(Deno.env.get('VAPID_SUBJECT')!, Deno.env.get('VAPID_PUBLIC_KEY')!, Deno.env.get('VAPID_PRIVATE_KEY')!)
  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

  let profil: string[]
  if (n.untuk_profil) {
    const { data } = await db.from('profil').select('id').eq('id', n.untuk_profil).eq('aktif', true)
    profil = (data ?? []).map((p) => p.id)
  } else {
    let q = db.from('profil').select('id, lantai').eq('asrama_id', n.asrama_id).eq('aktif', true).in('peran', n.untuk_peran)
    if (n.lantai?.length) q = q.in('lantai', n.lantai)
    const { data } = await q
    profil = (data ?? []).map((p) => p.id)
  }
  if (!profil.length) return new Response('Tanpa penerima', { status: 200 })

  const { data: langganan } = await db.from('langganan_push').select('id, endpoint, p256dh, auth').in('profil_id', profil)
  const muatan = JSON.stringify({ judul: n.judul, isi: badan(n), tab: n.tab, target: n.target_id, tag: n.id })
  let terkirim = 0
  await Promise.all(
    (langganan ?? []).map(async (l) => {
      try {
        await webpush.sendNotification({ endpoint: l.endpoint, keys: { p256dh: l.p256dh, auth: l.auth } }, muatan, { TTL: 3600 })
        terkirim++
      } catch (e) {
        const kode = (e as { statusCode?: number }).statusCode
        if (kode === 404 || kode === 410) await db.from('langganan_push').delete().eq('id', l.id)
      }
    }),
  )
  return new Response(JSON.stringify({ terkirim }), { status: 200, headers: { 'Content-Type': 'application/json' } })
})

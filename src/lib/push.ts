import { MODE_ASLI, supabase } from './supabase'

const KUNCI_VAPID = import.meta.env.VITE_VAPID_PUBLIC_KEY?.trim()

/** Push tersedia bila browser mendukung, mode asli, dan kunci VAPID publik sudah diisi pemilik. */
export function pushTersedia(): boolean {
  return MODE_ASLI && !!KUNCI_VAPID && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
}

export type StatusPush = 'tidak-tersedia' | 'ditolak' | 'mati' | 'aktif'

function kunciAplikasi(b64: string): Uint8Array<ArrayBuffer> {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const mentah = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  const out = new Uint8Array(new ArrayBuffer(mentah.length))
  for (let i = 0; i < mentah.length; i++) out[i] = mentah.charCodeAt(i)
  return out
}

export async function statusPush(): Promise<StatusPush> {
  if (!pushTersedia()) return 'tidak-tersedia'
  if (Notification.permission === 'denied') return 'ditolak'
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  return sub && Notification.permission === 'granted' ? 'aktif' : 'mati'
}

/** Meminta izin, mendaftarkan service worker, dan menyimpan langganan perangkat ini. */
export async function aktifkanPush(): Promise<StatusPush> {
  if (!pushTersedia()) return 'tidak-tersedia'
  const izin = await Notification.requestPermission()
  if (izin !== 'granted') return izin === 'denied' ? 'ditolak' : 'mati'
  const reg = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const sub = (await reg.pushManager.getSubscription()) ?? (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: kunciAplikasi(KUNCI_VAPID!) }))
  const j = sub.toJSON()
  const { error } = await supabase!.rpc('simpan_langganan', { p_endpoint: sub.endpoint, p_p256dh: j.keys?.p256dh ?? '', p_auth: j.keys?.auth ?? '' })
  if (error) {
    await sub.unsubscribe()
    throw new Error('Langganan gagal disimpan. Coba lagi.')
  }
  return 'aktif'
}

export async function matikanPush(): Promise<StatusPush> {
  const reg = await navigator.serviceWorker.getRegistration('/sw.js')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    await supabase!.from('langganan_push').delete().eq('endpoint', sub.endpoint)
    await sub.unsubscribe()
  }
  return 'mati'
}

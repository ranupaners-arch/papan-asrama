/* Service worker Papan Asrama: hanya untuk web push. Tidak menyimpan cache apa pun. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let d = {}
  try {
    d = event.data ? event.data.json() : {}
  } catch {
    d = { judul: 'Papan Asrama', isi: event.data ? event.data.text() : '' }
  }
  event.waitUntil(
    self.registration.showNotification(d.judul || 'Papan Asrama', {
      body: d.isi || '',
      tag: d.tag || undefined,
      icon: '/ikon.svg',
      badge: '/ikon.svg',
      data: { tab: d.tab || '', target: d.target || '' },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((daftar) => {
      for (const c of daftar) if ('focus' in c) return c.focus()
      return self.clients.openWindow('/')
    }),
  )
})

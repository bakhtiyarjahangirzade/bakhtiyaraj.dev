const name = 'drop-static-01'
self.addEventListener('install', (e) => e.waitUntil(self.skipWaiting()))
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url)
  if (
    e.request.method !== 'GET' ||
    u.origin !== location.origin ||
    !u.pathname.startsWith('/drop-questions/') ||
    u.search
  )
    return
  if (e.request.mode === 'navigate') {
    e.respondWith(
      fetch(e.request).catch(
        () =>
          new Response(
            '<meta charset=utf-8><meta name="viewport" content="width=device-width"><title>Drop</title><h1>Çevrimdışısın.</h1><p>Masaya dönmek için bağlantını kontrol et ve sayfayı yenile.</p>',
            { headers: { 'content-type': 'text/html;charset=utf-8' } },
          ),
      ),
    )
  } else if (/\.(css|mjs|svg|webp)$/.test(u.pathname)) {
    e.respondWith(
      (async () => {
        const c = await caches.open(name)
        try {
          const r = await fetch(e.request)
          if (r.ok) await c.put(e.request, r.clone())
          return r
        } catch {
          return (await c.match(e.request)) || Response.error()
        }
      })(),
    )
  }
})

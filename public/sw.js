// Aplicación instalada: abre sin conexión y muestra los avisos. Nunca guarda datos del proyecto, solo la aplicación.
const CAJA = 'app-1', BASE = ['/urbanist.ttf', '/favicon.svg', '/icono-192.png', '/logos/ecom-blanco.png', '/logos/ecom-color.png', '/logos/fonplata.png', '/logos/ialab.svg']
const partes = html => [...html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)].map(x => x[1])

async function guardarInicio(r) {
  const caja = await caches.open(CAJA), html = await r.clone().text(), usa = partes(html)
  await caja.addAll((await Promise.all(usa.map(async u => (await caja.match(u)) ? null : u))).filter(Boolean))
  await caja.put('/', r)
  // Descarta las versiones anteriores.
  for (const q of await caja.keys()) { const p = new URL(q.url).pathname; if (p.startsWith('/assets/') && !usa.includes(p)) await caja.delete(q) }
}
self.addEventListener('install', e => e.waitUntil((async () => {
  await (await caches.open(CAJA)).addAll(BASE)
  const r = await fetch('/', { cache: 'no-store' }); if (r.ok) await guardarInicio(r)
  await self.skipWaiting()
})()))
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CAJA) await caches.delete(k)
  await self.clients.claim()
})()))
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url)
  if (e.request.method !== 'GET' || u.origin !== location.origin) return
  if (e.request.mode === 'navigate') {
    if (u.pathname !== '/') return
    return e.respondWith(fetch(e.request).then(r => { if (r.ok) e.waitUntil(guardarInicio(r.clone()).catch(() => {})); return r }, async x => (await caches.match('/')) || Promise.reject(x)))
  }
  if (u.pathname.startsWith('/assets/')) return e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)))
  if (BASE.includes(u.pathname)) e.respondWith(fetch(e.request).catch(async x => (await caches.match(e.request)) || Promise.reject(x)))
})

const seguro = d => typeof d === 'string' && /^[a-z]+(\/[\w:.-]*)*$/i.test(d) ? d : ''
self.addEventListener('push', e => {
  let a = {}; try { a = e.data.json() } catch { /* aviso genérico */ }
  const destino = seguro(a.destino)
  e.waitUntil(Promise.all([
    self.registration.showNotification(a.titulo || 'Ecosistema IA Chaco', { body: a.cuerpo || 'Hay una novedad en la plataforma.', icon: '/icono-192.png', badge: '/insignia-96.png', lang: 'es-AR', tag: destino || 'general', renotify: true, data: { destino } }),
    self.navigator.setAppBadge?.().catch(() => {}),
  ]))
})
self.addEventListener('notificationclick', e => {
  e.notification.close(); const destino = seguro(e.notification.data?.destino)
  e.waitUntil((async () => {
    const v = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true }))[0]
    if (!v) return self.clients.openWindow('/#' + destino)
    v.postMessage({ ir: destino }); return v.focus()
  })())
})

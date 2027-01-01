// Notificaciones del Admin: «Rosa quiere hablar con una persona». Se registra solo si el admin las activa
// (src/one/conversaciones.ts). No guarda páginas ni datos: solo muestra el aviso y abre el chat.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))
self.addEventListener('push', e => {
  let d = {}
  try { d = e.data.json().data || {} } catch { /* aviso sin datos */ }
  e.waitUntil(self.registration.showNotification(d.titulo || 'TunayWasi', {
    body: d.cuerpo || '', icon: '/brand/icono-180.png', tag: d.chat || 'wasi', renotify: true, data: { url: d.url },
  }))
})
self.addEventListener('notificationclick', e => {
  e.notification.close()
  let url
  try { url = new URL(e.notification.data.url) } catch { return }
  if (url.origin !== self.location.origin) return
  e.waitUntil(self.clients.openWindow(url.href))
})

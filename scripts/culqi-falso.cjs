'use strict'
// Solo para `npm run dev:emu`: corre la Lambda culqi-pagar real (lambda/culqi-pagar/handler.js)
// en http://localhost:8998 contra los emuladores, y un Culqi falso en 8999 que nunca cobra de verdad.
// Token que contiene "rechazo" → tarjeta rechazada; cualquier otro → venta exitosa.
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-tunay'
if (!projectId.startsWith('demo-')) {
  console.error('❌ culqi-falso solo corre contra un proyecto demo-* de los emuladores.')
  process.exit(1)
}
process.env.FIRESTORE_EMULATOR_HOST = '127.0.0.1:8181'
process.env.FIREBASE_AUTH_EMULATOR_HOST = '127.0.0.1:9099'
process.env.FIREBASE_PROJECT_ID = projectId
process.env.GCLOUD_PROJECT = projectId
process.env.CULQI_SECRET_KEY = 'sk_test_falsa'
process.env.CULQI_API_URL = 'http://127.0.0.1:8999/v2/charges'
// Vite usa otro puerto si 5173 está ocupado: se acepta cualquier origen local (ver más abajo).
process.env.ALLOWED_ORIGIN = 'http://localhost:5173,http://127.0.0.1:5173'
const ORIGEN_LOCAL = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/
delete process.env.GOOGLE_SERVICE_ACCOUNT

const http = require('http')
const path = require('path')
const { procesarPago } = require(path.join(__dirname, '..', 'lambda', 'culqi-pagar', 'handler.js'))
const log = (...a) => console.log('[culqi-falso]', ...a)

http.createServer((req, res) => {
  let b = ''
  req.on('data', c => { b += c })
  req.on('end', () => {
    let body = {}
    try { body = JSON.parse(b) } catch {}
    log(`cargo recibido: S/ ${(body.amount / 100).toFixed(2)} pedido=${body.metadata?.pedido_id ?? '—'}`)
    res.setHeader('Content-Type', 'application/json')
    if (String(body.source_id || '').includes('rechazo')) {
      res.statusCode = 402
      res.end(JSON.stringify({ object: 'error', type: 'card_error', user_message: 'Tu tarjeta fue rechazada (Culqi falso).' }))
      return
    }
    res.end(JSON.stringify({ id: 'chr_test_falso_' + Date.now(), outcome: { type: 'venta_exitosa' } }))
  })
}).listen(8999, '127.0.0.1')

http.createServer((req, res) => {
  let b = ''
  req.on('data', c => { b += c })
  req.on('end', async () => {
    process.env.ALLOWED_ORIGIN = ORIGEN_LOCAL.test(req.headers.origin || '') ? req.headers.origin : 'http://localhost:5173'
    const r = await procesarPago({
      requestContext: { http: { method: req.method } },
      headers: { origin: req.headers.origin, authorization: req.headers.authorization },
      body: b,
    })
    if (req.method !== 'OPTIONS') log(`Lambda responde ${r.statusCode} ${r.body}`)
    res.writeHead(r.statusCode, r.headers || {})
    res.end(r.body)
  })
}).listen(8998, '127.0.0.1', () => log('Lambda en http://localhost:8998 y Culqi falso listos'))

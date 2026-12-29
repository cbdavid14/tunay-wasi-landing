'use strict'
// Solo local: corre la Lambda cotizar-flete real en http://localhost:8997 contra los emuladores y la API
// logística de tu máquina. Uso: node --env-file=../tunay-wasi-logistics-api/.env scripts/flete-local.cjs
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-tunay'
if (!projectId.startsWith('demo-')) { console.error('❌ flete-local solo corre contra un proyecto demo-* de los emuladores.'); process.exit(1) }
process.env.FIRESTORE_EMULATOR_HOST ||= '127.0.0.1:8181'
process.env.FIREBASE_AUTH_EMULATOR_HOST ||= '127.0.0.1:9099'
process.env.FIREBASE_PROJECT_ID = process.env.GCLOUD_PROJECT = projectId
process.env.LOGISTICA_URL = process.env.LOGISTICA_URL || 'http://localhost:3400'
process.env.LOGISTICA_API_KEY = process.env.LOGISTICA_API_KEY || (process.env.API_KEYS || '').split(',')[0]
delete process.env.GOOGLE_SERVICE_ACCOUNT
delete process.env.FIRESTORE_DATABASE

const { cotizarFlete } = require('../lambda/cotizar-flete/handler.js')
const ORIGEN_LOCAL = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/
require('http').createServer((req, res) => {
  let b = ''
  req.on('data', c => { b += c })
  req.on('end', async () => {
    process.env.ALLOWED_ORIGIN = ORIGEN_LOCAL.test(req.headers.origin || '') ? req.headers.origin : 'http://localhost:5173'
    const r = await cotizarFlete({ requestContext: { http: { method: req.method } }, headers: req.headers, body: b })
    if (req.method !== 'OPTIONS') console.log('[flete-local]', r.statusCode, r.statusCode === 200 ? '' : r.body)
    res.writeHead(r.statusCode, r.headers || {})
    res.end(r.body)
  })
}).listen(8997, process.env.FLETE_HOST || '127.0.0.1', () => console.log('[flete-local] http://localhost:8997'))
// Desde un celular en la misma red: FLETE_HOST=0.0.0.0

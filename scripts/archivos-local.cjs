'use strict'
// Solo para `npm run dev:emu`: corre la Lambda archivos-privados real en http://localhost:8996 contra el
// emulador de Auth, con un Cloudinary falso que guarda los archivos en memoria y revisa las firmas.
const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-tunay'
if (!projectId.startsWith('demo-')) {
  console.error('❌ archivos-local solo corre contra un proyecto demo-* de los emuladores.')
  process.exit(1)
}
const PUERTO = Number(process.env.PUERTO_ARCHIVOS || 8996)
Object.assign(process.env, {
  FIREBASE_AUTH_EMULATOR_HOST: process.env.FIREBASE_AUTH_EMULATOR_HOST || '127.0.0.1:9099',
  FIREBASE_PROJECT_ID: projectId, CLOUDINARY_CLOUD_NAME: 'local', CLOUDINARY_API_KEY: 'clave', CLOUDINARY_API_SECRET: 'secreto',
  CARPETA_RAIZ: 'local',
})
const http = require('http')
const path = require('path')
const dir = path.join(__dirname, '..', 'lambda', 'archivos-privados')
const lambda = require(path.join(dir, 'handler.js'))
const { firmar } = require(path.join(dir, 'cloudinary.js'))
const archivos = new Map()

function firmaOk({ signature, api_key, ...campos }) { return signature === firmar(campos, 'secreto') }

http.createServer(async (req, res) => {
  const trozos = []
  for await (const t of req) trozos.push(t)
  const cuerpo = Buffer.concat(trozos)
  const url = new URL(req.url, `http://localhost:${PUERTO}`)
  const json = (codigo, datos) => { res.writeHead(codigo, { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' }); res.end(JSON.stringify(datos)) }
  const accion = /^\/archivos\/(firma|enlace)$/.exec(url.pathname)
  if (accion) {
    process.env.CLOUDINARY_API_URL = `http://${req.headers.host}`   // un celular no llega por "localhost"
    process.env.ALLOWED_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(req.headers.origin || '') ? req.headers.origin : 'http://localhost:5173'
    const r = await lambda[accion[1]]({ requestContext: { http: { method: req.method } }, headers: req.headers, body: cuerpo.toString() })
    res.writeHead(r.statusCode, r.headers); return res.end(r.body)
  }
  if (url.pathname === '/v1_1/local/image/upload') {
    const { file, ...campos } = Object.fromEntries(await new Response(cuerpo, { headers: { 'content-type': req.headers['content-type'] } }).formData())
    const formato = (file?.type || '').split('/')[1]?.replace('jpeg', 'jpg')
    if (!firmaOk(campos)) return json(401, { error: { message: 'Invalid Signature' } })
    if (!campos.allowed_formats.split(',').includes(formato)) return json(400, { error: { message: `Formato no permitido: ${formato}` } })
    archivos.set(`${campos.public_id}.${formato}`, { tipo: file.type, bytes: Buffer.from(await file.arrayBuffer()) })
    return json(200, { public_id: campos.public_id, format: formato })
  }
  if (url.pathname === '/v1_1/local/image/download') {
    const q = Object.fromEntries(url.searchParams)
    const a = archivos.get(`${q.public_id}.${q.format}`)
    if (!firmaOk(q) || Number(q.expires_at) < Date.now() / 1000) return json(401, { error: { message: 'Invalid Signature' } })
    if (!a) return json(404, { error: { message: 'Resource not found' } })
    res.writeHead(200, { 'Content-Type': a.tipo }); return res.end(a.bytes)
  }
  json(404, {})
}).listen(PUERTO, process.env.ARCHIVOS_HOST || '127.0.0.1', () => console.log(`[archivos-local] listo en http://localhost:${PUERTO}`))
// Desde un celular en la misma red: ARCHIVOS_HOST=0.0.0.0

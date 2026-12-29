'use strict'

// Lambda archivos-privados: deja subir y ver en Cloudinary los archivos que no pueden ser públicos
// (DNI, selfie, comprobantes, documentos). Nunca recibe ni guarda el archivo.
//   POST /archivos/firma   { carpeta, ids }  → { url, campos, ruta }  el navegador sube directo a Cloudinary
//   POST /archivos/enlace  { ruta }          → { enlace }             vence en una hora
// Las dos piden la sesión de Firebase (Authorization: Bearer <ID token>). Permisos en rutas.js.
const { randomBytes } = require('node:crypto')
const { initializeApp, getApps } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { rutaParaSubir, rutaParaVer } = require('./rutas')
const { cuenta, permisoDeSubida, enlaceTemporal } = require('./cloudinary')

const SEGUNDOS_ENLACE = 3600
const TEXTO = { 400: 'Datos no válidos', 403: 'No autorizado' }

// Verificar el ID token solo necesita el proyecto, no una cuenta de servicio.
const app = () => getApps()[0] || initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })

function cabeceras(origin) {
  const permitidos = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)
  return {
    'Access-Control-Allow-Origin': permitidos.includes(origin) ? origin : (permitidos[0] || ''),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json',
    Vary: 'Origin',
  }
}

const conSesion = accion => async (event) => {
  const h = event.headers || {}
  const responder = (statusCode, data) => ({ statusCode, headers: cabeceras(h.origin), body: data ? JSON.stringify(data) : '' })
  if (event.requestContext?.http?.method === 'OPTIONS') return responder(204)
  let token
  try { token = await getAuth(app()).verifyIdToken((h.authorization || '').replace(/^Bearer /, '')) } catch { return responder(401, { error: 'Inicia sesión' }) }
  let body
  try { body = JSON.parse(event.body) || {} } catch { return responder(400, { error: TEXTO[400] }) }
  try {
    const r = accion(token, body, Math.floor(Date.now() / 1000))
    return r.error ? responder(r.error, { error: TEXTO[r.error] }) : responder(200, r)
  } catch (err) {
    console.error('archivos-privados:', err.message)
    return responder(500, { error: 'No se pudo preparar el archivo' })
  }
}

module.exports.firma = conSesion((token, { carpeta, ids }, ahora) => {
  const r = rutaParaSubir(token, carpeta, ids, `${ahora}_${randomBytes(8).toString('hex')}`)
  return r.error ? r : { ...permisoDeSubida(cuenta(), r.ruta, r.formatos, ahora), ruta: r.ruta }
})

module.exports.enlace = conSesion((token, { ruta }, ahora) => {
  const r = rutaParaVer(token, ruta)
  return r.error ? r : { enlace: enlaceTemporal(cuenta(), r.publicId, r.formato, ahora, SEGUNDOS_ENLACE) }
})

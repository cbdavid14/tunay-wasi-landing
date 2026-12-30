'use strict'
// Lambda cotizar-flete: precio de envío de un caficultor para el checkout (business-rules §10, SHP-03).
//
// - Pide la sesión de Firebase del comprador (Authorization: Bearer <ID token>).
// - Body: { caficultorId, destinoUbigeo, items: [{ productoId, presentacion, qty }] }.
// - El origen y las agencias salen de Firestore, no del navegador. El precio, de tunay-wasi-logistics-api.
// - Guarda la cotización en one_cotizaciones_flete (solo la escribe el servidor). El pedido la cita y el
//   admin la compara al verificar el pago (revisarMontosPedido).
// - En QA los precios son de prueba (LOGISTICA_SIMULADA) y no se llama a la API logística, que es de producción.
// - La clave de la API (LOGISTICA_API_KEY) nunca sale de aquí.
const { initializeApp, cert, getApps } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const C = require('./cotizar')

const HORAS_VIGENCIA = 24

function app() {
  if (getApps().length) return getApps()[0]
  const sa = process.env.GOOGLE_SERVICE_ACCOUNT
  // Sin cuenta de servicio solo sirve contra emuladores (FIRESTORE_EMULATOR_HOST).
  if (!sa) return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })
  return initializeApp({ credential: cert(JSON.parse(sa)), projectId: process.env.FIREBASE_PROJECT_ID })
}
function base() {
  const nombre = process.env.FIRESTORE_DATABASE || '(default)'
  return nombre === '(default)' ? getFirestore(app()) : getFirestore(app(), nombre)
}
function corsHeaders(origin) {
  const permitidos = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)
  return {
    'Access-Control-Allow-Origin': permitidos.includes(origin) ? origin : (permitidos[0] || ''),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}
const respuesta = (statusCode, headers, data) => ({ statusCode, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data) })

async function sesionDe(event) {
  const h = event.headers?.authorization || event.headers?.Authorization || ''
  if (!h.startsWith('Bearer ')) return null
  try { return await getAuth(app()).verifyIdToken(h.slice(7)) } catch (err) {
    console.error('Token inválido:', err.code || err.message)
    return null
  }
}

async function pedirPrecios(datos) {
  if (C.esSimulada(process.env)) return C.preciosSimulados(datos)   // QA: no consulta a las agencias
  const res = await fetch(`${(process.env.LOGISTICA_URL || '').replace(/\/$/, '')}/v1/rates/quote`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.LOGISTICA_API_KEY || '' },
    body: JSON.stringify(datos),
    signal: AbortSignal.timeout(20_000),
  })
  if (!res.ok) throw new Error(`API logística ${res.status}`)
  return res.json()
}

module.exports.cotizarFlete = async (event) => {
  const headers = corsHeaders(event.headers?.origin || event.headers?.Origin || '')
  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  const token = await sesionDe(event)
  if (!token) return respuesta(401, headers, { ok: false, error: 'Falta la sesión' })
  try {
    let body
    try { body = JSON.parse(event.body || '{}') } catch { throw new C.Rechazo(400, 'Body inválido') }
    const p = C.leerPedido(body)
    const db = base()

    let logistica = (await db.collection('one_logistica').doc(p.caficultorId).get()).data()
    if (!logistica?.ubigeo) logistica = (await db.collection('one_usuarios').doc(p.caficultorId).get()).data()?.caficultor?.logistica
    // Perfiles antiguos guardan otra cosa en `ubigeo`: sin código INEI no hay origen que cotizar.
    if (!/^\d{6}$/.test(logistica?.ubigeo || '')) throw new C.Rechazo(422, 'El caficultor no tiene un distrito de envío válido')

    const ids = [...new Set(p.items.map(it => it.productoId))]
    const productos = (await db.getAll(...ids.map(id => db.collection('one_productos').doc(id)))).map(s => s.data())
    if (productos.some(x => !x || x.caficultorId !== p.caficultorId)) throw new C.Rechazo(422, 'Los productos no son de ese caficultor')
    if (p.muestra) p.kg = C.kgMuestra(productos[0])

    let api
    try {
      api = await pedirPrecios({
        origin: { ubigeo: logistica.ubigeo }, destination: { ubigeo: p.destinoUbigeo },
        weightKg: C.pesoConEmpaque(p.kg), tipoCafe: C.tipoCafeDe(productos), carriers: ['shalom', 'olva'],
      })
    } catch (err) {
      console.error('Sin precios:', err.message)
      return respuesta(503, headers, { ok: false, error: 'No pudimos consultar el precio del envío' })
    }
    const margenCents = Number(process.env.MARGEN_CENTS ?? 200)
    const { agencias, domicilio } = C.armarCotizacion({ logistica, kg: p.kg, api, margenCents })
    const ahora = Date.now()
    const datos = {
      compradorId: token.uid, caficultorId: p.caficultorId, origenUbigeo: logistica.ubigeo, destinoUbigeo: p.destinoUbigeo,
      kg: p.kg, ...(p.muestra && { muestraLoteId: ids[0] }), agencias, domicilio, margenCents, ...(C.esSimulada(process.env) && { simulada: true }), logistica: C.reglasDe(logistica),
      creadoAt: new Date(ahora).toISOString(), venceAt: new Date(ahora + HORAS_VIGENCIA * 3_600_000).toISOString(),
      venceMs: ahora + HORAS_VIGENCIA * 3_600_000,   // para compararlo en las reglas de Firestore
    }
    const ref = await db.collection('one_cotizaciones_flete').add(datos)
    return respuesta(200, headers, { ok: true, cotizacion: { id: ref.id, kg: p.kg, destinoUbigeo: p.destinoUbigeo, agencias, domicilio } })
  } catch (err) {
    if (err instanceof C.Rechazo) return respuesta(err.statusCode, headers, { ok: false, error: err.message })
    console.error('Error cotizando:', err)
    return respuesta(500, headers, { ok: false, error: 'No se pudo cotizar el envío' })
  }
}

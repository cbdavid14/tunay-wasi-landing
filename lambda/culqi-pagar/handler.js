'use strict'

// Lambda procesarPago: cobra con tarjeta (Culqi) un pedido de one_pedidos (pedidoRef) o una muestra B2B
// aceptada de one_muestras (muestraRef). Las reglas son las mismas para los dos.
//
// Reglas:
// - Pide la sesión de Firebase del comprador (Authorization: Bearer <ID token>).
// - El pedido es obligatorio, tiene que ser de quien paga, con método culqi y pendiente de pago.
// - Cobra pedido.totalCents. El monto que mande el navegador no se usa.
// - Un cobro a la vez por pedido, y como máximo MAX_INTENTOS intentos fallidos.
// - Tras el cargo deja el pedido en 'voucher_subido' con culqiChargeId: el admin lo verifica en
//   AdminONE como cualquier pago (revisa montos y crea el cobro del caficultor).

const { initializeApp, cert, getApps } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')

const CULQI_API_URL = process.env.CULQI_API_URL || 'https://api.culqi.com/v2/charges'
const MAX_INTENTOS = 5
const COBRO_EN_CURSO_MS = 2 * 60 * 1000

// ─── Firebase ─────────────────────────────────────────────────────────────────

function app() {
  if (getApps().length) return getApps()[0]
  const sa = process.env.GOOGLE_SERVICE_ACCOUNT
  // Sin cuenta de servicio solo sirve contra emuladores (FIRESTORE_EMULATOR_HOST).
  if (!sa) return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })
  return initializeApp({ credential: cert(JSON.parse(sa)), projectId: process.env.FIREBASE_PROJECT_ID })
}

// ─── CORS ─────────────────────────────────────────────────────────────────────

// ALLOWED_ORIGIN: uno o varios orígenes separados por coma (ej. https://alpaso-mvp.web.app).
function corsHeaders(origin) {
  const permitidos = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)
  const allowOrigin = permitidos.includes('*') ? '*' : (permitidos.includes(origin) ? origin : (permitidos[0] || ''))
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

function respuesta(statusCode, headers, data) {
  return { statusCode, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

// ─── Cargo Culqi server-side ──────────────────────────────────────────────────

async function cobrarCulqi({ token, email, amount, pedidoId, esMuestra }) {
  const secretKey = process.env.CULQI_SECRET_KEY
  if (!secretKey) throw new Error('CULQI_SECRET_KEY env var no configurada')

  const res = await fetch(CULQI_API_URL, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${secretKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      amount,
      currency_code: 'PEN',
      email,
      source_id:     token,
      description:   `${esMuestra ? 'Muestra' : 'Pedido'} TunayWasi ${pedidoId}`,
      metadata: {
        pedido_id:  pedidoId,
        ...(esMuestra ? { tipo: 'muestra' } : {}),
        plataforma: 'tunaywasi-one',
      },
    }),
  })

  const data = await res.json().catch(() => ({}))

  if (!res.ok) {
    // Culqi retorna 4xx con { object: 'error', type, merchant_message, user_message }
    const err = new Error(`Culqi error ${res.status}: ${data.merchant_message || JSON.stringify(data).slice(0, 200)}`)
    err.userMessage = data.user_message || 'No se pudo procesar el pago con tu tarjeta.'
    throw err
  }

  if (data.outcome?.type !== 'venta_exitosa') {
    const err = new Error(`Cargo no exitoso: ${data.outcome?.type}`)
    err.userMessage = data.outcome?.user_message || 'No se pudo procesar el pago con tu tarjeta.'
    throw err
  }

  return { chargeId: data.id }
}

// ─── Reservar el pedido para cobrarlo ─────────────────────────────────────────

class Rechazo extends Error {
  constructor(statusCode, mensaje, extra = {}) {
    super(mensaje)
    this.statusCode = statusCode
    this.extra = extra
  }
}

// En una transacción: valida el pedido y lo marca con un cobro en curso.
// Devuelve { yaCobrado: chargeId } si ya tenía cargo, o { totalCents }.
async function reservarCobro(db, ref, uid, esMuestra) {
  const cosa = esMuestra ? { este: 'Esta muestra', tuyo: 'tuya' } : { este: 'Este pedido', tuyo: 'tuyo' }
  return db.runTransaction(async (tx) => {
    const snap = await tx.get(ref)
    if (!snap.exists) throw new Rechazo(404, esMuestra ? 'Muestra no encontrada' : 'Pedido no encontrado')
    const p = snap.data()

    if ((esMuestra ? p.buyerId : p.negocioId) !== uid) throw new Rechazo(403, `${cosa.este} no es ${cosa.tuyo}`)
    if (p.culqiChargeId) return { yaCobrado: p.culqiChargeId }
    if (p.metodoPago !== 'culqi') throw new Rechazo(409, `${cosa.este} no se paga con tarjeta`)
    // MUE-04: la muestra se cobra solo después de que el caficultor la acepta.
    if (p.pagoStatus !== 'pendiente' || p.cancelado === true || (esMuestra && p.estado !== 'por_pagar')) throw new Rechazo(409, `${cosa.este} ya no está pendiente de pago`)
    // B2B-06 / SEC-02: el primer pedido de una empresa sin aprobar espera la validación antes de cobrarse.
    if (p.validacionB2b === 'PENDIENTE_VALIDACION') throw new Rechazo(409, 'Este pedido espera la validación de tu empresa')
    if (p.validacionB2b === 'RECHAZADA') throw new Rechazo(409, 'La validación de tu empresa fue rechazada')
    if (!Number.isInteger(p.totalCents) || p.totalCents <= 0) throw new Rechazo(422, `${cosa.este} no tiene un total válido`)
    if ((p.culqiIntentos || 0) >= MAX_INTENTOS) throw new Rechazo(429, 'Demasiados intentos de pago. Escríbenos para ayudarte.')

    const enCurso = p.culqiCobroEnCursoAt?.toMillis?.() ?? 0
    if (enCurso && Date.now() - enCurso < COBRO_EN_CURSO_MS) throw new Rechazo(409, 'Ya estamos procesando este pago')

    tx.update(ref, {
      culqiCobroEnCursoAt: FieldValue.serverTimestamp(),
      culqiIntentos: FieldValue.increment(1),
    })
    return { totalCents: p.totalCents }
  })
}

/** Pago con tarjeta: encendido para todos, o en piloto y quien paga es piloto (configurations/features, one_accesos). */
async function pagoTarjetaActivo(db, uid) {
  const f = (await db.collection('configurations').doc('features').get()).data() || {}
  if (f.pagoTarjeta === true) return true
  if (!Array.isArray(f.piloto) || !f.piloto.includes('pagoTarjeta')) return false
  const a = (await db.collection('one_accesos').doc(uid).get()).data() || {}
  return a.estado === 'APROBADO' && a.piloto === true
}

// ─── Handler principal ────────────────────────────────────────────────────────

module.exports.procesarPago = async (event) => {
  const origin  = event.headers?.origin || event.headers?.Origin || ''
  const headers = corsHeaders(origin)

  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }

  // 1. Sesión del comprador
  const authHeader = event.headers?.authorization || event.headers?.Authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!idToken) return respuesta(401, headers, { ok: false, error: 'Inicia sesión para pagar' })

  let uid
  try {
    uid = (await getAuth(app()).verifyIdToken(idToken)).uid
  } catch (err) {
    console.error('Token inválido:', err.code || err.message)
    return respuesta(401, headers, { ok: false, error: 'Tu sesión venció. Vuelve a iniciar sesión.' })
  }

  // 2. Datos del pago
  let body
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return respuesta(400, headers, { ok: false, error: 'Body inválido' })
  }
  const { token, email, muestraRef } = body
  const esMuestra = typeof muestraRef === 'string' && !!muestraRef
  const pedidoRef = esMuestra ? muestraRef : body.pedidoRef
  if (!token || !email || typeof pedidoRef !== 'string' || !pedidoRef || pedidoRef.includes('/')) {
    return respuesta(400, headers, { ok: false, error: 'token, email y pedidoRef (o muestraRef) son requeridos' })
  }

  // QA (alpaso-app) usa '(default)'; prod (tunay-wasi) solo tiene la base 'default'
  const dbNombre = process.env.FIRESTORE_DATABASE || '(default)'
  const db  = dbNombre === '(default)' ? getFirestore(app()) : getFirestore(app(), dbNombre)
  const ref = db.collection(esMuestra ? 'one_muestras' : 'one_pedidos').doc(pedidoRef)

  // Interruptor configurations/features.pagoTarjeta: solo se cobra si está en true (por defecto apagado)
  try {
    if (!(await pagoTarjetaActivo(db, uid))) {
      return respuesta(403, headers, { ok: false, error: 'El pago con tarjeta no está disponible por ahora. Elige pago por transferencia.' })
    }
  } catch (err) {
    console.error('Error leyendo configurations/features:', err.message)
    return respuesta(500, headers, { ok: false, error: 'No pudimos procesar el pago. Intenta de nuevo.' })
  }

  // 3. Validar y reservar el pedido
  let reserva
  try {
    reserva = await reservarCobro(db, ref, uid, esMuestra)
  } catch (err) {
    if (err instanceof Rechazo) return respuesta(err.statusCode, headers, { ok: false, error: err.message })
    console.error('Error leyendo pedido:', err)
    return respuesta(500, headers, { ok: false, error: 'No pudimos leer tu pedido. Intenta de nuevo.' })
  }
  if (reserva.yaCobrado) {
    return respuesta(200, headers, { ok: true, chargeId: reserva.yaCobrado, cached: true })
  }

  // 4. Cobrar el total del pedido
  let chargeId
  try {
    chargeId = (await cobrarCulqi({ token, email, amount: reserva.totalCents, pedidoId: pedidoRef, esMuestra })).chargeId
    console.log('Cargo Culqi exitoso:', pedidoRef, chargeId, reserva.totalCents)
  } catch (err) {
    console.error('Error Culqi:', pedidoRef, err.message)
    await ref.update({ culqiCobroEnCursoAt: FieldValue.delete() }).catch(() => {})
    return respuesta(402, headers, { ok: false, error: err.userMessage || 'No se pudo procesar el pago con tu tarjeta.' })
  }

  // 5. Dejar el pedido listo para que el admin lo verifique
  try {
    await ref.update({
      culqiChargeId: chargeId,
      culqiMontoCents: reserva.totalCents,
      culqiPagadoAt: FieldValue.serverTimestamp(),
      culqiCobroEnCursoAt: FieldValue.delete(),
      pagoStatus: 'voucher_subido',
      // one_muestras guarda sus fechas en ISO
      updatedAt: esMuestra ? new Date().toISOString() : FieldValue.serverTimestamp(),
    })
  } catch (err) {
    // El cargo ya se hizo: no revertir. Queda en los logs para conciliar a mano.
    console.error('CONCILIAR: cargo hecho pero no se guardó en el pedido', pedidoRef, chargeId, err.message)
  }

  return respuesta(200, headers, { ok: true, chargeId })
}

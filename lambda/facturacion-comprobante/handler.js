'use strict'

// Lambda emitirComprobante: emite el comprobante de la COMISIÓN de TunayWasi al caficultor (FactuFlash).
//
// TunayWasi factura solo su comisión, nunca el monto custodiado (COM-01). El café lo vende el caficultor:
// él (o el comprador con liquidación de compra, si el caficultor solo tiene DNI) emite el comprobante
// de la venta (TRIB-03, tabla TRIB). Esta Lambda no emite nada por el total del pedido.
//
// Reglas:
// - Solo el admin de TunayWasi la llama, con su sesión de Firebase (Authorization: Bearer <ID token>),
//   igual que esAdminVerificado() en firestore.rules.
// - Solo responde a los orígenes de ALLOWED_ORIGIN (sin '*').
// - Recibe el id de un cobro (one_pagos_caficultor). El cobro tiene que estar LIBERADO: la comisión se
//   descuenta al liquidar (COM-02). Con comisión 0 (beta) no hay nada que facturar y responde sin emitir.
// - Factura (tipo 01) si el caficultor tiene RUC propio; boleta (03) con su DNI en los demás casos.
// - comisionCents es la comisión SIN IGV (COM-03: 5 % + IGV). El comprobante lleva el 18 % encima.
// - Una emisión a la vez por cobro: se reserva en una transacción (estado EMITIENDO) junto con el
//   correlativo de la serie, y se manda Idempotency-Key fija por cobro. Un reintento reusa ambos.
//
// Formato: el de la guía de FactuFlash (generate-invoice + consulta de transactions/{id}).
// PENDIENTE DE CONFIRMAR con el contador antes de usarla en producción: series, y si la comisión
// también se cobra a socios de cooperativa.

const { initializeApp, cert, getApps } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore, FieldValue } = require('firebase-admin/firestore')

const EMISION_EN_CURSO_MS = 2 * 60 * 1000

// ─── Firebase ─────────────────────────────────────────────────────────────────

function app() {
  if (getApps().length) return getApps()[0]
  const sa = process.env.GOOGLE_SERVICE_ACCOUNT
  // Sin cuenta de servicio solo sirve contra emuladores (FIRESTORE_EMULATOR_HOST).
  if (!sa) return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })
  let credenciales
  try { credenciales = JSON.parse(sa) } catch { throw new Error('GOOGLE_SERVICE_ACCOUNT no es una cuenta de servicio válida') }
  return initializeApp({ credential: cert(credenciales), projectId: process.env.FIREBASE_PROJECT_ID })
}

function db() {
  // QA (alpaso-app) usa '(default)'; prod (tunay-wasi) solo tiene la base 'default'
  const nombre = process.env.FIRESTORE_DATABASE || '(default)'
  return nombre === '(default)' ? getFirestore(app()) : getFirestore(app(), nombre)
}

// Mismo criterio que esAdminVerificado() en firestore.rules
function esAdmin(token) {
  const email = String(token.email || '').toLowerCase()
  return token.email_verified === true && (email.endsWith('@tunaywasi.pe') || email === 'tunaywasi@gmail.com')
}

// ─── CORS ─────────────────────────────────────────────────────────────────────

// ALLOWED_ORIGIN: uno o varios orígenes separados por coma (ej. https://alpaso-mvp.web.app). '*' no se acepta.
function origenesPermitidos() {
  return (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(o => o && o !== '*')
}

function corsHeaders(origin) {
  const permitido = origenesPermitidos().includes(origin)
  return {
    ...(permitido ? { 'Access-Control-Allow-Origin': origin } : {}),
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin',
  }
}

function respuesta(statusCode, headers, data) {
  return { statusCode, headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(data) }
}

// ─── Armar el comprobante de la comisión ─────────────────────────────────────

const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100

/** Fecha de hoy en Lima, AAAA-MM-DD. */
function fechaLima(ahora = new Date()) {
  return new Date(ahora.getTime() - 5 * 3600 * 1000).toISOString().slice(0, 10)
}

/**
 * RUC propio del caficultor, si lo tiene validado: el de su habilitación de tostado aprobada (TRIB-01,
 * desde 2026-12-17 el alta no pide RUC) o, en cuentas antiguas, el RUC_PROPIO que guardó en el alta.
 */
function rucPropio(caf) {
  const hab = String(caf.habilitacionTostado?.ruc || '').trim()
  if (caf.tostadoValidationStatus === 'APPROVED' && /^(10|20)\d{9}$/.test(hab)) return hab
  const ruc = String(caf.ruc || '').trim()
  if (caf.tipoRegistroCaficultor === 'RUC_PROPIO' && /^(10|20)\d{9}$/.test(ruc)) return ruc
  return null
}

/** Cliente del comprobante: el caficultor. Factura si tiene RUC propio validado; si no, boleta con su DNI. */
function clienteCaficultor(usuario) {
  const caf = usuario?.caficultor || {}
  const ruc = rucPropio(caf)
  const nombre = String(caf.habilitacionTostado?.razonSocial || usuario?.nombre || '').trim()
  if (ruc) {
    return { esFactura: true, client: { tipo_doc: '6', num_doc: ruc, rzn_social: nombre || ruc } }
  }
  const dni = String(caf.dni || '').trim()
  if (!/^\d{8}$/.test(dni)) {
    const e = new Error('El caficultor no tiene RUC propio ni DNI válido para el comprobante')
    e.status = 422
    throw e
  }
  return { esFactura: false, client: { tipo_doc: '1', num_doc: dni, rzn_social: nombre || 'Caficultor' } }
}

/** Serie según el tipo: F001 factura, B001 boleta (configurables). */
const serieDe = esFactura => esFactura ? (process.env.SERIE_FACTURA || 'F001') : (process.env.SERIE_BOLETA || 'B001')

/**
 * Cuerpo para generate-invoice, con la fórmula de la guía de FactuFlash (precio con IGV incluido).
 * @param pago      documento de one_pagos_caficultor (con comisionCents sin IGV)
 * @param usuario   documento one_usuarios del caficultor
 */
function armarPayload(pagoId, pago, usuario, { serie, correlativo, fecha = fechaLima() }) {
  const comisionCents = Math.round(Number(pago.comisionCents) || 0)
  if (comisionCents <= 0) {
    const e = new Error('Este cobro no tiene comisión: no corresponde comprobante')
    e.status = 422
    throw e
  }
  const { esFactura, client } = clienteCaficultor(usuario)
  const valor = r2(comisionCents / 100)              // base sin IGV
  const igv = r2(valor * 0.18)
  const precio = r2(valor + igv)                     // precio con IGV
  const item = {
    cod_producto: 'COMISION',
    descripcion: `Comisión por servicio de plataforma TunayWasi - pedido ${pago.pedidoRef || pago.pedidoId || pagoId}`,
    unidad: 'ZZ',
    cantidad: 1,
    valor_unitario: valor,
    precio_unitario: precio,
    valor_venta: valor,
    base_igv: valor,
    igv,
    total_impuestos: igv,
    tipo_afe_igv: '10',
    porcentaje_igv: 18,
  }
  return {
    tipo_doc: esFactura ? '01' : '03',
    tipo_operacion: '0101',
    serie,
    correlativo: String(correlativo),
    fecha_emision: fecha,
    tipo_moneda: 'PEN',
    client,
    mto_oper_gravadas: valor,
    mto_oper_exoneradas: 0,
    mto_oper_inafectas: 0,
    mto_igv: igv,
    total_impuestos: igv,
    valor_venta: valor,
    sub_total: precio,
    mto_imp_venta: precio,
    items: [item],
  }
}

function baseFactuflash() {
  if (process.env.FACTUFLASH_URL) return process.env.FACTUFLASH_URL.replace(/\/$/, '')
  const ruc = process.env.FACTUFLASH_RUC
  const shard = (process.env.FACTUFLASH_SHARD_URL || 'https://api.factuflash.pe').replace(/\/$/, '')
  if (!ruc) throw new Error('FACTUFLASH_URL (o FACTUFLASH_RUC) no configurado')
  return `${shard}/api/sunat/${encodeURIComponent(ruc)}`
}

const ESTADOS_OK = ['success', 'pending_summary', 'summary_sent']
const ESTADOS_MAL = ['error', 'failed', 'rejected', 'expired']

/** Envía el comprobante y consulta su estado unos segundos. Puede volver PENDIENTE: se consulta otra vez al reintentar. */
async function emitirEnFactuflash(idempotencyKey, payload, { esperaMs = 2500, intentos = 8 } = {}) {
  const apiKey = process.env.FACTUFLASH_API_KEY
  if (!apiKey) throw new Error('FACTUFLASH_API_KEY no configurado')
  const base = baseFactuflash()
  const headers = { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', Accept: 'application/json' }

  const res = await fetch(`${base}/generate-invoice`, {
    method: 'POST',
    headers: { ...headers, 'Idempotency-Key': idempotencyKey },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await res.json().catch(() => ({}))
  if (res.status !== 200 && res.status !== 202) throw new Error(`FactuFlash ${res.status}: ${JSON.stringify(data).slice(0, 300)}`)
  const transactionId = data.transaction_id || data.id
  return consultarTransaccion(base, headers, transactionId, payload, { esperaMs, intentos })
}

async function consultarTransaccion(base, headers, transactionId, payload, { esperaMs, intentos }) {
  const comun = {
    tipo: payload.tipo_doc === '01' ? 'factura' : 'boleta',
    serie: payload.serie,
    numero: payload.correlativo,
    montoCents: Math.round(payload.mto_imp_venta * 100),
    transactionId: transactionId || null,
  }
  for (let i = 0; i < intentos && transactionId; i++) {
    await new Promise(ok => setTimeout(ok, esperaMs))
    const r = await fetch(`${base}/transactions/${encodeURIComponent(transactionId)}`, { headers, signal: AbortSignal.timeout(10_000) })
    const tx = (await r.json().catch(() => ({}))).data || {}
    if (ESTADOS_OK.includes(tx.status)) {
      return { ...comun, estado: 'EMITIDO', sunatEstado: tx.status, consultaUrl: tx.consulta_url || null }
    }
    if (ESTADOS_MAL.includes(tx.status)) throw new Error(`SUNAT: ${tx.sunat_response_description || tx.status}`)
  }
  return { ...comun, estado: 'PENDIENTE' }
}

// ─── Handler ──────────────────────────────────────────────────────────────────

module.exports.emitirComprobante = async (event) => {
  const origin  = event.headers?.origin || event.headers?.Origin || ''
  const headers = corsHeaders(origin)
  const method  = event.requestContext?.http?.method || event.httpMethod || ''

  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }
  if (!origenesPermitidos().includes(origin)) return respuesta(403, headers, { ok: false, error: 'Origen no permitido' })
  if (method !== 'POST') return respuesta(405, headers, { ok: false, error: 'Método no permitido' })

  // 1. Sesión de admin
  const authHeader = event.headers?.authorization || event.headers?.Authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!idToken) return respuesta(401, headers, { ok: false, error: 'Falta la sesión' })
  let token
  try {
    token = await getAuth(app()).verifyIdToken(idToken)
  } catch {
    return respuesta(401, headers, { ok: false, error: 'Sesión inválida o vencida' })
  }
  if (!esAdmin(token)) return respuesta(403, headers, { ok: false, error: 'Solo el admin puede emitir comprobantes' })

  // 2. Cobro del caficultor
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return respuesta(400, headers, { ok: false, error: 'Body inválido' }) }
  const pagoId = typeof body.pagoId === 'string' ? body.pagoId.trim() : ''
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(pagoId)) return respuesta(400, headers, { ok: false, error: 'pagoId inválido' })

  const base = db()
  const ref = base.collection('one_pagos_caficultor').doc(pagoId)

  // 3. Reservar la emisión y el correlativo (una a la vez), o devolver la ya emitida
  let reserva
  try {
    reserva = await base.runTransaction(async (tx) => {
      const snap = await tx.get(ref)
      if (!snap.exists) { const e = new Error('Cobro no encontrado'); e.status = 404; throw e }
      const pago = snap.data()
      const c = pago.comprobante
      if (c?.estado === 'EMITIDO') return { pago, yaEmitido: true }
      const enCurso = c?.estado === 'EMITIENDO' && Date.now() - (c.reservadoAt?.toMillis?.() ?? 0) < EMISION_EN_CURSO_MS
      if (enCurso) { const e = new Error('Ya se está emitiendo este comprobante'); e.status = 409; throw e }
      if (pago.estado !== 'LIBERADO') {
        const e = new Error(`La comisión se factura al liquidar: el cobro está ${pago.estado || 'sin estado'}`)
        e.status = 422
        throw e
      }
      if (!(Number(pago.comisionCents) > 0)) return { pago, sinComision: true }

      const usuarioSnap = await tx.get(base.collection('one_usuarios').doc(pago.caficultorId))
      const usuario = usuarioSnap.exists ? usuarioSnap.data() : null
      const { esFactura } = clienteCaficultor(usuario)

      // Un reintento reusa la serie y el correlativo ya reservados (FactuFlash recibe la misma Idempotency-Key)
      let serie = c?.serie
      let correlativo = c?.correlativo
      if (!serie || !correlativo) {
        serie = serieDe(esFactura)
        const serieRef = base.collection('one_comprobantes_series').doc(serie)
        const serieSnap = await tx.get(serieRef)
        correlativo = (Number(serieSnap.exists ? serieSnap.data().ultimo : 0) || 0) + 1
        tx.set(serieRef, { ultimo: correlativo, actualizadoAt: FieldValue.serverTimestamp() }, { merge: true })
      }
      const fecha = c?.fecha || fechaLima()   // mismo cuerpo en cada reintento
      tx.update(ref, { comprobante: {
        estado: 'EMITIENDO', serie, correlativo, fecha,
        ...(c?.transactionId ? { transactionId: c.transactionId } : {}),
        reservadoAt: FieldValue.serverTimestamp(), reservadoPor: token.uid,
      } })
      return { pago, usuario, serie, correlativo, fecha }
    })
  } catch (err) {
    if (err.status) return respuesta(err.status, headers, { ok: false, error: err.message })
    console.error('Error leyendo el cobro:', err.message)
    return respuesta(500, headers, { ok: false, error: 'No se pudo leer el cobro' })
  }
  if (reserva.yaEmitido) return respuesta(200, headers, { ok: true, comprobante: reserva.pago.comprobante, cached: true })
  if (reserva.sinComision) return respuesta(200, headers, { ok: true, comprobante: null, motivo: 'Sin comisión en este cobro: no corresponde comprobante' })

  // 4. Emitir
  let comprobante
  try {
    const payload = armarPayload(pagoId, reserva.pago, reserva.usuario, { serie: reserva.serie, correlativo: reserva.correlativo, fecha: reserva.fecha })
    comprobante = await emitirEnFactuflash(`comision-${pagoId}`, payload)
  } catch (err) {
    console.error('Error emitiendo comprobante:', pagoId, err.message)
    // Se libera la reserva para poder reintentar con la misma serie, correlativo e Idempotency-Key
    await ref.update({ comprobante: {
      estado: 'ERROR', serie: reserva.serie, correlativo: reserva.correlativo, fecha: reserva.fecha,
      error: String(err.message).slice(0, 300), actualizadoAt: FieldValue.serverTimestamp(),
    } }).catch(e => console.error('No se pudo liberar la reserva:', e.message))
    return respuesta(err.status || 502, headers, { ok: false, error: err.status ? err.message : 'No se pudo emitir el comprobante' })
  }

  // 5. Guardar (PENDIENTE: FactuFlash aún no confirma; llamar otra vez consulta el mismo comprobante)
  try {
    await ref.update({ comprobante: {
      ...comprobante, correlativo: reserva.correlativo, fecha: reserva.fecha,
      ...(comprobante.estado === 'EMITIDO' ? { emitidoAt: FieldValue.serverTimestamp(), emitidoPor: token.uid } : { actualizadoAt: FieldValue.serverTimestamp() }),
    } })
  } catch (err) {
    console.error('Comprobante enviado pero no guardado:', pagoId, err.message)
  }
  console.log('Comprobante de comisión:', pagoId, comprobante.estado, comprobante.tipo, comprobante.serie, comprobante.numero)
  return respuesta(200, headers, { ok: true, comprobante })
}

// Para pruebas
module.exports._armarPayload = armarPayload
module.exports._clienteCaficultor = clienteCaficultor
module.exports._fechaLima = fechaLima
module.exports._esAdmin = esAdmin

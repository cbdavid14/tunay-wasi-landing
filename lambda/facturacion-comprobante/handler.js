'use strict'

// Lambda emitirComprobante: emite la boleta o factura electrónica de un pedido pagado (FactuFlash).
//
// Reglas:
// - Solo el admin de TunayWasi la llama, con su sesión de Firebase (Authorization: Bearer <ID token>),
//   igual que esAdminVerificado() en firestore.rules.
// - Solo responde a los orígenes de ALLOWED_ORIGIN (sin '*').
// - El pedido tiene que tener pagoStatus 'verificado'. Montos e ítems salen del pedido, nunca del navegador.
// - Una emisión a la vez por pedido: se marca comprobante.estado = 'EMITIENDO' en una transacción
//   antes de llamar a FactuFlash, y además se manda Idempotency-Key = id del pedido.
//
// PENDIENTE DE CONFIRMAR antes de usarla en producción:
// - Quién emite: con comisión 0 % el café lo vende el caficultor, no TunayWasi (ver con el contador).
// - Formato exacto de FactuFlash (si precioUnitario incluye IGV y cómo va una boleta sin DNI).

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

// ─── Armar el comprobante desde el pedido ────────────────────────────────────

const soles = cents => Math.round(Number(cents) || 0) / 100

function armarPayload(pedidoId, p) {
  const esFactura = p.rolComprador === 'buyer_b2b'
  const ruc = String(p.negocioRuc || '').trim()
  if (esFactura && !/^(10|15|17|20)\d{9}$/.test(ruc)) {
    const e = new Error('El pedido B2B no tiene un RUC válido para la factura')
    e.status = 422
    throw e
  }
  const dni = String(p.negocioDni || '').trim()

  const detalles = (Array.isArray(p.items) ? p.items : []).map((it, i) => ({
    codigo: String(it.productoId || `P${String(i + 1).padStart(3, '0')}`).slice(0, 30),
    descripcion: `${it.productoNombre || 'Café'}${it.presentacion ? ` (${it.presentacion})` : ''}`,
    unidad: 'NIU',                       // unidades de la presentación, no kilos
    cantidad: Number(it.qty) || 1,
    precioUnitario: soles(it.unitCents),
    igv: 18,
  }))
  if (Number(p.deliveryCents) > 0) {
    detalles.push({ codigo: 'ENVIO', descripcion: 'Envío', unidad: 'ZZ', cantidad: 1, precioUnitario: soles(p.deliveryCents), igv: 18 })
  }
  if (Number(p.seguroCargaCents) > 0) {
    detalles.push({ codigo: 'SEGURO', descripcion: 'Seguro de carga', unidad: 'ZZ', cantidad: 1, precioUnitario: soles(p.seguroCargaCents), igv: 18 })
  }
  if (!detalles.length) {
    const e = new Error('El pedido no tiene ítems')
    e.status = 422
    throw e
  }

  return {
    tipoDocumento: esFactura ? '01' : '03',
    serie: esFactura ? 'F001' : 'B001',
    cliente: esFactura
      ? { tipoDocumento: '6', numeroDocumento: ruc, razonSocial: p.negocioRazonSocial || p.negocioNombre || '', direccion: p.direccionEntrega || '' }
      // Boleta: con DNI si el pedido lo tiene; si no, "sin documento" (por confirmar con FactuFlash)
      : { tipoDocumento: /^\d{8}$/.test(dni) ? '1' : '0', numeroDocumento: /^\d{8}$/.test(dni) ? dni : '-', razonSocial: p.negocioNombre || 'Cliente', direccion: p.direccionEntrega || '' },
    detalles,
    moneda: 'PEN',
    observacion: `Pedido TunayWasi ${pedidoId}`,
  }
}

async function emitirEnFactuflash(pedidoId, payload) {
  const apiKey   = process.env.FACTUFLASH_API_KEY
  const ruc      = process.env.FACTUFLASH_RUC
  const shardUrl = process.env.FACTUFLASH_SHARD_URL || 'https://api.factuflash.pe'
  if (!apiKey || !ruc) throw new Error('FACTUFLASH_API_KEY o FACTUFLASH_RUC no configurados')

  const res = await fetch(`${shardUrl}/api/sunat/${encodeURIComponent(ruc)}/generate-invoice`, {
    method: 'POST',
    headers: { 'Authorization': `Bearer ${apiKey}`, 'Content-Type': 'application/json', 'Idempotency-Key': pedidoId },
    body: JSON.stringify(payload),
    signal: AbortSignal.timeout(20_000),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(`FactuFlash ${res.status}: ${JSON.stringify(data).slice(0, 300)}`)

  return {
    estado: 'EMITIDO',
    tipo: payload.tipoDocumento === '01' ? 'factura' : 'boleta',
    serie: data.serie || payload.serie,
    numero: data.numero || data.correlativo || null,
    pdfUrl: data.pdfUrl || data.linkPdf || null,
    xmlUrl: data.xmlUrl || data.linkXml || null,
    cdrStatus: data.cdrStatus || data.estado || null,
    factuflashId: data.id || data.invoiceId || null,
  }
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

  // 2. Pedido
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return respuesta(400, headers, { ok: false, error: 'Body inválido' }) }
  const pedidoId = typeof body.pedidoId === 'string' ? body.pedidoId.trim() : ''
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(pedidoId)) return respuesta(400, headers, { ok: false, error: 'pedidoId inválido' })

  const ref = db().collection('one_pedidos').doc(pedidoId)

  // 3. Reservar la emisión (una a la vez) o devolver la ya emitida
  let pedido
  try {
    pedido = await db().runTransaction(async (tx) => {
      const snap = await tx.get(ref)
      if (!snap.exists) { const e = new Error('Pedido no encontrado'); e.status = 404; throw e }
      const p = snap.data()
      const c = p.comprobante
      if (c?.estado === 'EMITIDO') return { ...p, yaEmitido: true }
      const enCurso = c?.estado === 'EMITIENDO' && Date.now() - (c.reservadoAt?.toMillis?.() ?? 0) < EMISION_EN_CURSO_MS
      if (enCurso) { const e = new Error('Ya se está emitiendo este comprobante'); e.status = 409; throw e }
      if (p.pagoStatus !== 'verificado') {
        const e = new Error(`El pago del pedido no está verificado (${p.pagoStatus || 'sin estado'})`)
        e.status = 422
        throw e
      }
      tx.update(ref, { comprobante: { estado: 'EMITIENDO', reservadoAt: FieldValue.serverTimestamp(), reservadoPor: token.uid } })
      return p
    })
  } catch (err) {
    if (err.status) return respuesta(err.status, headers, { ok: false, error: err.message })
    console.error('Error leyendo el pedido:', err.message)
    return respuesta(500, headers, { ok: false, error: 'No se pudo leer el pedido' })
  }
  if (pedido.yaEmitido) return respuesta(200, headers, { ok: true, comprobante: pedido.comprobante, cached: true })

  // 4. Emitir
  let comprobante
  try {
    comprobante = await emitirEnFactuflash(pedidoId, armarPayload(pedidoId, pedido))
  } catch (err) {
    console.error('Error emitiendo comprobante:', pedidoId, err.message)
    // Se libera la reserva para poder reintentar (FactuFlash recibe la misma Idempotency-Key)
    await ref.update({ comprobante: { estado: 'ERROR', error: String(err.message).slice(0, 300), actualizadoAt: FieldValue.serverTimestamp() } })
      .catch(e => console.error('No se pudo liberar la reserva:', e.message))
    return respuesta(err.status || 502, headers, { ok: false, error: err.status ? err.message : 'No se pudo emitir el comprobante' })
  }

  // 5. Guardar
  try {
    await ref.update({ comprobante: { ...comprobante, emitidoAt: FieldValue.serverTimestamp(), emitidoPor: token.uid } })
  } catch (err) {
    // El comprobante ya existe en FactuFlash: reintentar devuelve el mismo por la Idempotency-Key
    console.error('Comprobante emitido pero no guardado:', pedidoId, err.message)
  }
  console.log('Comprobante emitido:', pedidoId, comprobante.tipo, comprobante.serie, comprobante.numero)
  return respuesta(200, headers, { ok: true, comprobante })
}

// Para pruebas
module.exports._armarPayload = armarPayload
module.exports._esAdmin = esAdmin

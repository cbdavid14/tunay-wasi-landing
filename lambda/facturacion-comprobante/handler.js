'use strict'

const { GoogleAuth } = require('google-auth-library')
const fetch = require('node-fetch')

// ─── CORS headers ─────────────────────────────────────────────────────────────

function corsHeaders(origin) {
  const allowed = process.env.ALLOWED_ORIGIN || '*'
  const allowOrigin = allowed === '*' ? '*' : (origin || allowed)
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  }
}

// ─── Google auth token para Firestore REST API ────────────────────────────────

async function getGoogleAccessToken() {
  const serviceAccountJson = process.env.GOOGLE_SERVICE_ACCOUNT
  if (!serviceAccountJson) throw new Error('GOOGLE_SERVICE_ACCOUNT env var no configurada')

  const credentials = JSON.parse(serviceAccountJson)
  const auth = new GoogleAuth({
    credentials,
    scopes: ['https://www.googleapis.com/auth/datastore'],
  })
  const client = await auth.getClient()
  const tokenResponse = await client.getAccessToken()
  return tokenResponse.token
}

// ─── Leer pedido desde Firestore ──────────────────────────────────────────────

async function leerPedido(pedidoId, token) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/one_pedidos/${pedidoId}`

  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${token}` },
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Firestore GET error: ${res.status} ${err.slice(0, 200)}`)
  }
  const doc = await res.json()

  // Mapear campos Firestore → objeto plano
  const f = doc.fields || {}
  return {
    pedidoId,
    buyerUid:   f.buyerUid?.stringValue   || '',
    buyerRol:   f.buyerRol?.stringValue   || 'buyer_b2c',
    buyerNombre: f.buyerNombre?.stringValue || '',
    buyerEmail: f.buyerEmail?.stringValue  || '',
    buyerDoc:   f.buyerDoc?.stringValue    || '',   // DNI o RUC del comprador
    buyerDocTipo: f.buyerDocTipo?.stringValue || '1', // 1=DNI, 6=RUC
    buyerRazonSocial: f.buyerRazonSocial?.stringValue || '',
    buyerDireccion:   f.buyerDireccion?.stringValue   || '',
    total:      parseFloat(f.total?.doubleValue || f.total?.integerValue || '0'),
    items:      JSON.parse(f.itemsJson?.stringValue || '[]'),
    pagoStatus: f.pagoStatus?.stringValue || '',
    comprobante: f.comprobante ? JSON.parse(f.comprobante.stringValue || '{}') : null,
  }
}

// ─── Guardar resultado del comprobante en Firestore ───────────────────────────

async function guardarComprobante(pedidoId, comprobante, token) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/one_pedidos/${pedidoId}?updateMask.fieldPaths=comprobante`

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        comprobante: { stringValue: JSON.stringify(comprobante) },
      },
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Firestore PATCH error: ${res.status} ${err.slice(0, 200)}`)
  }
}

// ─── Llamar a FactuFlash para emitir comprobante ──────────────────────────────

async function emitirEnFactuflash(pedido) {
  const apiKey    = process.env.FACTUFLASH_API_KEY
  const ruc       = process.env.FACTUFLASH_RUC
  const shardUrl  = process.env.FACTUFLASH_SHARD_URL || 'https://api.factuflash.pe'

  if (!apiKey || !ruc) throw new Error('FACTUFLASH_API_KEY o FACTUFLASH_RUC no configurados')

  // buyer_b2b emite factura (tipo 01, requiere RUC), buyer_b2c emite boleta (tipo 03, DNI)
  const esBusiness = pedido.buyerRol === 'buyer_b2b'
  const tipoDoc    = esBusiness ? '01' : '03'

  // Mapear items al formato FactuFlash
  const detalles = (pedido.items || []).map((it, i) => ({
    codigo:      it.sku || `P${String(i + 1).padStart(3, '0')}`,
    descripcion: it.nombre || it.name || 'Café de especialidad',
    unidad:      'KGM',
    cantidad:    it.cantidad || it.qty || 1,
    precioUnitario: parseFloat(it.precio || it.price || '0'),
    igv:         18,
  }))

  // Si no hay items detallados, construir uno a partir del total
  if (!detalles.length) {
    detalles.push({
      codigo:         'TW-PEDIDO',
      descripcion:    'Café de especialidad TunayWasi',
      unidad:         'KGM',
      cantidad:       1,
      precioUnitario: pedido.total,
      igv:            18,
    })
  }

  const payload = {
    tipoDocumento:    tipoDoc,
    serie:            esBusiness ? 'F001' : 'B001',
    cliente: {
      tipoDocumento:  esBusiness ? '6' : '1',   // 6=RUC, 1=DNI
      numeroDocumento: pedido.buyerDoc,
      razonSocial:    esBusiness ? pedido.buyerRazonSocial : pedido.buyerNombre,
      direccion:      pedido.buyerDireccion || '',
    },
    detalles,
    moneda:           'PEN',
    observacion:      `Pedido TunayWasi ${pedido.pedidoId}`,
  }

  const res = await fetch(`${shardUrl}/api/sunat/${ruc}/generate-invoice`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type':  'application/json',
      'Idempotency-Key': pedido.pedidoId,
    },
    body: JSON.stringify(payload),
  })

  const data = await res.json()

  if (!res.ok) {
    throw new Error(`FactuFlash error ${res.status}: ${JSON.stringify(data).slice(0, 300)}`)
  }

  return {
    tipo:         tipoDoc === '01' ? 'factura' : 'boleta',
    serie:        data.serie        || payload.serie,
    numero:       data.numero       || data.correlativo,
    pdfUrl:       data.pdfUrl       || data.linkPdf   || null,
    xmlUrl:       data.xmlUrl       || data.linkXml   || null,
    cdrStatus:    data.cdrStatus    || data.estado    || null,
    emitidoEn:    new Date().toISOString(),
    factuflashId: data.id           || data.invoiceId || null,
    raw:          data,
  }
}

// ─── Handler principal ────────────────────────────────────────────────────────

module.exports.emitirComprobante = async (event) => {
  const origin  = event.headers?.origin || event.headers?.Origin || ''
  const headers = corsHeaders(origin)

  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') {
    return { statusCode: 204, headers, body: '' }
  }

  let body
  try {
    body = JSON.parse(event.body || '{}')
  } catch {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'Body inválido' }),
    }
  }

  const { pedidoId } = body

  if (!pedidoId) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'pedidoId es requerido' }),
    }
  }

  console.log('emitirComprobante pedidoId:', pedidoId)

  let token
  try {
    token = await getGoogleAccessToken()
  } catch (err) {
    console.error('Error obteniendo token Google:', err)
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ ok: false, error: 'Error autenticando con Firebase' }),
    }
  }

  // 1. Leer pedido
  let pedido
  try {
    pedido = await leerPedido(pedidoId, token)
  } catch (err) {
    console.error('Error leyendo pedido:', err)
    return {
      statusCode: 404,
      headers,
      body: JSON.stringify({ ok: false, error: `Pedido no encontrado: ${pedidoId}` }),
    }
  }

  // 2. Idempotencia — si ya tiene comprobante, retornar el existente
  if (pedido.comprobante?.emitidoEn) {
    console.log('Comprobante ya emitido para pedido:', pedidoId)
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: true, comprobante: pedido.comprobante, cached: true }),
    }
  }

  // 3. Validar estado de pago
  if (pedido.pagoStatus !== 'verificado') {
    return {
      statusCode: 422,
      headers,
      body: JSON.stringify({
        ok: false,
        error: `pagoStatus debe ser "verificado", está "${pedido.pagoStatus}"`,
      }),
    }
  }

  // 4. Emitir en FactuFlash
  let comprobante
  try {
    comprobante = await emitirEnFactuflash(pedido)
    console.log('Comprobante emitido:', comprobante.tipo, comprobante.serie, comprobante.numero)
  } catch (err) {
    console.error('Error FactuFlash:', err)
    return {
      statusCode: 502,
      headers,
      body: JSON.stringify({ ok: false, error: `Error emitiendo comprobante: ${err.message}` }),
    }
  }

  // 5. Guardar en Firestore
  try {
    await guardarComprobante(pedidoId, comprobante, token)
    console.log('Comprobante guardado en Firestore:', pedidoId)
  } catch (err) {
    console.error('Error guardando comprobante en Firestore:', err)
    // No falla la respuesta — el comprobante ya está emitido en FactuFlash
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ ok: true, comprobante }),
  }
}

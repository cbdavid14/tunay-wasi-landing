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

async function leerPedido(pedidoId, authToken) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/one_pedidos/${pedidoId}`

  const res = await fetch(url, {
    headers: { 'Authorization': `Bearer ${authToken}` },
  })
  if (res.status === 404) return null
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Firestore GET error: ${res.status} ${err.slice(0, 200)}`)
  }
  const doc = await res.json()
  const f = doc.fields || {}
  return {
    pedidoId,
    buyerUid:   f.buyerUid?.stringValue  || '',
    buyerEmail: f.buyerEmail?.stringValue || '',
    total:      parseFloat(f.total?.doubleValue || f.total?.integerValue || '0'),
    totalCents: parseInt(f.totalCents?.integerValue || '0', 10),
    pagoStatus: f.pagoStatus?.stringValue || '',
    pagoMetodo: f.pagoMetodo?.stringValue || '',
    culqiChargeId: f.culqiChargeId?.stringValue || null,
  }
}

// ─── Actualizar pedido en Firestore tras cargo exitoso ────────────────────────

async function actualizarPagoPedido(pedidoId, chargeId, authToken) {
  const projectId = process.env.FIREBASE_PROJECT_ID
  const url = `https://firestore.googleapis.com/v1/projects/${projectId}/databases/(default)/documents/one_pedidos/${pedidoId}?updateMask.fieldPaths=pagoStatus&updateMask.fieldPaths=culqiChargeId&updateMask.fieldPaths=pagoMetodo`

  const res = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${authToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      fields: {
        pagoStatus:    { stringValue: 'verificado' },
        culqiChargeId: { stringValue: chargeId },
        pagoMetodo:    { stringValue: 'culqi' },
      },
    }),
  })
  if (!res.ok) {
    const err = await res.text()
    throw new Error(`Firestore PATCH error: ${res.status} ${err.slice(0, 200)}`)
  }
}

// ─── Cargo Culqi server-side ──────────────────────────────────────────────────

async function cobrarCulqi({ token, email, amount, pedidoId }) {
  const secretKey = process.env.CULQI_SECRET_KEY
  if (!secretKey) throw new Error('CULQI_SECRET_KEY env var no configurada')

  // Culqi exige amount en centavos (integer)
  const res = await fetch('https://api.culqi.com/v2/charges', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${secretKey}`,
      'Content-Type':  'application/json',
    },
    body: JSON.stringify({
      amount,
      currency_code:    'PEN',
      email,
      source_id:        token,
      description:      `Pedido TunayWasi ${pedidoId}`,
      metadata: {
        pedido_id: pedidoId,
        plataforma: 'tunaywasi-one',
      },
    }),
  })

  const data = await res.json()

  if (!res.ok) {
    // Culqi retorna 4xx con { object: 'error', type, merchant_message, user_message }
    const msg = data.user_message || data.merchant_message || JSON.stringify(data).slice(0, 200)
    throw new Error(`Culqi error ${res.status}: ${msg}`)
  }

  if (data.outcome?.type !== 'venta_exitosa') {
    throw new Error(`Cargo no exitoso: ${data.outcome?.user_message || data.outcome?.type}`)
  }

  return { chargeId: data.id, outcome: data.outcome }
}

// ─── Handler principal ────────────────────────────────────────────────────────

module.exports.procesarPago = async (event) => {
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

  const { token, email, amount, pedidoRef } = body

  if (!token || !email || !amount) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'token, email y amount son requeridos' }),
    }
  }

  if (!Number.isInteger(amount) || amount <= 0) {
    return {
      statusCode: 400,
      headers,
      body: JSON.stringify({ ok: false, error: 'amount debe ser un entero positivo en centavos' }),
    }
  }

  console.log('procesarPago pedidoRef:', pedidoRef, 'amount:', amount)

  // Si viene pedidoRef, verificar idempotencia y consistencia de monto
  let authToken
  let pedido = null

  if (pedidoRef) {
    try {
      authToken = await getGoogleAccessToken()
    } catch (err) {
      console.error('Error obteniendo token Google:', err)
      return {
        statusCode: 500,
        headers,
        body: JSON.stringify({ ok: false, error: 'Error autenticando con Firebase' }),
      }
    }

    try {
      pedido = await leerPedido(pedidoRef, authToken)
    } catch (err) {
      console.error('Error leyendo pedido:', err)
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ ok: false, error: `Pedido no encontrado: ${pedidoRef}` }),
      }
    }

    // Idempotencia — si ya fue cobrado, retornar el chargeId existente
    if (pedido?.culqiChargeId) {
      console.log('Pago ya procesado para pedido:', pedidoRef)
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({ ok: true, chargeId: pedido.culqiChargeId, cached: true }),
      }
    }

    // Validar que el monto coincide con el pedido (evitar manipulación de precio en cliente)
    if (pedido?.totalCents && pedido.totalCents !== amount) {
      console.error(`Monto manipulado: pedido=${pedido.totalCents} request=${amount}`)
      return {
        statusCode: 422,
        headers,
        body: JSON.stringify({ ok: false, error: 'Monto no coincide con el pedido' }),
      }
    }
  }

  // Cobrar en Culqi
  let chargeId
  try {
    const result = await cobrarCulqi({ token, email, amount, pedidoId: pedidoRef || 'sin-ref' })
    chargeId = result.chargeId
    console.log('Cargo Culqi exitoso:', chargeId)
  } catch (err) {
    console.error('Error Culqi:', err.message)
    return {
      statusCode: 402,
      headers,
      body: JSON.stringify({ ok: false, error: err.message }),
    }
  }

  // Actualizar Firestore si viene pedidoRef
  if (pedidoRef && authToken) {
    try {
      await actualizarPagoPedido(pedidoRef, chargeId, authToken)
      console.log('Pedido actualizado en Firestore:', pedidoRef)
    } catch (err) {
      // El cargo ya se hizo — no revertir. Loguear para conciliar manualmente.
      console.error('Error actualizando Firestore (cargo ya realizado):', err.message)
    }
  }

  return {
    statusCode: 200,
    headers,
    body: JSON.stringify({ ok: true, chargeId }),
  }
}

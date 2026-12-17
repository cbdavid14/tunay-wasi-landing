'use strict'

// Baja de correos de seguimiento (nurturing). Ley 28493 y su reglamento: todo correo comercial
// debe traer una forma sencilla y gratuita de dejar de recibirlos.
//
// El enlace lleva el correo y una firma HMAC (BAJA_SECRET), así nadie puede dar de baja a otro.
// La baja queda en Firestore email_bajas/{sha256(correo)}. N8N consulta /leads/baja/estado antes
// de cada correo del nurturing y no envía si la persona se dio de baja.

const crypto = require('crypto')
const fetch = require('node-fetch')

function normalizar(email) {
  return String(email || '').trim().toLowerCase()
}

function b64url(texto) {
  return Buffer.from(texto, 'utf8').toString('base64url')
}

function desdeB64url(texto) {
  try { return Buffer.from(String(texto || ''), 'base64url').toString('utf8') } catch { return '' }
}

function firmar(email, secreto = process.env.BAJA_SECRET) {
  if (!secreto) throw new Error('BAJA_SECRET no configurado')
  return crypto.createHmac('sha256', secreto).update(normalizar(email)).digest('base64url').slice(0, 32)
}

function firmaValida(email, firma, secreto = process.env.BAJA_SECRET) {
  if (!secreto || !email || !firma) return false
  const esperada = Buffer.from(firmar(email, secreto))
  const recibida = Buffer.from(String(firma))
  return esperada.length === recibida.length && crypto.timingSafeEqual(esperada, recibida)
}

/** Enlace de baja para un correo. null si falta BAJA_URL o BAJA_SECRET (el correo sale sin enlace y se avisa). */
function enlaceBaja(email, base = process.env.BAJA_URL, secreto = process.env.BAJA_SECRET) {
  if (!base || !secreto) return null
  const e = normalizar(email)
  return `${base}?e=${b64url(e)}&t=${firmar(e, secreto)}`
}

/** Cabeceras para que Gmail y otros muestren "Anular suscripción" (RFC 2369 y 8058). */
function cabecerasBaja(enlace) {
  if (!enlace) return {}
  return {
    'List-Unsubscribe': `<${enlace}>`,
    'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click',
  }
}

function idBaja(email) {
  return crypto.createHash('sha256').update(normalizar(email)).digest('hex')
}

function urlDocBaja(email) {
  const proyecto = process.env.FIREBASE_PROJECT_ID
  const base = process.env.FIRESTORE_DATABASE || '(default)'
  return `https://firestore.googleapis.com/v1/projects/${proyecto}/databases/${base}/documents/email_bajas/${idBaja(email)}`
}

async function registrarBaja(email, token) {
  const res = await fetch(urlDocBaja(email), {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fields: {
        email: { stringValue: normalizar(email) },
        motivo: { stringValue: 'enlace_correo' },
        fecha: { timestampValue: new Date().toISOString() },
      },
    }),
  })
  if (!res.ok) throw new Error(`Firestore ${res.status}: ${(await res.text()).slice(0, 200)}`)
}

async function estaDeBaja(email, token) {
  const res = await fetch(urlDocBaja(email), { headers: { Authorization: `Bearer ${token}` } })
  if (res.status === 404) return false
  if (!res.ok) throw new Error(`Firestore ${res.status}`)
  return true
}

function pagina(titulo, texto, status = 200) {
  return {
    statusCode: status,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
    body: `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${titulo}</title></head>
<body style="font-family:Arial,sans-serif;background:#0e0b08;color:#e8dcc8;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0">
<div style="max-width:420px;padding:32px;text-align:center"><h1 style="font-size:20px">${titulo}</h1><p style="color:#a89880;line-height:1.6">${texto}</p>
<p style="font-size:12px;color:#555">TunayWasi · Café peruano de especialidad</p></div></body></html>`,
  }
}

function leerParametros(event) {
  const q = { ...(event.queryStringParameters || {}) }
  // One-click (RFC 8058): el cliente de correo hace POST al mismo enlace
  return { email: normalizar(desdeB64url(q.e)), firma: q.t || '' }
}

/** GET o POST /leads/baja?e=…&t=… — registra la baja y muestra una página de confirmación. */
function crearHandlerBaja(obtenerToken) {
  return async (event) => {
    const { email, firma } = leerParametros(event)
    if (!firmaValida(email, firma)) {
      return pagina('Enlace no válido', 'Este enlace de baja no es correcto o está incompleto. Escríbenos y te sacamos de la lista.', 400)
    }
    try {
      await registrarBaja(email, await obtenerToken())
    } catch (err) {
      console.error('baja: error al guardar', err.message)
      return pagina('No pudimos registrar tu baja', 'Inténtalo de nuevo en unos minutos o escríbenos y te sacamos de la lista.', 500)
    }
    console.log('baja registrada', idBaja(email))
    return pagina('Listo, ya no te escribiremos', 'Te sacamos de los correos de seguimiento de TunayWasi. Si tienes una cuenta, seguirás recibiendo solo los avisos de tus pedidos.')
  }
}

/** GET /leads/baja/estado?e=…&t=… — para N8N: { baja: true|false }. */
function crearHandlerEstado(obtenerToken) {
  return async (event) => {
    const { email, firma } = leerParametros(event)
    const json = (status, cuerpo) => ({ statusCode: status, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
    if (!firmaValida(email, firma)) return json(400, { ok: false, error: 'FIRMA_INVALIDA' })
    try {
      return json(200, { ok: true, baja: await estaDeBaja(email, await obtenerToken()) })
    } catch (err) {
      console.error('baja/estado:', err.message)
      return json(503, { ok: false, error: 'SIN_SERVICIO' })
    }
  }
}

module.exports = {
  normalizar, firmar, firmaValida, enlaceBaja, cabecerasBaja, idBaja,
  crearHandlerBaja, crearHandlerEstado, _desdeB64url: desdeB64url,
}

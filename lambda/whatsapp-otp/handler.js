'use strict'

const crypto = require('node:crypto')
const admin = require('firebase-admin')

// ─── Firebase Admin (singleton) ──────────────────────────────────────────────

let firebaseApp
function getDb() {
  if (!firebaseApp) {
    const serviceAccount = JSON.parse(process.env.GOOGLE_SERVICE_ACCOUNT)
    firebaseApp = admin.initializeApp({
      credential: admin.credential.cert(serviceAccount),
      projectId: process.env.FIREBASE_PROJECT_ID,
    })
  }
  return admin.firestore()
}

// ─── Regla 1: verificar firma X-Hub-Signature-256 ────────────────────────────

function verificarFirma(rawBody, headerFirma) {
  if (!headerFirma) return false
  const esperada = 'sha256=' + crypto
    .createHmac('sha256', process.env.WHATSAPP_APP_SECRET)
    .update(rawBody)
    .digest('hex')
  try {
    return crypto.timingSafeEqual(
      Buffer.from(headerFirma),
      Buffer.from(esperada)
    )
  } catch {
    return false
  }
}

// ─── Enviar mensaje de WhatsApp (respuesta de error al remitente) ─────────────

async function enviarMensajeWa(para, texto) {
  const url = `https://graph.facebook.com/v19.0/${process.env.WHATSAPP_PHONE_ID}/messages`
  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.WHATSAPP_API_TOKEN}`,
    },
    body: JSON.stringify({
      messaging_product: 'whatsapp',
      to: para,
      type: 'text',
      text: { body: texto },
    }),
  })
}

// ─── Handler principal ────────────────────────────────────────────────────────

exports.waCallback = async (event) => {

  // GET: verificación del webhook por Meta
  if (event.requestContext?.http?.method === 'GET') {
    const params = event.queryStringParameters || {}
    if (
      params['hub.mode'] === 'subscribe' &&
      params['hub.verify_token'] === process.env.WHATSAPP_VERIFY_TOKEN
    ) {
      return { statusCode: 200, body: params['hub.challenge'] }
    }
    return { statusCode: 403, body: 'Forbidden' }
  }

  // POST: mensaje entrante
  const rawBody = event.body || ''
  const firma   = event.headers?.['x-hub-signature-256'] || ''

  // Regla 1 — firma
  if (!verificarFirma(rawBody, firma)) {
    console.warn('Firma inválida')
    return { statusCode: 403, body: 'Forbidden' }
  }

  let payload
  try {
    payload = JSON.parse(rawBody)
  } catch {
    return { statusCode: 400, body: 'Bad Request' }
  }

  // Extraer el primer mensaje de texto de la notificación
  const entry   = payload?.entry?.[0]
  const changes = entry?.changes?.[0]
  const msg     = changes?.value?.messages?.[0]

  // Ignorar notificaciones que no son mensajes de texto
  if (!msg || msg.type !== 'text') {
    return { statusCode: 200, body: 'OK' }
  }

  const remitente = msg.from          // ej. "51917959370"
  const texto     = msg.text?.body?.trim() ?? ''

  // Parsear "CAFE-XXXXXXXX <sessionId>"
  const partes = texto.split(/\s+/)
  const codigo     = partes[0] ?? ''
  const sessionId  = partes[1] ?? ''

  if (!codigo.startsWith('CAFE-') || !sessionId) {
    return { statusCode: 200, body: 'OK' }
  }

  const db = getDb()

  // Buscar usuario por codigoWa + codigoWaSessionId (Reglas 2 y 3)
  const snap = await db.collection('one_usuarios')
    .where('codigoWa', '==', codigo)
    .where('codigoWaSessionId', '==', sessionId)
    .limit(1)
    .get()

  if (snap.empty) {
    console.log('Código no encontrado:', codigo, sessionId)
    return { statusCode: 200, body: 'OK' }
  }

  const userDoc  = snap.docs[0]
  const userData = userDoc.data()
  const uid      = userDoc.id

  // Regla 3a — expiración
  const expira = userData.codigoWaExpira?.toDate?.()
  if (!expira || new Date() > expira) {
    console.log('Código expirado para uid:', uid)
    await enviarMensajeWa(remitente,
      '⏱️ Tu código de verificación TunayWasi expiró. Vuelve a la pantalla de registro y genera uno nuevo.')
    return { statusCode: 200, body: 'OK' }
  }

  // Regla 3b — single-use
  if (userData.telefonoVerificado === true) {
    console.log('Código ya usado para uid:', uid)
    return { statusCode: 200, body: 'OK' }
  }

  // Regla 4 — validar número remitente
  // Normalizar: quitar el prefijo de país 51 si el teléfono guardado no lo tiene
  const telefonoRegistrado = userData.telefono?.replace(/\D/g, '') ?? ''
  const remitenteNorm      = remitente.replace(/\D/g, '')
  const coincide =
    remitenteNorm === telefonoRegistrado ||
    remitenteNorm === `51${telefonoRegistrado}` ||
    `51${remitenteNorm}` === telefonoRegistrado

  if (!coincide) {
    console.log(`Remitente incorrecto: esperado ${telefonoRegistrado}, recibido ${remitenteNorm}`)

    // Responder gratis al remitente (dentro de la ventana de 24h)
    const telefonoFormateado = telefonoRegistrado.replace(/(\d{3})(\d{3})(\d{3})/, '$1 $2 $3')
    await enviarMensajeWa(remitente,
      `⚠️ Recibimos tu código, pero lo enviaste desde el número ${remitenteNorm} y en la web ingresaste el ${telefonoFormateado}.\n\n` +
      `Por favor envía este mismo mensaje desde el WhatsApp de ${telefonoFormateado}, ` +
      `o cambia el número en la pantalla de registro.`)

    // Marcar en Firestore para que el frontend muestre el aviso
    await db.collection('one_usuarios').doc(uid).update({
      codigoWaError: 'numero_incorrecto',
      codigoWaErrorRemitente: remitenteNorm,
    })

    return { statusCode: 200, body: 'OK' }
  }

  // ✅ Todo correcto — marcar como verificado y limpiar campos temporales
  await db.collection('one_usuarios').doc(uid).update({
    telefonoVerificado: true,
    codigoWa:          admin.firestore.FieldValue.delete(),
    codigoWaExpira:    admin.firestore.FieldValue.delete(),
    codigoWaSessionId: admin.firestore.FieldValue.delete(),
    codigoWaError:     admin.firestore.FieldValue.delete(),
    codigoWaErrorRemitente: admin.firestore.FieldValue.delete(),
  })

  console.log('Teléfono verificado para uid:', uid)
  return { statusCode: 200, body: 'OK' }
}

'use strict'

const crypto = require('node:crypto')
const admin = require('firebase-admin')
const { getFirestore } = require('firebase-admin/firestore')
const { enviarCodigoWa } = require('./codigoWa')
const { esSimulado, esDePrueba, leerModo, crearSesion, recibirCodigo, estadoSesion } = require('./entrante')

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
  // QA (alpaso-app) usa '(default)'; prod (tunay-wasi) solo tiene la base 'default'
  const nombre = process.env.FIRESTORE_DATABASE || '(default)'
  return nombre === '(default)' ? getFirestore(firebaseApp) : getFirestore(firebaseApp, nombre)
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
  const res = await fetch(url, {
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
  const json = await res.json()
  console.log('[WA]', res.status, JSON.stringify(json))
  return json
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
  const isBase64 = event.isBase64Encoded === true
  const rawBody  = isBase64
    ? Buffer.from(event.body || '', 'base64').toString('utf8')
    : (event.body || '')
  const firma = event.headers?.['x-hub-signature-256'] || ''

  console.log('POST recibido — firma:', firma ? firma.slice(0, 20) + '...' : 'AUSENTE', '| base64:', isBase64, '| body len:', rawBody.length)

  // Regla 1 — firma
  if (!verificarFirma(rawBody, firma)) {
    console.warn('Firma inválida — rechazado')
    return { statusCode: 403, body: 'Forbidden' }
  }
  console.log('Firma OK')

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

  // Parsear "CAFE-XXXXXXXX"
  const codigo = texto.split(/\s+/)[0] ?? ''

  if (!codigo.toUpperCase().startsWith('CAFE-')) {
    return { statusCode: 200, body: 'OK' }
  }

  const db = getDb()

  // Ingreso sin costo: la sesión la confirma el mensaje y la pantalla se entera sola. No se responde.
  const recibido = await recibirCodigo(db, codigo.toUpperCase(), remitente)
  if (recibido !== 'desconocido' && recibido !== 'ignorado') {
    console.log('[entrante]', recibido)
    return { statusCode: 200, body: 'OK' }
  }
  if (await leerModo(db) === 'entrante') return { statusCode: 200, body: 'OK' }

  const snap = await db.collection('one_usuarios')
    .where('codigoWa', '==', codigo)
    .limit(5)
    .get()

  if (snap.empty) {
    console.log('Código no encontrado')
    return { statusCode: 200, body: 'OK' }
  }

  const userDoc = snap.docs[0]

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
    console.log('Remitente incorrecto para uid:', uid)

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

  // Regla 5 — teléfono no debe pertenecer a otra cuenta ya verificada
  const dupSnap = await db.collection('one_usuarios')
    .where('telefono', '==', userData.telefono)
    .limit(10)
    .get()
  const duplicado = dupSnap.docs.find(d => d.id !== uid && d.data().telefonoVerificado === true)
  if (duplicado) {
    console.log('Teléfono duplicado, ya es de uid:', duplicado.id)
    await enviarMensajeWa(remitente,
      `⚠️ Este número de WhatsApp ya tiene una cuenta activa en Tunay Wasi.\n\n` +
      `Para ingresar, ve a la app e inicia sesión con tu número.`)
    return { statusCode: 200, body: 'OK' }
  }

  // ✅ Todo correcto — marcar como verificado y limpiar campos temporales
  await db.collection('one_usuarios').doc(uid).update({
    telefonoVerificado: true,
    codigoWa:       admin.firestore.FieldValue.delete(),
    codigoWaExpira: admin.firestore.FieldValue.delete(),
    codigoWaError:  admin.firestore.FieldValue.delete(),
    codigoWaErrorRemitente: admin.firestore.FieldValue.delete(),
  })

  console.log('Teléfono verificado para uid:', uid)
  return { statusCode: 200, body: 'OK' }
}

// ─── POST /wa/send-otp ───────────────────────────────────────────────────────
// Lee el código guardado en Firestore y lo envía al teléfono del usuario por WA.
// Requiere Authorization: Bearer <firebase-id-token>

exports.sendOtp = async (event) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization,Content-Type' }

  const authHeader = event.headers?.authorization ?? event.headers?.Authorization ?? ''
  const idToken = authHeader.replace(/^Bearer\s+/i, '')
  if (!idToken) return { statusCode: 401, headers: cors, body: 'Unauthorized' }

  const db = getDb()
  let uid
  try {
    const decoded = await admin.auth(firebaseApp).verifyIdToken(idToken)
    uid = decoded.uid
  } catch {
    return { statusCode: 401, headers: cors, body: 'Token inválido' }
  }

  const userDoc = await db.collection('one_usuarios').doc(uid).get()
  if (!userDoc.exists) return { statusCode: 404, headers: cors, body: 'Usuario no encontrado' }

  const { telefono, codigoWa, codigoWaExpira } = userDoc.data()
  if (!codigoWa || !telefono) return { statusCode: 400, headers: cors, body: 'Código o teléfono no disponible' }

  const expira = codigoWaExpira?.toDate?.()
  if (expira && new Date() > expira) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'expirado' }) }

  // Los envíos de WhatsApp los paga TunayWasi: solo salen si el admin eligió ese modo
  if (await leerModo(db) === 'entrante')
    return { statusCode: 409, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'modo_entrante' }) }

  const para = telefono.replace(/\D/g, '')
  const envio = await enviarCodigoWa(para, codigoWa)
  if (!envio.ok) return { statusCode: 502, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'whatsapp_no_enviado', meta: envio.error.code }) }

  return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) }
}

// ─── POST /wa/verify-otp ─────────────────────────────────────────────────────
// Verifica el código ingresado por el usuario en la app.
// Requiere Authorization: Bearer <firebase-id-token>
// Body: { codigo: "CAFE-XXXXXXXX" }

exports.verifyOtp = async (event) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization,Content-Type' }

  const authHeader = event.headers?.authorization ?? event.headers?.Authorization ?? ''
  const idToken = authHeader.replace(/^Bearer\s+/i, '')
  if (!idToken) return { statusCode: 401, headers: cors, body: 'Unauthorized' }

  const db = getDb()
  let uid
  try {
    const decoded = await admin.auth(firebaseApp).verifyIdToken(idToken)
    uid = decoded.uid
  } catch {
    return { statusCode: 401, headers: cors, body: 'Token inválido' }
  }

  let body
  try { body = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, headers: cors, body: 'Bad Request' } }

  const { codigo } = body
  if (!codigo) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'falta codigo' }) }

  const ref = db.collection('one_usuarios').doc(uid)
  const userDoc = await ref.get()
  if (!userDoc.exists) return { statusCode: 404, headers: cors, body: 'Usuario no encontrado' }

  const data = userDoc.data()

  if (data.telefonoVerificado) return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) }

  if (data.codigoWa !== codigo)
    return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'codigo_incorrecto' }) }

  const expira = data.codigoWaExpira?.toDate?.()
  if (!expira || new Date() > expira)
    return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'expirado' }) }

  await ref.update({
    telefonoVerificado: true,
    codigoWa:       admin.firestore.FieldValue.delete(),
    codigoWaExpira: admin.firestore.FieldValue.delete(),
    codigoWaError:  admin.firestore.FieldValue.delete(),
  })

  console.log('[verifyOtp] Teléfono verificado para uid:', uid)
  return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true }) }
}

// ─── POST /wa/init-login ─────────────────────────────────────────────────────
// Inicio del login por WA para usuarios ya registrados. Sin auth requerida.
// Body: { telefono: "917959370" }
// Responde: { found: true } | { found: false }

exports.initLogin = async (event) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }

  if (event.requestContext?.http?.method === 'OPTIONS')
    return { statusCode: 200, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST,OPTIONS' }, body: '' }

  let body
  try { body = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, headers: cors, body: 'Bad Request' } }

  const telefonoRaw = String(body.telefono ?? '').replace(/\D/g, '')
  if (!telefonoRaw) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'falta telefono' }) }

  const db = getDb()

  if (await leerModo(db) === 'entrante') {
    if (esSimulado() && !esDePrueba(telefonoRaw))
      return { statusCode: 400, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'solo_prueba' }) }
    const r = await crearSesion(db, telefonoRaw)
    if (r.ok && esSimulado()) r.simulado = true
    return { statusCode: r.ok ? 200 : r.error === 'muchos_intentos' ? 429 : 400, headers: { ...cors, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(r) }
  }

  const snap = await db.collection('one_usuarios')
    .where('telefono', '==', telefonoRaw)
    .limit(1)
    .get()

  let uid
  if (snap.empty) {
    // Número nuevo — crear doc mínimo
    const newRef = db.collection('one_usuarios').doc()
    uid = newRef.id
    await newRef.set({
      uid,
      telefono: telefonoRaw,
      telefonoVerificado: false,
      creadoEn: admin.firestore.FieldValue.serverTimestamp(),
      updatedAt: admin.firestore.FieldValue.serverTimestamp(),
    })
  } else {
    uid = snap.docs[0].id
  }

  const codigo = 'CAFE-' + crypto.randomBytes(4).toString('hex').toUpperCase()
  const expira = new Date(Date.now() + 3 * 60 * 1000)

  await db.collection('one_usuarios').doc(uid).update({
    codigoWa: codigo,
    codigoWaExpira: expira,
    telefonoVerificado: false,
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  const para = telefonoRaw.startsWith('51') ? telefonoRaw : `51${telefonoRaw}`
  const envio = await enviarCodigoWa(para, codigo)
  if (!envio.ok) return { statusCode: 502, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'whatsapp_no_enviado', meta: envio.error.code }) }

  return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, modo: 'enviado' }) }
}

// ─── POST /wa/verify-login ───────────────────────────────────────────────────
// Verifica el código del login y devuelve un custom Firebase token.
// Sin auth requerida.
// Body: { telefono: "917959370", codigo: "CAFE-XXXXXXXX" }
// Responde: { ok: true, token: "...", rol: "buyer_b2c" } | { ok: false, error: "..." }

exports.verifyLogin = async (event) => {
  const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' }

  if (event.requestContext?.http?.method === 'OPTIONS')
    return { statusCode: 200, headers: { ...cors, 'Access-Control-Allow-Methods': 'POST,OPTIONS' }, body: '' }

  let body
  try { body = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, headers: cors, body: 'Bad Request' } }

  const telefonoRaw = (body.telefono ?? '').replace(/\D/g, '')
  const codigo = body.codigo ?? ''
  if (!telefonoRaw || !codigo) return { statusCode: 400, headers: cors, body: JSON.stringify({ error: 'faltan campos' }) }

  const db = getDb()

  const snap = await db.collection('one_usuarios')
    .where('telefono', '==', telefonoRaw)
    .limit(1)
    .get()

  if (snap.empty)
    return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'no_encontrado' }) }

  const userDoc = snap.docs[0]
  const uid = userDoc.id
  const data = userDoc.data()

  if (data.codigoWa !== codigo)
    return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'codigo_incorrecto' }) }

  const expira = data.codigoWaExpira?.toDate?.()
  if (!expira || new Date() > expira)
    return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: false, error: 'expirado' }) }

  await db.collection('one_usuarios').doc(uid).update({
    codigoWa: admin.firestore.FieldValue.delete(),
    codigoWaExpira: admin.firestore.FieldValue.delete(),
    codigoWaError: admin.firestore.FieldValue.delete(),
    updatedAt: admin.firestore.FieldValue.serverTimestamp(),
  })

  const customToken = await admin.auth(firebaseApp).createCustomToken(uid)
  const rol = data.rol ?? null
  const esNuevo = !data.rol

  console.log('[verifyLogin] Login OK para uid:', uid, 'rol:', rol, 'esNuevo:', esNuevo)
  return { statusCode: 200, headers: { ...cors, 'Content-Type': 'application/json' }, body: JSON.stringify({ ok: true, token: customToken, rol, esNuevo }) }
}

// ─── POST /wa/estado-login ───────────────────────────────────────────────────
// La pantalla pregunta si ya llegó el mensaje (modo entrante, ver entrante.js). Sin auth requerida.
// Body: { codigo, secreto }
// Responde: { ok: true, estado: 'espera' | 'otro_numero' } | { ok: true, estado: 'listo', token, rol, esNuevo } | { ok: false, error }

exports.estadoLogin = async (event) => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'pedido_invalido' }) } }
  const db = getDb()
  const fbAuth = admin.auth(firebaseApp)
  try {
    const r = await estadoSesion(db, {
      crearToken: uid => fbAuth.createCustomToken(uid),
      // La cuenta puede existir solo en Firestore
      cerrarSesiones: uid => fbAuth.revokeRefreshTokens(uid).catch(e => { if (e.code !== 'auth/user-not-found') throw e }),
    }, body)
    return { statusCode: 200, headers, body: JSON.stringify(r) }
  } catch (e) {
    console.error('[estadoLogin]', e?.message ?? e)
    return { statusCode: 500, headers, body: JSON.stringify({ ok: false, error: 'interno' }) }
  }
}

// ─── POST /wa/simular (solo QA) ──────────────────────────────────────────────
// Hace de Meta: el mensaje con el código «llega» desde ese celular. Body: { codigo, celular }

exports.simular = async (event) => {
  const headers = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type', 'Content-Type': 'application/json' }
  if (!esSimulado()) return { statusCode: 404, headers, body: JSON.stringify({ ok: false, error: 'no_disponible' }) }
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'pedido_invalido' }) } }
  if (!esDePrueba(body.celular)) return { statusCode: 400, headers, body: JSON.stringify({ ok: false, error: 'solo_prueba' }) }
  const digitos = String(body.celular).replace(/\D/g, '')
  const resultado = await recibirCodigo(getDb(), String(body.codigo ?? '').toUpperCase(), digitos.length === 9 ? `51${digitos}` : digitos)
  return { statusCode: 200, headers, body: JSON.stringify({ ok: true, resultado }) }
}

// ─── GET /wa/check-phone ──────────────────────────────────────────────────────
// Verifica si un número de teléfono ya está asociado a una cuenta verificada.
// Requiere Authorization: Bearer <firebase-id-token>
// Query param: telefono (con o sin prefijo de país)
// Responde: { disponible: true } o { disponible: false }

exports.checkPhone = async (event) => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization',
  }

  // Verificar token Firebase
  const authHeader = event.headers?.authorization ?? event.headers?.Authorization ?? ''
  const idToken = authHeader.replace(/^Bearer\s+/i, '')
  if (!idToken) return { statusCode: 401, headers: cors, body: 'Unauthorized' }

  const db = getDb()  // inicializa Firebase antes de usar admin.auth()

  try {
    await admin.auth(firebaseApp).verifyIdToken(idToken)
  } catch (e) {
    console.error('[checkPhone] verifyIdToken error:', e?.message ?? e)
    return { statusCode: 401, headers: cors, body: 'Token inválido' }
  }

  const telefonoRaw = event.queryStringParameters?.telefono ?? ''
  if (!telefonoRaw) return { statusCode: 400, headers: cors, body: 'Falta telefono' }

  const norm = telefonoRaw.replace(/\D/g, '')

  try {
    const snap = await db.collection('one_usuarios')
      .where('telefonoVerificado', '==', true)
      .limit(50)
      .get()

    const ocupado = snap.docs.some(d => {
      const t = (d.data().telefono ?? '').replace(/\D/g, '')
      return norm === t || `51${t}` === norm || t === `51${norm}`
    })

    return {
      statusCode: 200,
      headers: { ...cors, 'Content-Type': 'application/json' },
      body: JSON.stringify({ disponible: !ocupado }),
    }
  } catch (e) {
    console.error('[checkPhone] Firestore error:', e?.message ?? e)
    return {
      statusCode: 200,
      headers: { ...cors, 'Content-Type': 'application/json' },
      body: JSON.stringify({ disponible: true }),
    }
  }
}

// ─── Conversaciones (chats.js) ───────────────────────────────────────────────

const Chats = require('./chats')
const JSON_CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Authorization,Content-Type', 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }
const json = (statusCode, cuerpo) => ({ statusCode, headers: JSON_CORS, body: JSON.stringify(cuerpo) })
const enviarWa = (de, texto) => Chats.enviarTexto(de, texto, { simulado: esSimulado() })

/** Igual que esAdminVerificado() en firestore.rules. */
const esAdmin = t => t?.email_verified === true && t.email === 'tunaywasi@gmail.com'

async function soloAdmin(event, hacer) {
  const db = getDb()
  const idToken = (event.headers?.authorization ?? event.headers?.Authorization ?? '').replace(/^Bearer\s+/i, '')
  const token = idToken && await admin.auth(firebaseApp).verifyIdToken(idToken).catch(() => null)
  if (!token) return json(401, { ok: false, error: 'sin_sesion' })
  if (!esAdmin(token)) return json(403, { ok: false, error: 'no_autorizado' })
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return json(400, { ok: false, error: 'pedido_invalido' }) }
  try { return json(200, await hacer(db, body ?? {})) } catch (e) {
    console.error('[chats]', e?.message ?? e)
    return json(500, { ok: false, error: 'interno' })
  }
}

// POST /wa/responder · Body: { chatId, texto } · solo el admin
exports.responder = event => soloAdmin(event, (db, b) => Chats.responder(db, enviarWa, b))

// POST /wa/avisar-aprobado · Body: { uid, consultar? } · solo el admin
exports.avisarAprobado = event => soloAdmin(event, (db, b) => Chats.avisarAprobado(db, enviarWa, b))

// POST /wa/avisar-admin · lo llama Wasi, firmado con WHATSAPP_APP_SECRET. Body: { aviso: { tipo, chatId, nombre }, at }
exports.avisarAdmin = async (event) => {
  const crudo = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : (event.body || '')
  if (!process.env.WHATSAPP_APP_SECRET || !verificarFirma(crudo, event.headers?.['x-hub-signature-256'])) return json(403, { ok: false, error: 'firma' })
  let b
  try { b = JSON.parse(crudo) } catch { return json(400, { ok: false, error: 'pedido_invalido' }) }
  if (!b?.aviso || !(Math.abs(Date.now() - b.at) < 5 * 60 * 1000)) return json(400, { ok: false, error: 'pedido_invalido' })
  const db = getDb()
  const push = async (tokens, datos) => {
    const r = await admin.messaging(firebaseApp).sendEachForMulticast({ tokens, data: datos, webpush: { headers: { Urgency: 'high', TTL: '86400' } } })
    return tokens.filter((_, i) => ['messaging/registration-token-not-registered', 'messaging/invalid-registration-token'].includes(r.responses[i].error?.code))
  }
  const correo = async ({ titulo, cuerpo, url }) => {
    if (esSimulado()) return
    const { SESv2Client, SendEmailCommand } = require('@aws-sdk/client-sesv2')   // viene con Node 22 en Lambda
    const para = 'tunaywasi@gmail.com'
    const C = d => ({ Data: d, Charset: 'UTF-8' })
    await new SESv2Client({}).send(new SendEmailCommand({
      FromEmailAddress: `Wasi <${para}>`, Destination: { ToAddresses: [para] },
      Content: { Simple: { Subject: C(titulo), Body: { Text: C(`${titulo}.\n\n${cuerpo.replace('Toca para', 'Entra para')}\n${url}\n`) } } },
    }))
  }
  try { return json(200, await Chats.avisarAdmin(db, { push, correo }, b.aviso, process.env.ADMIN_URL)) } catch (e) {
    console.error('[chats] aviso', e?.message ?? e)
    return json(500, { ok: false, error: 'interno' })
  }
}

'use strict'

// Lambda avisarPedido: guarda en one_notificaciones los avisos de la campana cuando cambia un pedido.
//
// La web la llama justo después de cada cambio (pedido creado, pago verificado o rechazado,
// despacho, recepción, reclamo, cancelación, pago liberado). Así el aviso llega al momento:
// las campanas leen one_notificaciones con onSnapshot.
//
// Reglas:
// - Pide la sesión de Firebase de quien hizo el cambio (Authorization: Bearer <ID token>).
// - Body: { evento, pedidoId, caficultorId?, pagoId?, mensajeId? }. El texto del aviso lo arma la Lambda con
//   el pedido que lee de Firestore; si el pedido no está en el estado del evento, no avisa (409).
// - Solo puede pedir el aviso quien pudo hacer el cambio (comprador, caficultor del pedido o admin).
// - 'acceso_aprobado' lleva { evento, uid } en vez de pedidoId y solo lo pide el admin.
// - Repetir la llamada no duplica avisos (id fijo por evento y destinatario).
// - Push al celular (FCM) con PUSH_ACTIVO=true, a los tokens de one_usuarios.fcmTokens (ver push.js).
//   La app guarda su token con la Lambda tokenPush (POST /avisos/token).
// - 'calificacion_creada' (comprador, web y app) no avisa: recalcula el puntaje del caficultor
//   calificado (puntaje.js), que el comprador no puede escribir por las reglas.

const { initializeApp, cert, getApps } = require('firebase-admin/app')
const { getAuth } = require('firebase-admin/auth')
const { getFirestore } = require('firebase-admin/firestore')
const A = require('./avisos')
const P = require('./puntaje')
const Push = require('./push')
const Inv = require('./invitarApp')

function app() {
  if (getApps().length) return getApps()[0]
  const sa = process.env.GOOGLE_SERVICE_ACCOUNT
  // Sin cuenta de servicio solo sirve contra emuladores (FIRESTORE_EMULATOR_HOST).
  if (!sa) return initializeApp({ projectId: process.env.FIREBASE_PROJECT_ID })
  return initializeApp({ credential: cert(JSON.parse(sa)), projectId: process.env.FIREBASE_PROJECT_ID })
}

function base() {
  // QA (alpaso-app) usa '(default)'; prod (tunay-wasi) solo tiene la base 'default'
  const nombre = process.env.FIRESTORE_DATABASE || '(default)'
  return nombre === '(default)' ? getFirestore(app()) : getFirestore(app(), nombre)
}

// ALLOWED_ORIGIN: uno o varios orígenes separados por coma (ej. https://alpaso-mvp.web.app).
function corsHeaders(origin) {
  const permitidos = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)
  const allowOrigin = permitidos.includes(origin) ? origin : (permitidos[0] || '')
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

async function enviarPush(db, avisos) {
  if (process.env.PUSH_ACTIVO !== 'true' || !avisos.length) return
  const { getMessaging } = require('firebase-admin/messaging')
  const { FieldValue } = require('firebase-admin/firestore')
  for (const a of avisos) {
    try {
      const ref = db.collection('one_usuarios').doc(a.data.destinatarioId)
      const tokens = Push.tokensDe((await ref.get()).data())
      if (!tokens.length) continue
      const res = await getMessaging(app()).sendEachForMulticast(Push.mensajePush(a, tokens))
      const muertos = Push.tokensMuertos(tokens, res)
      if (muertos.length) await ref.update({ fcmTokens: FieldValue.arrayRemove(...muertos) })
      console.log('Push', a.id, `${res.successCount}/${tokens.length}`, muertos.length ? `(${muertos.length} borrados)` : '')
    } catch (err) {
      console.warn('Push no enviado:', a.data.destinatarioId, err.message)
    }
  }
}

/** Sesión de Firebase del header Authorization; null si falta o no vale. */
async function sesionDe(event) {
  const authHeader = event.headers?.authorization || event.headers?.Authorization || ''
  const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : ''
  if (!idToken) return null
  try {
    return await getAuth(app()).verifyIdToken(idToken)
  } catch (err) {
    console.error('Token inválido:', err.code || err.message)
    return null
  }
}

// Lambda tokenPush: la app guarda (o quita) el token FCM de este teléfono en one_usuarios/{uid}.fcmTokens.
// Body: { token, quitar? }. Solo el propio usuario, y solo si su perfil existe.
module.exports.tokenPush = async (event) => {
  const origin  = event.headers?.origin || event.headers?.Origin || ''
  const headers = corsHeaders(origin)
  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }

  const token = await sesionDe(event)
  if (!token) return respuesta(401, headers, { ok: false, error: 'Falta la sesión' })

  let body
  try { body = JSON.parse(event.body || '{}') } catch { return respuesta(400, headers, { ok: false, error: 'Body inválido' }) }
  const quitar = body.quitar === true
  if (!Push.tokenValido(body.token)) return respuesta(400, headers, { ok: false, error: 'Token inválido' })

  try {
    const db = base()
    const ref = db.collection('one_usuarios').doc(token.uid)
    const encontrado = await db.runTransaction(async (tx) => {
      const snap = await tx.get(ref)
      if (!snap.exists) return false
      tx.update(ref, { fcmTokens: Push.tokensActualizados(snap.data().fcmTokens, body.token, quitar) })
      return true
    })
    if (!encontrado) return respuesta(404, headers, { ok: false, error: 'Perfil no encontrado' })
    return respuesta(200, headers, { ok: true })
  } catch (err) {
    console.error('Error guardando token:', err)
    return respuesta(500, headers, { ok: false, error: 'No se pudo guardar el token' })
  }
}

// Lambda invitarApp: el caficultor aprobado pide la app Android para el correo de su celular (ver invitarApp.js).
// Body: { correo }. Responde { ok, correo, enlace } o { ok: false, error }.
module.exports.invitarApp = async (event) => {
  const headers = corsHeaders(event.headers?.origin || event.headers?.Origin || '')
  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }

  const token = await sesionDe(event)
  if (!token) return respuesta(401, headers, { ok: false, error: 'sin_sesion' })
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return respuesta(400, headers, { ok: false, error: 'pedido_invalido' }) }
  const appId = process.env.FIREBASE_ANDROID_APP_ID
  if (!appId) return respuesta(503, headers, { ok: false, error: 'no_disponible' })

  try {
    const r = await Inv.invitar({
      db: base(), uid: token.uid, correo: body?.correo,
      enviar: async correo => Inv.invitarEnFirebase({ appId, correo, accessToken: (await app().options.credential.getAccessToken()).access_token }),
    })
    return respuesta(200, headers, { ok: true, ...r })
  } catch (err) {
    if (err instanceof Inv.Rechazo) return respuesta(err.statusCode, headers, { ok: false, error: err.codigo })
    console.error('Invitación a la app no enviada:', token.uid, err.message)
    return respuesta(502, headers, { ok: false, error: 'no_enviada' })
  }
}

/** El admin aprobó el acceso de `uid` (one_accesos): aviso y push. Lo pide el admin, no hay pedido de por medio. */
async function avisarAcceso(token, uid, headers) {
  if (!A.esAdminToken(token)) return respuesta(403, headers, { ok: false, error: 'No autorizado' })
  if (typeof uid !== 'string' || !uid || uid.includes('/')) return respuesta(400, headers, { ok: false, error: 'uid es requerido' })
  try {
    const db = base()
    const acceso = await db.collection('one_accesos').doc(uid).get()
    if (!acceso.exists || acceso.get('estado') !== 'APROBADO') return respuesta(409, headers, { ok: false, error: 'El acceso no está aprobado' })
    const avisos = [A.avisoAcceso(uid, acceso.get('cambioId'))]
    const nuevos = await A.guardarAvisos(db, avisos)
    if (nuevos) await enviarPush(db, avisos)
    return respuesta(200, headers, { ok: true, nuevos })
  } catch (err) {
    console.error('Error avisando el acceso:', err)
    return respuesta(500, headers, { ok: false, error: 'No se pudo guardar el aviso' })
  }
}

module.exports.avisarPedido = async (event) => {
  const origin  = event.headers?.origin || event.headers?.Origin || ''
  const headers = corsHeaders(origin)
  const method = event.requestContext?.http?.method || event.httpMethod || ''
  if (method === 'OPTIONS') return { statusCode: 204, headers, body: '' }

  // 1. Sesión
  const token = await sesionDe(event)
  if (!token) return respuesta(401, headers, { ok: false, error: 'Falta la sesión' })

  // 2. Datos
  let body
  try { body = JSON.parse(event.body || '{}') } catch { return respuesta(400, headers, { ok: false, error: 'Body inválido' }) }
  const { evento, pedidoId, caficultorId, pagoId, mensajeId } = body
  if (evento === 'acceso_aprobado') return avisarAcceso(token, body.uid, headers)
  if (typeof evento !== 'string' || typeof pedidoId !== 'string' || !pedidoId || pedidoId.includes('/')) {
    return respuesta(400, headers, { ok: false, error: 'evento y pedidoId son requeridos' })
  }
  if (!A.EVENTOS.includes(evento) || evento === 'pedido_vencido' || evento === 'conformidad_automatica') {
    return respuesta(400, headers, { ok: false, error: 'Evento desconocido' })
  }

  try {
    const db = base()
    const snap = await db.collection('one_pedidos').doc(pedidoId).get()
    if (!snap.exists) return respuesta(404, headers, { ok: false, error: 'Pedido no encontrado' })
    const pedido = snap.data()
    const esAdmin = A.esAdminToken(token)
    if (!A.puedePedir(evento, pedido, token.uid, esAdmin)) return respuesta(403, headers, { ok: false, error: 'No autorizado' })

    if (evento === 'calificacion_creada') {
      if (pedido.calificado !== true || typeof pedido.calificacionId !== 'string' || !pedido.calificacionId || pedido.calificacionId.includes('/')) {
        return respuesta(409, headers, { ok: false, error: 'El pedido no está calificado' })
      }
      const cal = await db.collection('one_calificaciones_caficultor').doc(pedido.calificacionId).get()
      if (!cal.exists || !P.calificacionValida(cal.id, cal.data(), pedido)) {
        return respuesta(409, headers, { ok: false, error: 'La calificación no corresponde al pedido' })
      }
      const puntaje = await P.recalcularPuntaje(db, cal.data().caficultorId)
      console.log('Puntaje', pedidoId, cal.data().caficultorId, puntaje)
      return respuesta(200, headers, { ok: true, nuevos: 0, puntaje })
    }

    let pago
    if (evento === 'pago_liberado') {
      if (typeof pagoId !== 'string' || !pagoId || pagoId.includes('/')) return respuesta(400, headers, { ok: false, error: 'pagoId es requerido' })
      const ps = await db.collection('one_pagos_caficultor').doc(pagoId).get()
      pago = ps.exists ? ps.data() : null
    }
    let mensaje
    if (evento === 'mensaje_nuevo') {
      if (typeof mensajeId !== 'string' || !mensajeId || mensajeId.includes('/')) return respuesta(400, headers, { ok: false, error: 'mensajeId es requerido' })
      const ms = await db.collection('one_mensajes').doc(mensajeId).get()
      if (!ms.exists) return respuesta(404, headers, { ok: false, error: 'Mensaje no encontrado' })
      mensaje = { ...ms.data(), id: ms.id }
      if (mensaje.autorId !== token.uid) return respuesta(403, headers, { ok: false, error: 'No autorizado' })
    }
    // Un caficultor solo avisa de su propio despacho.
    const cafDespacho = evento === 'despachado' ? (esAdmin ? caficultorId : token.uid) : undefined

    const avisos = A.avisosDe({ evento, pedidoId, pedido, caficultorId: cafDespacho, pago, mensaje })
    const nuevos = await A.guardarAvisos(db, avisos)
    if (nuevos) await enviarPush(db, avisos)
    console.log('Avisos', evento, pedidoId, `${nuevos}/${avisos.length}`)
    return respuesta(200, headers, { ok: true, nuevos })
  } catch (err) {
    if (err instanceof A.Rechazo) return respuesta(err.statusCode, headers, { ok: false, error: err.message })
    console.error('Error guardando avisos:', err)
    return respuesta(500, headers, { ok: false, error: 'No se pudieron guardar los avisos' })
  }
}

// Solo para las pruebas.
module.exports._app = app

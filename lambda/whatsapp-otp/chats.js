'use strict'

// Conversaciones de WhatsApp atendidas por una persona, desde Admin → WhatsApp.
//
// Wasi (tunay-wasi-mvp/backend, src/chats.ts) guarda cada mensaje en one_wa_chats/{id}/wa_mensajes y se calla
// mientras el chat no está en 'wasi'. Aquí se envía lo que escribe el admin, desde el mismo número.
// Meta solo deja escribir texto libre durante las 24 h siguientes al último mensaje de la persona.

const CHATS = 'one_wa_chats'
const MENSAJES = 'wa_mensajes'
const AVISOS = 'one_wa_config'
const MAX_TEXTO = 1000
/** 24 h menos un margen: entre que se revisa y llega a Meta pasa un momento. */
const VENTANA_CHAT_MS = 24 * 3600 * 1000 - 5 * 60 * 1000

const ms = t => (t?.toMillis ? t.toMillis() : t instanceof Date ? t.getTime() : 0)
const aTiempo = (ultimo, ahora) => ms(ultimo) > 0 && ahora - ms(ultimo) < VENTANA_CHAT_MS
/** Los identificadores de Meta pueden traer «/», que no sirve en un id de Firestore. */
const idMensaje = wamid => String(wamid).replace(/\//g, '_')

/** Un número va en `to`; quien usa nombre de usuario llega con otro identificador y va en `recipient`. */
const destino = de => (/^\d+$/.test(de) ? { to: de } : { recipient: de })

/** Envía texto libre. No lanza: { ok, id } o { ok: false, codigo }. En QA no sale nada. */
async function enviarTexto(de, texto, { env = process.env, fetchFn = fetch, simulado = false } = {}) {
  if (simulado) return { ok: true, id: `sim-${Date.now()}-${Math.random().toString(36).slice(2, 8)}` }
  try {
    const res = await fetchFn(`https://graph.facebook.com/v19.0/${env.WHATSAPP_PHONE_ID}/messages`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${env.WHATSAPP_API_TOKEN}` },
      body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', ...destino(de), type: 'text', text: { body: texto } }),
      signal: AbortSignal.timeout(8000),
    })
    const json = await res.json().catch(() => ({}))
    const id = json.messages?.[0]?.id
    if (res.ok && id) return { ok: true, id }
    console.error('[chats] Meta no aceptó el mensaje', res.status, json.error?.code)
    return { ok: false, codigo: json.error?.code ?? res.status }
  } catch (e) {
    console.error('[chats] no se pudo enviar', e.message)
    return { ok: false, codigo: 0 }
  }
}

async function anotarEnviado(db, chatId, id, texto, datos, ahora) {
  const at = new Date(ahora)
  const ref = db.collection(CHATS).doc(chatId)
  const lote = db.batch()
  lote.set(ref, { ...datos, ultimoTexto: texto.slice(0, 140), ultimoDe: 't', ultimoAt: at }, { merge: true })
  lote.set(ref.collection(MENSAJES).doc(idMensaje(id)), { q: 't', texto, at })
  await lote.commit()
}

/** El mensaje ya salió: si no se puede guardar no se responde error, para que no lo envíen otra vez. */
const guardado = promesa => promesa.then(() => true, e => { console.error('[chats] enviado pero no guardado', e.message); return false })

/** El admin responde en un chat que tomó. */
async function responder(db, enviar, { chatId, texto }, ahora = Date.now()) {
  const limpio = typeof texto === 'string' ? texto.trim() : ''
  if (typeof chatId !== 'string' || !/^[\w.-]{1,128}$/.test(chatId)) return { ok: false, error: 'chat_invalido' }
  if (!limpio || limpio.length > MAX_TEXTO) return { ok: false, error: 'texto_invalido' }
  const chat = (await db.collection(CHATS).doc(chatId).get()).data()
  if (!chat) return { ok: false, error: 'chat_invalido' }
  if (chat.estado !== 'tu') return { ok: false, error: 'no_atiendes' }
  if (!aTiempo(chat.entranteAt, ahora)) return { ok: false, error: 'fuera_24h' }
  const r = await enviar(chat.de ?? chatId, limpio)
  if (!r.ok) return { ok: false, error: r.codigo === 131047 ? 'fuera_24h' : 'no_enviado' }
  return { ok: true, guardado: await guardado(anotarEnviado(db, chatId, r.id, limpio, {}, ahora)) }
}

const APROBADO = {
  seller: 'Ya puedes completar tu finca y publicar tu primer lote: https://tunaywasi.com/login\n\n¿Tienes Android? También puedes probar nuestra app. Entra y escribe el correo de Google de tu celular: https://tunaywasi.com/probar-app',
  comprador: 'Ya puedes comprar tu café: https://tunaywasi.com/login',
}
const textoAprobado = (nombre, rol) =>
  `Hola${nombre ? `, ${String(nombre).trim().split(/\s+/)[0]}` : ''}. Aprobamos tu registro en Tunay Wasi. ${rol === 'seller' ? APROBADO.seller : APROBADO.comprador}`

/**
 * Avisa por WhatsApp que se aprobó el registro. Con `consultar` solo dice si se puede.
 * Vale el celular que la persona confirmó al ingresar; su último mensaje es ese ingreso o lo que le escribió a Wasi.
 */
async function avisarAprobado(db, enviar, { uid, consultar }, ahora = Date.now()) {
  if (typeof uid !== 'string' || !uid || uid.includes('/')) return { ok: false, error: 'uid_invalido' }
  const acceso = (await db.collection('one_accesos').doc(uid).get()).data()
  if (acceso?.estado !== 'APROBADO') return { ok: false, error: 'no_aprobado' }
  const tels = (await db.collection('one_wa_telefonos').where('uid', '==', uid).limit(5).get()).docs
    .sort((a, b) => ms(b.data().updatedAt) - ms(a.data().updatedAt))
  if (!tels.length) return { ok: true, puede: false, motivo: 'sin_whatsapp' }
  const tel = tels[0].id
  const chat = (await db.collection(CHATS).doc(tel).get()).data()
  if (!aTiempo(tels[0].data().updatedAt, ahora) && !aTiempo(chat?.entranteAt, ahora)) return { ok: true, puede: false, motivo: 'fuera_24h' }
  if (consultar) return { ok: true, puede: true }
  const texto = textoAprobado(acceso.nombre, acceso.rol)
  const r = await enviar(tel, texto)
  if (!r.ok) return { ok: false, error: 'no_enviado' }
  const entranteAt = new Date(Math.max(ms(tels[0].data().updatedAt), ms(chat?.entranteAt)))
  await guardado(anotarEnviado(db, tel, r.id, texto, {
    de: tel, uid, nombre: acceso.nombre ?? '', rol: acceso.rol === 'seller' ? 'Caficultor' : 'Comprador', entranteAt,
    estado: chat?.estado ?? 'wasi',
  }, ahora))
  return { ok: true, puede: true, enviado: true }
}

/** Lo que dice el aviso al admin. 'pide': quiere una persona · 'mensaje': respondió en un chat que atiende el admin. */
function textoAviso(tipo, nombre) {
  const quien = String(nombre || '').trim().slice(0, 60) || 'Alguien'
  return tipo === 'pide'
    ? { titulo: `${quien} quiere hablar con una persona`, cuerpo: 'Wasi dejó de responder en ese chat. Toca para atenderlo.' }
    : { titulo: `${quien} te respondió por WhatsApp`, cuerpo: 'Toca para ver el mensaje.' }
}

/**
 * Avisa al admin en los dispositivos que activó y por correo. El correo solo cuando alguien pide una persona.
 * `push(tokens, datos)` devuelve los tokens que ya no sirven. Un aviso que falla no detiene al otro.
 */
async function avisarAdmin(db, { push, correo }, { tipo, chatId, nombre }, url) {
  if (!['pide', 'mensaje'].includes(tipo) || typeof chatId !== 'string') return { ok: false, error: 'aviso_invalido' }
  const ref = db.collection(AVISOS).doc('avisos')
  const c = (await ref.get()).data() ?? {}
  const tokens = Array.isArray(c.tokens) ? c.tokens : []
  const t = { ...textoAviso(tipo, nombre), url: `${url}?tab=whatsapp&chat=${encodeURIComponent(chatId)}`, chat: chatId }
  const fallo = via => e => { console.error(`[chats] aviso por ${via} no enviado:`, e.name, e.message); return null }
  const [muertos, enviado] = await Promise.all([
    tokens.length ? push(tokens, t).catch(fallo('notificación')) : null,
    tipo === 'pide' && c.correo !== false ? correo(t).then(() => true, fallo('correo')) : null,
  ])
  if (muertos?.length) {
    await db.runTransaction(async tx => {
      const actuales = (await tx.get(ref)).data()?.tokens ?? []
      tx.set(ref, { tokens: actuales.filter(x => !muertos.includes(x)) }, { merge: true })
    }).catch(fallo('limpieza'))
  }
  return { ok: true, notificacion: tokens.length > 0 && muertos !== null, correo: enviado === true }
}

module.exports = { enviarTexto, responder, avisarAprobado, avisarAdmin, textoAprobado, textoAviso, idMensaje, VENTANA_CHAT_MS }

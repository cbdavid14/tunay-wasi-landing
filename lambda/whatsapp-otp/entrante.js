'use strict'

// Ingreso por WhatsApp sin costo ("entrante"): la persona nos envía el código desde su celular.
//
//   POST /wa/init-login   crea la sesión y devuelve { codigo, secreto } a la pantalla que lo pidió
//   Meta → /wa/callback   llega "CAFE-…" firmado; si el remitente es el número esperado, se confirma
//   POST /wa/estado-login la pantalla pregunta con su secreto y recibe el ingreso una sola vez
//
// El código se ve y viaja por WhatsApp, así que no basta para entrar: el ingreso se entrega solo a quien
// tiene el secreto. Nunca se responde por WhatsApp: el resultado se muestra en la pantalla.
// Las colecciones one_wa_* no tienen reglas propias: nadie las lee ni escribe desde la web o la app.

const crypto = require('node:crypto')

const VIGENCIA_MS = 3 * 60 * 1000
const VENTANA_MS = 10 * 60 * 1000
const MAX_POR_VENTANA = 8
const SESIONES = 'one_wa_sesiones'
const LIMITES = 'one_wa_limites'
const TELEFONOS = 'one_wa_telefonos'
const CODIGO = /^CAFE-[0-9A-F]{8}$/

const hash = s => crypto.createHash('sha256').update(String(s)).digest('hex')

/** Celular peruano como 51 + 9 dígitos, o null. */
function normalizar(raw) {
  const d = String(raw ?? '').replace(/\D/g, '')
  const local = d.length === 11 && d.startsWith('51') ? d.slice(2) : d
  return /^9\d{8}$/.test(local) ? `51${local}` : null
}
/** El celular se guardó con y sin 51, y con espacios o +, según la pantalla. */
const variantes = tel => {
  const l = tel.slice(2)
  return [l, tel, `+${tel}`, `+51 ${l}`, `${l.slice(0, 3)} ${l.slice(3, 6)} ${l.slice(6)}`]
}

/**
 * QA no tiene número de WhatsApp propio (el de Meta es de producción): el mensaje se simula con un botón.
 * Solo con celulares de prueba (900 000 xxx), para que nadie entre a la cuenta de otra persona, y nunca
 * en el proyecto de producción aunque alguien ponga la variable ahí.
 */
const esSimulado = (env = process.env) => env.WA_SIMULADO === '1' && env.FIREBASE_PROJECT_ID === 'alpaso-app'
const esDePrueba = raw => /^51900000\d{3}$/.test(normalizar(raw) ?? '')

/** 'enviado' solo si el admin lo eligió; sin documento o si no se puede leer vale el modo sin costo. */
async function leerModo(db) {
  if (esSimulado()) return 'entrante'   // QA nunca envía desde el número real
  try {
    const d = (await db.collection('configurations').doc('features').get()).data()
    return d?.ingresoWhatsapp === 'enviado' ? 'enviado' : 'entrante'
  } catch (e) {
    console.error('[WA] no se pudo leer el modo', e.message)
    return 'entrante'
  }
}

async function crearSesion(db, telefonoRaw, ahora = Date.now()) {
  const telefono = normalizar(telefonoRaw)
  if (!telefono) return { ok: false, error: 'telefono_invalido' }
  const codigo = 'CAFE-' + crypto.randomBytes(4).toString('hex').toUpperCase()
  const secreto = crypto.randomBytes(32).toString('hex')
  const limite = db.collection(LIMITES).doc(telefono)
  const paso = await db.runTransaction(async tx => {
    const l = (await tx.get(limite)).data()
    const vigente = l && ahora - l.desde < VENTANA_MS
    if (vigente && l.n >= MAX_POR_VENTANA) return false
    tx.set(limite, vigente ? { desde: l.desde, n: l.n + 1 } : { desde: ahora, n: 1 })
    tx.create(db.collection(SESIONES).doc(codigo), {
      telefono, secretoHash: hash(secreto), estado: 'ESPERA', expira: ahora + VIGENCIA_MS,
      // Para la política TTL de Firestore: las sesiones viejas se borran solas
      borrarEn: new Date(ahora + 24 * 3600 * 1000),
    })
    return true
  })
  if (!paso) return { ok: false, error: 'muchos_intentos' }
  return { ok: true, modo: 'entrante', codigo, secreto, expiraEnSeg: VIGENCIA_MS / 1000 }
}

/** Mensaje firmado por Meta. Devuelve qué pasó (para el log y las pruebas). */
async function recibirCodigo(db, codigo, remitente, ahora = Date.now()) {
  if (!CODIGO.test(codigo)) return 'ignorado'
  const ref = db.collection(SESIONES).doc(codigo)
  return db.runTransaction(async tx => {
    const s = (await tx.get(ref)).data()
    if (!s) return 'desconocido'
    if (s.estado !== 'ESPERA' && s.estado !== 'OTRO_NUMERO') return 'repetido'
    if (ahora > s.expira) return 'vencido'
    if (String(remitente).replace(/\D/g, '') !== s.telefono) {
      tx.update(ref, { estado: 'OTRO_NUMERO' })
      return 'otro_numero'
    }
    tx.update(ref, { estado: 'CONFIRMADO' })
    return 'confirmado'
  })
}

/**
 * Cuenta de un celular ya comprobado. Primero la que quedó ligada en un ingreso anterior (esa colección
 * solo la escribe esta Lambda). Si no hay, una cuenta con ese celular que no sea de Google: el dueño de una
 * cuenta puede escribir cualquier celular en su perfil, y entrar a la de otro sería un engaño.
 */
async function cuentaDe(db, telefono) {
  const ligada = (await db.collection(TELEFONOS).doc(telefono).get()).data()?.uid
  if (ligada) {
    const u = await db.collection('one_usuarios').doc(ligada).get()
    if (u.exists) return { uid: ligada, datos: u.data(), nueva: false, ligada: true }
  }
  const docs = (await db.collection('one_usuarios').where('telefono', 'in', variantes(telefono)).limit(10).get()).docs
    .filter(d => !d.data().email)
    .sort((a, b) => (b.data().telefonoVerificado === true) - (a.data().telefonoVerificado === true) || !!b.data().rol - !!a.data().rol)
  if (docs.length) return { uid: docs[0].id, datos: docs[0].data(), nueva: false, ligada: false }
  return { uid: db.collection('one_usuarios').doc().id, datos: {}, nueva: true, ligada: false }
}

/** La pantalla pregunta. `auth`: { crearToken(uid), cerrarSesiones(uid) }. */
async function estadoSesion(db, auth, { codigo, secreto }, ahora = Date.now()) {
  const c = String(codigo ?? '').toUpperCase()
  if (!CODIGO.test(c) || !secreto) return { ok: false, error: 'no_encontrado' }
  const ref = db.collection(SESIONES).doc(c)
  const s = (await ref.get()).data()
  const igual = s && crypto.timingSafeEqual(Buffer.from(s.secretoHash), Buffer.from(hash(secreto)))
  if (!igual) return { ok: false, error: 'no_encontrado' }
  if (s.estado === 'USADO') return { ok: false, error: 'usado' }
  if (s.estado !== 'CONFIRMADO') {
    if (ahora > s.expira) return { ok: false, error: 'expirado' }
    return { ok: true, estado: s.estado === 'OTRO_NUMERO' ? 'otro_numero' : 'espera' }
  }
  // Confirmado a tiempo: hay un margen para recogerlo, no más
  if (ahora > s.expira + VIGENCIA_MS) return { ok: false, error: 'expirado' }
  const mia = await db.runTransaction(async tx => {
    if ((await tx.get(ref)).data()?.estado !== 'CONFIRMADO') return false
    tx.update(ref, { estado: 'USADO' })
    return true
  })
  if (!mia) return { ok: false, error: 'usado' }

  try {
    const { uid, datos, nueva, ligada } = await cuentaDe(db, s.telefono)
    const fecha = new Date(ahora)
    // Otra pestaña que hubiera creado esta cuenta sin comprobar el celular deja de tener sesión
    if (!nueva && !ligada) await auth.cerrarSesiones(uid)
    await db.collection('one_usuarios').doc(uid).set({
      uid, telefono: s.telefono.slice(2), telefonoVerificado: true, updatedAt: fecha,
      ...(nueva ? { creadoEn: fecha } : {}),
    }, { merge: true })
    await db.collection(TELEFONOS).doc(s.telefono).set({ uid, updatedAt: fecha })
    const rol = datos.rol ?? null
    return { ok: true, estado: 'listo', token: await auth.crearToken(uid), rol, esNuevo: !rol }
  } catch (e) {
    // Si algo falla después de marcarlo, se puede volver a pedir
    await ref.update({ estado: 'CONFIRMADO' }).catch(() => {})
    throw e
  }
}

module.exports = { esSimulado, esDePrueba, normalizar, leerModo, crearSesion, recibirCodigo, estadoSesion, cuentaDe, MAX_POR_VENTANA, VIGENCIA_MS }

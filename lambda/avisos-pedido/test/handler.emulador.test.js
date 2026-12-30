'use strict'
// Prueba la Lambda contra emuladores (Firestore + Auth), con sesiones reales del emulador:
//   firebase emulators:exec --only firestore,auth --project demo-avisos "node --test test/"
const test = require('node:test')
const assert = require('node:assert')

const EMU = !!(process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_AUTH_EMULATOR_HOST)
const PROYECTO = process.env.GCLOUD_PROJECT || 'demo-avisos'
process.env.FIREBASE_PROJECT_ID = PROYECTO
process.env.ALLOWED_ORIGIN = 'https://alpaso-mvp.web.app'

test('Lambda avisos-pedido en emulador', { skip: !EMU && 'sin emuladores' }, async (t) => {
  const { avisarPedido, _app } = require('../handler')
  const { getAuth } = require('firebase-admin/auth')
  const { getFirestore } = require('firebase-admin/firestore')
  const app = _app()
  const db = getFirestore(app)
  const auth = getAuth(app)

  async function sesion(uid, email, verificado = true) {
    await auth.createUser({ uid, email, emailVerified: verificado, password: 'clave-prueba-123' }).catch(() => {})
    const r = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password: 'clave-prueba-123', returnSecureToken: true }),
    })
    return (await r.json()).idToken
  }
  const llamar = async (token, body) => {
    const r = await avisarPedido({
      requestContext: { http: { method: 'POST' } },
      headers: { origin: 'https://alpaso-mvp.web.app', authorization: token ? `Bearer ${token}` : '' },
      body: JSON.stringify(body),
    })
    return { status: r.statusCode, ...JSON.parse(r.body || '{}') }
  }
  const avisosDe = async (uid) => (await db.collection('one_notificaciones').where('destinatarioId', '==', uid).get()).docs.map(d => d.data())

  const comp = await sesion('comp', 'comp@prueba.test')
  const caf1 = await sesion('caf1', 'caf1@prueba.test')
  const otro = await sesion('otro', 'otro@prueba.test')
  const admin = await sesion('adm', 'tunaywasi@gmail.com')
  const ref = db.collection('one_pedidos').doc('TW-2026-0001')
  await ref.set({ negocioId: 'comp', negocioNombre: 'Café Prueba', pagoStatus: 'pendiente', logisticaStatus: 'preparando',
    items: [{ caficultorId: 'caf1', productoNombre: 'Caturra', qty: 2 }] })

  assert.strictEqual((await llamar(null, { evento: 'pedido_creado', pedidoId: 'TW-2026-0001' })).status, 401)
  assert.strictEqual((await llamar(otro, { evento: 'pedido_creado', pedidoId: 'TW-2026-0001' })).status, 403)
  let r = await llamar(comp, { evento: 'pedido_creado', pedidoId: 'TW-2026-0001' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 1])
  r = await llamar(comp, { evento: 'pedido_creado', pedidoId: 'TW-2026-0001' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 0], 'repetir no duplica')
  const n1 = await avisosDe('caf1')
  assert.strictEqual(n1.length, 1)
  assert.strictEqual(n1[0].tipo, 'nuevo_pedido')
  assert.strictEqual(typeof n1[0].createdAt, 'string')

  assert.strictEqual((await llamar(comp, { evento: 'pago_verificado', pedidoId: 'TW-2026-0001' })).status, 403, 'el comprador no se verifica el pago')
  assert.strictEqual((await llamar(admin, { evento: 'pago_verificado', pedidoId: 'TW-2026-0001' })).status, 409, 'aún pendiente')
  await ref.update({ pagoStatus: 'verificado' })
  r = await llamar(admin, { evento: 'pago_verificado', pedidoId: 'TW-2026-0001' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 2])

  assert.strictEqual((await llamar(caf1, { evento: 'despachado', pedidoId: 'TW-2026-0001' })).status, 409)
  await ref.update({ logisticaStatus: 'en_agencia', agencia: 'Shalom', codigoAgencia: 'AB12' })
  assert.strictEqual((await llamar(comp, { evento: 'despachado', pedidoId: 'TW-2026-0001' })).status, 403)
  r = await llamar(caf1, { evento: 'despachado', pedidoId: 'TW-2026-0001', caficultorId: 'otro' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 1], 'el caficultor avisa de su propio despacho')
  const enCamino = (await avisosDe('comp')).find(a => a.tipo === 'pedido_en_camino')
  assert.match(enCamino.descripcion, /AB12/)

  await ref.update({ logisticaStatus: 'entregado', recepcionConfirmada: true })
  r = await llamar(comp, { evento: 'recepcion_confirmada', pedidoId: 'TW-2026-0001' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 1])

  await db.collection('one_pagos_caficultor').doc('TW-2026-0001_caf1').set({ caficultorId: 'caf1', pedidoId: 'TW-2026-0001', estado: 'LIBERADO', montoNetoCents: 5655 })
  assert.strictEqual((await llamar(comp, { evento: 'pago_liberado', pedidoId: 'TW-2026-0001', pagoId: 'TW-2026-0001_caf1' })).status, 403)
  r = await llamar(admin, { evento: 'pago_liberado', pedidoId: 'TW-2026-0001', pagoId: 'TW-2026-0001_caf1' })
  assert.deepStrictEqual([r.status, r.nuevos], [200, 1])
  assert.ok((await avisosDe('caf1')).some(a => a.tipo === 'pago_liberado' && /S\/ 56\.55/.test(a.titulo)))

  assert.strictEqual((await llamar(comp, { evento: 'pedido_vencido', pedidoId: 'TW-2026-0001' })).status, 400, 'eventos del job no se piden desde la web')
  assert.strictEqual((await llamar(comp, { evento: 'pedido_creado', pedidoId: 'x/y' })).status, 400)
  assert.deepStrictEqual((await avisosDe('otro')), [])

  // Chat: solo avisa quien escribió el mensaje, y una vez por mensaje
  await db.collection('one_mensajes').doc('msj1').set({ pedidoId: 'TW-2026-0001', caficultorId: 'caf1', autorId: 'comp', texto: '¿Cómo va?' })
  const msj = { evento: 'mensaje_nuevo', pedidoId: 'TW-2026-0001', mensajeId: 'msj1' }
  assert.strictEqual((await llamar(otro, msj)).status, 403)
  assert.strictEqual((await llamar(caf1, msj)).status, 403, 'no lo escribió')
  assert.strictEqual((await llamar(comp, { ...msj, mensajeId: undefined })).status, 400)
  assert.strictEqual((await llamar(comp, { ...msj, mensajeId: 'no-existe' })).status, 404)
  r = await llamar(comp, msj)
  assert.deepStrictEqual([r.status, r.nuevos], [200, 1])
  assert.strictEqual((await llamar(comp, msj)).nuevos, 0, 'repetir no duplica')
  assert.ok((await avisosDe('caf1')).some(a => a.tipo === 'mensaje_pedido' && a.descripcion === '¿Cómo va?'))

  // Acceso aprobado: solo lo pide el admin y solo si la persona está aprobada
  const jefe = await sesion('jefe-acceso', 'tunaywasi@gmail.com')
  const acceso = db.collection('one_accesos').doc('otro')
  await acceso.set({ uid: 'otro', estado: 'PENDIENTE' })
  assert.strictEqual((await llamar(otro, { evento: 'acceso_aprobado', uid: 'otro' })).status, 403)
  assert.strictEqual((await llamar(jefe, { evento: 'acceso_aprobado', uid: 'otro' })).status, 409)
  assert.strictEqual((await llamar(jefe, { evento: 'acceso_aprobado' })).status, 400)
  await acceso.set({ uid: 'otro', estado: 'APROBADO', cambioId: 'c1' })
  assert.strictEqual((await llamar(jefe, { evento: 'acceso_aprobado', uid: 'otro' })).nuevos, 1)
  assert.strictEqual((await llamar(jefe, { evento: 'acceso_aprobado', uid: 'otro' })).nuevos, 0, 'no se repite')
  assert.ok((await avisosDe('otro')).some(x => x.titulo === 'Ya puedes entrar a TunayWasi'))

  // Calificación: el comprador avisa y la Lambda recalcula el puntaje del caficultor
  await db.collection('one_usuarios').doc('caf1').set({ rol: 'seller', nombre: 'Caf 1', caficultor: { region: 'Cusco' } })
  assert.strictEqual((await llamar(comp, { evento: 'calificacion_creada', pedidoId: 'TW-2026-0001' })).status, 409, 'aún sin calificar')
  await db.collection('one_calificaciones_caficultor').doc('cal1').set({ pedidoId: 'TW-2026-0001', caficultorId: 'caf1', negocioId: 'comp', estrellas: 4 })
  await db.collection('one_calificaciones_caficultor').doc('spam').set({ pedidoId: 'TW-2026-0001', caficultorId: 'caf1', negocioId: 'comp', estrellas: 1 })
  await ref.update({ calificado: true, calificacionId: 'cal1' })
  assert.strictEqual((await llamar(otro, { evento: 'calificacion_creada', pedidoId: 'TW-2026-0001' })).status, 403)
  r = await llamar(comp, { evento: 'calificacion_creada', pedidoId: 'TW-2026-0001' })
  assert.deepStrictEqual([r.status, r.puntaje], [200, { scoreConfianza: 4, totalCalificaciones: 1 }])
  const caf = (await db.collection('one_usuarios').doc('caf1').get()).data().caficultor
  assert.deepStrictEqual([caf.scoreConfianza, caf.totalCalificaciones, caf.region], [4, 1, 'Cusco'], 'no borra el resto de caficultor')
})

test('Lambda tokenPush en emulador', { skip: !EMU && 'sin emuladores' }, async () => {
  const { tokenPush, _app } = require('../handler')
  const { getAuth } = require('firebase-admin/auth')
  const { getFirestore } = require('firebase-admin/firestore')
  const app = _app()
  const db = getFirestore(app)
  const auth = getAuth(app)
  await auth.createUser({ uid: 'cafPush', email: 'cafpush@prueba.test', emailVerified: true, password: 'clave-prueba-123' }).catch(() => {})
  const r0 = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key=demo`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'cafpush@prueba.test', password: 'clave-prueba-123', returnSecureToken: true }),
  })
  const sesion = (await r0.json()).idToken
  const llamar = async (token, body) => {
    const r = await tokenPush({
      requestContext: { http: { method: 'POST' } },
      headers: { authorization: token ? `Bearer ${token}` : '' },
      body: JSON.stringify(body),
    })
    return r.statusCode
  }
  const TOK = 'token-fcm-de-prueba-0123456789abcdef'
  assert.strictEqual(await llamar(null, { token: TOK }), 401)
  assert.strictEqual(await llamar(sesion, { token: 'corto' }), 400)
  assert.strictEqual(await llamar(sesion, { token: TOK }), 404, 'sin perfil no guarda')
  const ref = db.collection('one_usuarios').doc('cafPush')
  await ref.set({ rol: 'seller', fcmTokens: ['token-viejo-0123456789abcdef'] })
  assert.strictEqual(await llamar(sesion, { token: TOK }), 200)
  assert.strictEqual(await llamar(sesion, { token: TOK }), 200)
  assert.deepStrictEqual((await ref.get()).data().fcmTokens, ['token-viejo-0123456789abcdef', TOK], 'no repite')
  assert.strictEqual(await llamar(sesion, { token: TOK, quitar: true }), 200)
  assert.deepStrictEqual((await ref.get()).data().fcmTokens, ['token-viejo-0123456789abcdef'])
})

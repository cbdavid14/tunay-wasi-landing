'use strict'
// Contra el emulador de Firestore: FIRESTORE_EMULATOR_HOST=127.0.0.1:8282 node --test test/*.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { normalizar, MAX_POR_VENTANA, VIGENCIA_MS, crearSesion, recibirCodigo, estadoSesion } = require('../entrante')

test('normaliza el celular peruano', () => {
  assert.equal(normalizar('987 654 321'), '51987654321')
  assert.equal(normalizar('+51 987654321'), '51987654321')
  assert.equal(normalizar('812345678'), null)
  assert.equal(normalizar('98765432'), null)
  assert.equal(normalizar(undefined), null)
})

const conEmulador = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador' }
let db
const cerradas = []
const auth = { crearToken: async uid => `token-${uid}`, cerrarSesiones: async uid => { cerradas.push(uid) } }
test.before(() => {
  if (conEmulador.skip) return
  const { initializeApp } = require('firebase-admin/app')
  const { getFirestore } = require('firebase-admin/firestore')
  db = getFirestore(initializeApp({ projectId: `demo-wa-${process.pid}` }))
})
test.after(async () => { await db?.terminate() })
let n = 0
/** Un celular distinto por prueba. */
const celular = () => `9${String(process.pid).padStart(5, '0').slice(-5)}${String(++n).padStart(3, '0')}`

test('camino completo: cuenta nueva, y el segundo ingreso abre la misma', conEmulador, async () => {
  const tel = celular()
  const s = await crearSesion(db, tel)
  assert.equal(s.ok, true)
  assert.deepEqual(await estadoSesion(db, auth, s), { ok: true, estado: 'espera' })
  assert.equal(await recibirCodigo(db, s.codigo, `51${tel}`), 'confirmado')
  const r = await estadoSesion(db, auth, s)
  assert.equal(r.estado, 'listo')
  assert.equal(r.esNuevo, true)
  assert.equal((await estadoSesion(db, auth, s)).error, 'usado')
  assert.equal(await recibirCodigo(db, s.codigo, `51${tel}`), 'repetido')
  const uid = r.token.slice(6)
  await db.collection('one_usuarios').doc(uid).update({ rol: 'seller' })
  const s2 = await crearSesion(db, `+51 ${tel}`)
  await recibirCodigo(db, s2.codigo, `51${tel}`)
  const r2 = await estadoSesion(db, auth, s2)
  assert.deepEqual([r2.token, r2.rol, r2.esNuevo], [r.token, 'seller', false])
})

test('otro número no confirma, y luego el correcto sí', conEmulador, async () => {
  const tel = celular(), s = await crearSesion(db, tel)
  assert.equal(await recibirCodigo(db, s.codigo, '51911111111'), 'otro_numero')
  assert.equal((await estadoSesion(db, auth, s)).estado, 'otro_numero')
  assert.equal(await recibirCodigo(db, s.codigo, `51${tel}`), 'confirmado')
  assert.equal((await estadoSesion(db, auth, s)).estado, 'listo')
})

test('vencido: ni confirma ni entra', conEmulador, async () => {
  const tel = celular(), s = await crearSesion(db, tel), tarde = Date.now() + VIGENCIA_MS + 1000
  assert.equal(await recibirCodigo(db, s.codigo, `51${tel}`, tarde), 'vencido')
  assert.equal((await estadoSesion(db, auth, s, tarde)).error, 'expirado')
})

test('saber el código no basta: sin el secreto no hay ingreso', conEmulador, async () => {
  const tel = celular(), s = await crearSesion(db, tel)
  await recibirCodigo(db, s.codigo, `51${tel}`)
  assert.equal((await estadoSesion(db, auth, { codigo: s.codigo, secreto: 'otro' })).error, 'no_encontrado')
  assert.equal((await estadoSesion(db, auth, { codigo: s.codigo })).error, 'no_encontrado')
})

test('dos pestañas preguntando a la vez: solo una recibe el ingreso', conEmulador, async () => {
  const tel = celular(), s = await crearSesion(db, tel)
  await recibirCodigo(db, s.codigo, `51${tel}`)
  const r = await Promise.all([estadoSesion(db, auth, s), estadoSesion(db, auth, s)])
  assert.equal(r.filter(x => x.estado === 'listo').length, 1)
})

test('no abre la cuenta de Google de quien escribió ese celular, y sí la de WhatsApp', conEmulador, async () => {
  const tel = celular()
  await db.collection('one_usuarios').doc(`g${tel}`).set({ telefono: tel, telefonoVerificado: true, email: 'x@y.pe', rol: 'seller' })
  let s = await crearSesion(db, tel)
  await recibirCodigo(db, s.codigo, `51${tel}`)
  assert.notEqual((await estadoSesion(db, auth, s)).token, `token-g${tel}`)
  const tel2 = celular()
  await db.collection('one_usuarios').doc(`w${tel2}`).set({ telefono: tel2, rol: 'buyer_b2c' })
  s = await crearSesion(db, tel2)
  await recibirCodigo(db, s.codigo, `51${tel2}`)
  assert.equal((await estadoSesion(db, auth, s)).token, `token-w${tel2}`)
  assert.ok(cerradas.includes(`w${tel2}`))
})

test('límite de intentos por celular', conEmulador, async () => {
  const tel = celular()
  for (let i = 0; i < MAX_POR_VENTANA; i++) assert.equal((await crearSesion(db, tel)).ok, true)
  assert.equal((await crearSesion(db, tel)).error, 'muchos_intentos')
  assert.equal((await crearSesion(db, tel, Date.now() + 11 * 60 * 1000)).ok, true)
})

test('el webhook exige la firma de Meta y en modo entrante no envía nada', conEmulador, async t => {
  process.env.WHATSAPP_APP_SECRET = 'prueba'
  const Module = require('node:module')
  const { FieldValue } = require('firebase-admin/firestore')
  const cargar = Module._load
  // handler.js con la base del emulador en vez de la cuenta de servicio
  Module._load = function (id, ...resto) {
    if (id === 'firebase-admin') return { initializeApp: () => ({}), credential: { cert: () => ({}) }, auth: () => ({ createCustomToken: async u => `token-${u}`, revokeRefreshTokens: async () => {} }), firestore: { FieldValue } }
    if (id === 'firebase-admin/firestore') return { getFirestore: () => db }
    return cargar.call(this, id, ...resto)
  }
  process.env.GOOGLE_SERVICE_ACCOUNT = '{}'
  const fetchReal = globalThis.fetch
  let envios = 0
  globalThis.fetch = async () => { envios++; return { ok: true, json: async () => ({}) } }
  t.after(() => { globalThis.fetch = fetchReal; Module._load = cargar })
  const h = require('../handler')
  const post = body => ({ requestContext: { http: { method: 'POST' } }, headers: {}, body: JSON.stringify(body) })
  const tel = celular()
  const s = JSON.parse((await h.initLogin(post({ telefono: tel }))).body)
  assert.equal(s.modo, 'entrante')
  const aviso = post({ entry: [{ changes: [{ value: { messages: [{ type: 'text', from: `51${tel}`, text: { body: `${s.codigo.toLowerCase()} Quiero ingresar` } }] } }] }] })
  aviso.headers['x-hub-signature-256'] = 'sha256=falsa'
  assert.equal((await h.waCallback(aviso)).statusCode, 403)
  assert.equal(JSON.parse((await h.estadoLogin(post(s))).body).estado, 'espera')
  aviso.headers['x-hub-signature-256'] = 'sha256=' + crypto.createHmac('sha256', 'prueba').update(aviso.body).digest('hex')
  assert.equal((await h.waCallback(aviso)).statusCode, 200)
  const r = JSON.parse((await h.estadoLogin(post(s))).body)
  assert.equal(r.estado, 'listo')
  assert.equal(envios, 0)
  // Con el interruptor en 'enviado' vuelve a mandar el código, como antes
  await db.collection('configurations').doc('features').set({ ingresoWhatsapp: 'enviado' })
  assert.equal(JSON.parse((await h.initLogin(post({ telefono: celular() }))).body).modo, 'enviado')
  assert.equal(envios, 1)
})

'use strict'
// FIRESTORE_EMULATOR_HOST=127.0.0.1:8282 node --test test/chats.test.js
const test = require('node:test')
const assert = require('node:assert/strict')
const crypto = require('node:crypto')
const { enviarTexto, responder, avisarAprobado, avisarAdmin, idMensaje } = require('../chats')

test('enviar: usa to o recipient, no lanza y en QA no llama a Meta', async () => {
  let pedido
  const fetchFn = async (_, o) => { pedido = JSON.parse(o.body); return { ok: true, status: 200, json: async () => ({ messages: [{ id: 'wamid.A/b=' }] }) } }
  assert.deepEqual(await enviarTexto('51900000001', 'hola', { env: {}, fetchFn }), { ok: true, id: 'wamid.A/b=' })
  assert.equal(pedido.to, '51900000001')
  await enviarTexto('PE.1349', 'hola', { env: {}, fetchFn })
  assert.equal(pedido.recipient, 'PE.1349')
  assert.equal(pedido.to, undefined)
  const mal = async () => ({ ok: false, status: 400, json: async () => ({ error: { code: 131047 } }) })
  assert.deepEqual(await enviarTexto('51900000001', 'x', { env: {}, fetchFn: mal }), { ok: false, codigo: 131047 })
  assert.equal((await enviarTexto('1', 'x', { env: {}, fetchFn: async () => { throw new Error('red') } })).ok, false)
  assert.match((await enviarTexto('1', 'x', { simulado: true, fetchFn: () => assert.fail('no debe enviar') })).id, /^sim-/)
  assert.equal(idMensaje('a/b/c'), 'a_b_c')
})

test('las rutas del admin y de Wasi rechazan a cualquiera', async () => {
  const antes = { ...process.env }
  try {
    process.env.WHATSAPP_APP_SECRET = 's'
    const { avisarAdmin: ruta } = require('../handler')
    assert.equal((await ruta({ body: '{}', headers: {} })).statusCode, 403)
    const firma = b => ({ body: b, headers: { 'x-hub-signature-256': 'sha256=' + crypto.createHmac('sha256', 's').update(b).digest('hex') } })
    assert.equal((await ruta({ ...firma('{"a":1}'), body: '{"a":2}' })).statusCode, 403)
    // Firmado pero viejo, o un webhook de Meta (misma firma, otro contenido)
    assert.equal((await ruta(firma(JSON.stringify({ aviso: { tipo: 'pide', chatId: '1' }, at: Date.now() - 3600e3 })))).statusCode, 400)
    assert.equal((await ruta(firma('{"object":"whatsapp_business_account"}'))).statusCode, 400)
  } finally { antes.WHATSAPP_APP_SECRET === undefined ? delete process.env.WHATSAPP_APP_SECRET : process.env.WHATSAPP_APP_SECRET = antes.WHATSAPP_APP_SECRET }
})

const E = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador' }
let db, n = 0
const H = 3600e3, hace = h => new Date(Date.now() - h * H), tel = () => `5190000${String(process.pid % 100).padStart(2, '0')}${String(++n).padStart(2, '0')}`
const enviados = []
const enviar = async (de, texto) => { enviados.push([de, texto]); return { ok: true, id: `w/${enviados.length}` } }
test.before(() => { if (!E.skip) db = require('firebase-admin/firestore').getFirestore(require('firebase-admin/app').initializeApp({ projectId: `demo-chats-${process.pid}` }, 'chats')) })
test.after(async () => { await db?.terminate() })

test('responder: solo si atiendes tú y dentro de 24 h; queda guardado', E, async () => {
  const id = tel(), ref = db.doc(`one_wa_chats/${id}`)
  assert.equal((await responder(db, enviar, { chatId: id, texto: 'x' })).error, 'chat_invalido')
  await ref.set({ de: id, estado: 'pide', entranteAt: hace(1) })
  assert.equal((await responder(db, enviar, { chatId: id, texto: 'x' })).error, 'no_atiendes')
  await ref.update({ estado: 'tu' })
  for (const t of ['', '  ', 'x'.repeat(1001), 5]) assert.equal((await responder(db, enviar, { chatId: id, texto: t })).error, 'texto_invalido')
  assert.equal((await responder(db, enviar, { chatId: '../x', texto: 'x' })).error, 'chat_invalido')
  assert.equal(enviados.length, 0)
  assert.deepEqual(await responder(db, enviar, { chatId: id, texto: ' Hola ' }), { ok: true, guardado: true })
  assert.deepEqual(enviados.at(-1), [id, 'Hola'])
  const m = (await ref.collection('wa_mensajes').get()).docs.map(d => d.data())
  assert.deepEqual([m.length, m[0].q, m[0].texto], [1, 't', 'Hola'])
  assert.equal((await ref.get()).data().ultimoTexto, 'Hola')
  await ref.update({ entranteAt: hace(24) })
  assert.equal((await responder(db, enviar, { chatId: id, texto: 'x' })).error, 'fuera_24h')
  await ref.update({ entranteAt: hace(1) })
  assert.equal((await responder(db, async () => ({ ok: false, codigo: 500 }), { chatId: id, texto: 'x' })).error, 'no_enviado')
  assert.equal((await ref.collection('wa_mensajes').get()).size, 1)
})

test('avisar aprobación: solo aprobados con WhatsApp reciente, y respeta quién atiende', E, async () => {
  const id = tel(), uid = `u${id}`, total = enviados.length
  const pedir = consultar => avisarAprobado(db, enviar, { uid, consultar })
  assert.equal((await pedir()).error, 'no_aprobado')
  await db.doc(`one_accesos/${uid}`).set({ estado: 'PENDIENTE', nombre: 'Rosa Huamán', rol: 'seller' })
  assert.equal((await pedir()).error, 'no_aprobado')
  await db.doc(`one_accesos/${uid}`).update({ estado: 'APROBADO' })
  assert.deepEqual(await pedir(), { ok: true, puede: false, motivo: 'sin_whatsapp' })
  await db.doc(`one_wa_telefonos/${id}`).set({ uid, updatedAt: hace(30) })
  assert.deepEqual(await pedir(), { ok: true, puede: false, motivo: 'fuera_24h' })
  await db.doc(`one_wa_chats/${id}`).set({ de: id, estado: 'pide', entranteAt: hace(2) })
  assert.deepEqual(await pedir(true), { ok: true, puede: true })
  assert.equal(enviados.length, total)
  assert.equal((await pedir()).enviado, true)
  assert.match(enviados.at(-1)[1], /^Hola, Rosa\. Aprobamos tu registro[\s\S]*completar tu finca/)
  const c = (await db.doc(`one_wa_chats/${id}`).get()).data()
  assert.deepEqual([c.estado, c.nombre, Math.round((Date.now() - c.entranteAt.toMillis()) / H)], ['pide', 'Rosa Huamán', 2])
})

test('avisar al admin: dispositivos y correo según lo elegido; quita los que ya no sirven', E, async () => {
  const ref = db.doc('one_wa_config/avisos'); const correos = [], pushes = []
  const via = { push: async (t, d) => { pushes.push([t, d]); return ['malo'] }, correo: async d => { correos.push(d) } }
  const a = { tipo: 'pide', chatId: '519', nombre: 'Rosa' }
  assert.deepEqual(await avisarAdmin(db, via, a, 'https://x/admin'), { ok: true, notificacion: false, correo: true })
  await ref.set({ correo: false, tokens: ['bueno', 'malo'] })
  assert.deepEqual(await avisarAdmin(db, via, a, 'https://x/admin'), { ok: true, notificacion: true, correo: false })
  assert.equal(pushes[0][1].url, 'https://x/admin?tab=whatsapp&chat=519')
  assert.deepEqual((await ref.get()).data().tokens, ['bueno'])
  await ref.set({ correo: true, tokens: ['bueno'] })
  assert.equal((await avisarAdmin(db, via, { ...a, tipo: 'mensaje' }, 'u')).correo, false)
  assert.equal(correos.length, 1)
  const roto = { push: async () => { throw new Error('x') }, correo: via.correo }
  assert.deepEqual(await avisarAdmin(db, roto, a, 'u'), { ok: true, notificacion: false, correo: true })
  assert.equal((await avisarAdmin(db, via, { ...a, tipo: 'otro' }, 'u')).ok, false)
})

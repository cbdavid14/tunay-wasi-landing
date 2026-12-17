'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const Module = require('module')

// baja.js usa node-fetch solo al guardar; en las pruebas se reemplaza por uno falso
const llamadas = []
let respuestaFalsa = { status: 200, ok: true, text: async () => '' }
const origResolve = Module._load
Module._load = function (pedido, ...resto) {
  if (pedido === 'node-fetch') return async (url, opts = {}) => { llamadas.push({ url, ...opts }); return respuestaFalsa }
  return origResolve.call(this, pedido, ...resto)
}
process.env.BAJA_SECRET = 'secreto-de-prueba'
process.env.FIREBASE_PROJECT_ID = 'demo-tunay'
const baja = require('../baja')

const evento = (url) => {
  const q = Object.fromEntries(new URL(url).searchParams)
  return { queryStringParameters: q }
}

test('el enlace lleva el correo normalizado y una firma que valida', () => {
  const url = baja.enlaceBaja('  Ana@Empresa.PE ', 'https://x.test/leads/baja')
  const { e, t } = evento(url).queryStringParameters
  assert.equal(baja._desdeB64url(e), 'ana@empresa.pe')
  assert.ok(baja.firmaValida('ana@empresa.pe', t))
  assert.equal(baja.firmaValida('otra@empresa.pe', t), false)
  assert.equal(baja.firmaValida('ana@empresa.pe', t.slice(0, -1) + 'x'), false)
})

test('sin secreto no hay enlace ni cabeceras', () => {
  assert.equal(baja.enlaceBaja('a@b.pe', 'https://x.test/leads/baja', ''), null)
  assert.deepEqual(baja.cabecerasBaja(null), {})
  const c = baja.cabecerasBaja('https://x.test/leads/baja?e=1&t=2')
  assert.equal(c['List-Unsubscribe'], '<https://x.test/leads/baja?e=1&t=2>')
  assert.equal(c['List-Unsubscribe-Post'], 'List-Unsubscribe=One-Click')
})

test('la baja con firma correcta se guarda en email_bajas', async () => {
  llamadas.length = 0
  const h = baja.crearHandlerBaja(async () => 'tok')
  const res = await h(evento(baja.enlaceBaja('ana@empresa.pe', 'https://x.test/leads/baja')))
  assert.equal(res.statusCode, 200)
  assert.equal(llamadas.length, 1)
  assert.equal(llamadas[0].method, 'PATCH')
  assert.match(llamadas[0].url, /databases\/\(default\)\/documents\/email_bajas\/[0-9a-f]{64}$/)
  assert.equal(JSON.parse(llamadas[0].body).fields.email.stringValue, 'ana@empresa.pe')
})

test('una firma falsa no da de baja a nadie', async () => {
  llamadas.length = 0
  const h = baja.crearHandlerBaja(async () => 'tok')
  const e = Buffer.from('victima@empresa.pe').toString('base64url')
  const res = await h({ queryStringParameters: { e, t: 'inventada' } })
  assert.equal(res.statusCode, 400)
  assert.equal(llamadas.length, 0)
})

test('estado: 404 de Firestore es "no está de baja"; documento existente es "sí"', async () => {
  const h = baja.crearHandlerEstado(async () => 'tok')
  const ev = evento(baja.enlaceBaja('ana@empresa.pe', 'https://x.test/leads/baja'))
  respuestaFalsa = { status: 404, ok: false, text: async () => '' }
  assert.equal(JSON.parse((await h(ev)).body).baja, false)
  respuestaFalsa = { status: 200, ok: true, text: async () => '' }
  assert.equal(JSON.parse((await h(ev)).body).baja, true)
  process.env.FIRESTORE_DATABASE = 'default'
  await h(ev)
  assert.match(llamadas.at(-1).url, /databases\/default\/documents\/email_bajas\//)
})

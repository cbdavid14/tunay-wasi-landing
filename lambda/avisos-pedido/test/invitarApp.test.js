'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { correoLimpio, invitar, invitarEnFirebase } = require('../invitarApp')

function base(datos) {
  const ref = ruta => ({ ruta, update: async d => aplicar(ruta, d) })
  const aplicar = (ruta, d) => { const x = datos[ruta] = { ...datos[ruta] }; for (const [k, v] of Object.entries(d)) { const [a, b] = k.split('.'); if (b) x[a] = { ...x[a], [b]: v }; else x[a] = v } }
  return {
    collection: c => ({ doc: id => ref(`${c}/${id}`) }),
    runTransaction: f => f({ get: async r => ({ data: () => datos[r.ruta] }), set: (r, d) => { datos[r.ruta] = d }, update: (r, d) => aplicar(r.ruta, d) }),
  }
}
const aprobado = () => ({ 'one_usuarios/u': { rol: 'seller' }, 'one_accesos/u': { estado: 'APROBADO' } })
const pedir = (datos, correo = 'Ana@Gmail.com ', enviar = async () => 'https://enlace') => invitar({ db: base(datos), uid: 'u', correo, enviar })

test('invita al caficultor aprobado y deja anotado el envío', async () => {
  const d = aprobado()
  assert.deepEqual(await pedir(d), { correo: 'ana@gmail.com', enlace: 'https://enlace' })
  assert.equal(d['one_usuarios/u'].appAndroid.correo, 'ana@gmail.com')
  assert.ok(d['one_usuarios/u'].appAndroid.enviadaAt)
})
test('no invita a quien espera, a compradores ni a cuentas sin acceso', async () => {
  for (const d of [{ ...aprobado(), 'one_accesos/u': { estado: 'PENDIENTE' } }, { ...aprobado(), 'one_usuarios/u': { rol: 'buyer_b2c' } }, { 'one_usuarios/u': { rol: 'seller' } }])
    await assert.rejects(pedir(d, 'a@b.pe', () => assert.fail('no debe enviar')), { statusCode: 403 })
})
test('máximo 3 correos distintos y 10 envíos por cuenta', async () => {
  const d = aprobado()
  for (const c of ['a@b.pe', 'b@b.pe', 'c@b.pe', 'a@b.pe']) await pedir(d, c)
  await assert.rejects(pedir(d, 'd@b.pe'), { statusCode: 429 })
  for (let i = 0; i < 6; i++) await pedir(d, 'a@b.pe')
  await assert.rejects(pedir(d, 'a@b.pe'), { statusCode: 429 })
})
test('si Firebase falla, el pedido queda pero no figura como enviado', async () => {
  const d = aprobado()
  await assert.rejects(pedir(d, 'a@b.pe', async () => { throw new Error('500') }))
  assert.equal(d['one_usuarios/u'].appAndroid.correo, 'a@b.pe')
  assert.equal(d['one_usuarios/u'].appAndroid.enviadaAt, undefined)
})
test('correos no válidos', () => {
  for (const c of ['', 'ana', 'a b@c.pe', 'a@b', '<x>@b.pe', null, { a: 1 }, 'a'.repeat(120) + '@b.pe']) assert.equal(correoLimpio(c), null)
})
test('usa la última versión de la app configurada', async () => {
  const urls = []
  const r = await invitarEnFirebase({ appId: '1:99:android:ab', correo: 'a@b.pe', accessToken: 't', pedir: async (u, o) => { urls.push([u, o.body]); return { ok: true, json: async () => u.includes(':distribute') ? {} : { releases: [{ name: 'projects/99/apps/1:99:android:ab/releases/r1', testingUri: 'https://t' }] } } } })
  assert.equal(r, 'https://t')
  assert.match(urls[1][0], /\/releases\/r1:distribute$/)
  assert.deepEqual(JSON.parse(urls[1][1]), { testerEmails: ['a@b.pe'] })
  await assert.rejects(invitarEnFirebase({ appId: '1:99:android:ab', correo: 'a@b.pe', accessToken: 't', pedir: async () => ({ ok: true, json: async () => ({}) }) }), { statusCode: 409 })
})

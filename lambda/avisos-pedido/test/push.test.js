'use strict'
// Pruebas sin emulador: tokens del teléfono y mensaje de push.
const test = require('node:test')
const assert = require('node:assert')
const P = require('../push')

const TOK = (n) => `token-de-prueba-${'x'.repeat(20)}-${n}`

test('tokenValido acepta tokens FCM y rechaza basura', () => {
  assert.ok(P.tokenValido(TOK(1)))
  assert.ok(!P.tokenValido(''))
  assert.ok(!P.tokenValido('corto'))
  assert.ok(!P.tokenValido(`${TOK(1)}/otro`))
  assert.ok(!P.tokenValido(`${TOK(1)} con espacio`))
  assert.ok(!P.tokenValido(123))
})

test('agregar no repite, quitar borra y se guardan los últimos 10', () => {
  assert.deepStrictEqual(P.tokensActualizados(undefined, TOK(1)), [TOK(1)])
  assert.deepStrictEqual(P.tokensActualizados([TOK(1), TOK(2)], TOK(1)), [TOK(2), TOK(1)])
  assert.deepStrictEqual(P.tokensActualizados([TOK(1), TOK(2)], TOK(1), true), [TOK(2)])
  const muchos = Array.from({ length: 12 }, (_, i) => TOK(i))
  const r = P.tokensActualizados(muchos, TOK('nuevo'))
  assert.strictEqual(r.length, P.MAX_TOKENS)
  assert.strictEqual(r[r.length - 1], TOK('nuevo'))
})

test('tokensDe junta fcmTokens y el fcmToken viejo', () => {
  assert.deepStrictEqual(P.tokensDe({ fcmTokens: [TOK(1), TOK(2)], fcmToken: TOK(1) }), [TOK(1), TOK(2)])
  assert.deepStrictEqual(P.tokensDe(undefined), [])
})

test('el push es de solo datos, con el id del aviso y alta prioridad', () => {
  const aviso = { id: 'TW-1__pedido_creado__caf1', data: { titulo: 'Nuevo pedido TW-1', descripcion: 'Café Prueba pidió Caturra × 2.', tipo: 'nuevo_pedido', pedidoId: 'TW-1', evento: 'pedido_creado' } }
  const m = P.mensajePush(aviso, [TOK(1)])
  assert.strictEqual(m.notification, undefined)
  assert.deepStrictEqual(m.data, { avisoId: 'TW-1__pedido_creado__caf1', titulo: 'Nuevo pedido TW-1', descripcion: 'Café Prueba pidió Caturra × 2.', tipo: 'nuevo_pedido', pedidoId: 'TW-1', evento: 'pedido_creado' })
  assert.strictEqual(m.android.priority, 'high')
  for (const v of Object.values(m.data)) assert.strictEqual(typeof v, 'string')
})

test('tokensMuertos solo devuelve los que FCM da por borrados', () => {
  const tokens = [TOK(1), TOK(2), TOK(3)]
  const res = { responses: [
    { success: true },
    { success: false, error: { code: 'messaging/registration-token-not-registered' } },
    { success: false, error: { code: 'messaging/internal-error' } },
  ] }
  assert.deepStrictEqual(P.tokensMuertos(tokens, res), [TOK(2)])
})

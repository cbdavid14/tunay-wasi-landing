import test from 'node:test'
import assert from 'node:assert/strict'
import { celularDeChat, chatsDe, errorDeEnvio, nombreDeChat, puedeEscribirle } from '../../src/one/conversacionesBase.ts'

const t = ms => ({ toMillis: () => ms }), H = 3600_000, ya = 1_000_000 * H
const c = (id, estado, hace, mas = {}) => ({ id, estado, ultimoAt: t(ya - hace * H), entranteAt: t(ya - hace * H), ...mas })

test('solo se puede escribir dentro de las 24 horas', () => {
  assert.equal(puedeEscribirle(c('1', 'tu', 23), ya), true)
  assert.equal(puedeEscribirle(c('1', 'tu', 24), ya), false)
  assert.equal(puedeEscribirle({ id: '1', estado: 'tu' }, ya), false)
})
test('quien espera hace más tiempo va primero; el resto, lo más reciente', () => {
  const l = [c('a', 'pide', 1), c('b', 'wasi', 2), c('d', 'pide', 5)]
  assert.deepEqual(chatsDe(l, 'pide').map(x => x.id), ['d', 'a'])
  assert.deepEqual(chatsDe(l, 'todas').map(x => x.id), ['a', 'b', 'd'])
  assert.deepEqual(chatsDe(l, 'tu'), [])
})
test('nombre y celular, también sin cuenta ni número', () => {
  assert.equal(celularDeChat('51900000001'), '900 000 001')
  assert.equal(celularDeChat('34600111222'), '+34600111222')
  assert.equal(celularDeChat('PE.1349'), null)
  assert.equal(nombreDeChat({ id: '51900000001', estado: 'wasi', nombre: ' ' }), '900 000 001')
  assert.equal(nombreDeChat({ id: 'PE.1', estado: 'wasi' }), 'Sin nombre')
})
test('cada error dice qué hacer', () => {
  assert.match(errorDeEnvio('fuera_24h'), /24 horas/)
  assert.match(errorDeEnvio('otro'), /de nuevo/)
  assert.match(errorDeEnvio(), /de nuevo/)
})

// Reparto y comisión de configurations/comisiones (src/one/reparto.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { COMISIONES_BETA, comisionCobradaPct, leerReparto } from '../../src/one/reparto.ts'

const pcts = l => Object.fromEntries(l.map(x => [x.key, x.pct]))

test('en beta el caficultor recibe todo menos el IGV', () => {
  const r = leerReparto(COMISIONES_BETA)
  assert.deepEqual(pcts(r.b2c), { caficultor: 85, igv: 15, plataforma: 0 })
  assert.deepEqual(pcts(r.b2b), { caficultor: 100, plataforma: 0 })
  assert.equal(comisionCobradaPct(COMISIONES_BETA), 0)
})

test('al poner 5 % la barra y el cobro cambian juntos', () => {
  const d = { ...COMISIONES_BETA, commissionRate: 0.05 }, r = leerReparto(d)
  assert.deepEqual(pcts(r.b2c), { caficultor: 79, igv: 15, plataforma: 6 })
  assert.deepEqual(pcts(r.b2b), { caficultor: 94, plataforma: 6 })
  assert.equal(comisionCobradaPct(d), 5.9)
  assert.doesNotMatch(JSON.stringify(r), /beta/i)
})

test('el documento de la tienda anterior no muestra ni cobra el 22 %', () => {
  const viejo = { producerShareFactor: 0.421, b2c: [['caficultor', 42], ['tostador', 15], ['logistica', 6], ['igv', 15], ['plataforma', 22]]
    .map(([key, pct]) => ({ key, pct, label: key, detail: 'x', color: '#c96e4b' })) }
  assert.deepEqual(leerReparto(viejo), leerReparto(COMISIONES_BETA))
  assert.equal(comisionCobradaPct(viejo), null)
})

test('valores mal escritos no cobran de más', () => {
  for (const commissionRate of [5, -1, NaN, '0.05', null]) assert.equal(comisionCobradaPct({ commissionRate }), null)
  const roto = { ...COMISIONES_BETA, b2c: [{ key: 'caficultor', pct: 200 }] }
  assert.deepEqual(pcts(leerReparto(roto).b2c), { caficultor: 85, igv: 15, plataforma: 0 })
})

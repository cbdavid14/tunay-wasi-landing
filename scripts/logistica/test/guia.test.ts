// Correr: npx tsx --test scripts/logistica/test/guia.test.ts
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { enlaceRastreo, leerGuia, pideGuia } from '../../../src/one/guia'

const f = (numero: string, codigo = '', clave = '') => ({ numero, codigo, clave })

test('Shalom: limpia espacios, pasa el código a mayúsculas y guarda la clave aparte', () => {
  assert.deepEqual(leerGuia('shalom', f(' 6647 9331 ', '3kth', '7291')), {
    ok: true,
    datos: { codigoAgencia: '66479331 · 3KTH', guia: { courier: 'shalom', orderNumber: '66479331', orderCode: '3KTH' }, claveRecojo: '7291' },
  })
})
test('Shalom: la clave es opcional y no se guarda vacía', () => {
  const r = leerGuia('shalom', f('66479331', '3KTH'))
  assert.ok(r.ok && !('claveRecojo' in r.datos))
})
test('Shalom: rechaza datos incompletos', () => {
  for (const x of [f('123', '3KTH'), f('66479331', '3K'), f('66479331', '3KTH', '12'), f('6647A331', '3KTH')]) assert.equal(leerGuia('shalom', x).ok, false)
})
test('Olva: acepta el año con 2 o 4 dígitos', () => {
  for (const anio of ['26', '2026']) {
    const r = leerGuia('olva', f('1234567', anio))
    assert.deepEqual(r.ok && r.datos, { codigoAgencia: '1234567-26', guia: { courier: 'olva', trackingNumber: '1234567', emision: '26' } })
  }
  assert.equal(leerGuia('olva', f('1234567', '')).ok, false)
  assert.equal(leerGuia('olva', f('1234567', '1926')).ok, false)
})
test('otras agencias: código libre, sin guía', () => {
  assert.deepEqual(leerGuia('otra', f(' ABC 1 ')), { ok: true, datos: { codigoAgencia: 'ABC 1' } })
  assert.equal(leerGuia('otra', f('  ')).ok, false)
  // Entrega directa y domicilio no llevan clave; las demás agencias, si la escriben
  assert.deepEqual(leerGuia('otra', f('ABC', '', '7291')), { ok: true, datos: { codigoAgencia: 'ABC' } })
  assert.deepEqual(leerGuia('movil_bus', f('ABC', '', '7291'), false), { ok: true, datos: { codigoAgencia: 'ABC' } })
  assert.deepEqual(leerGuia('movil_bus', f('ABC', '', ' ab12 ')), { ok: true, datos: { codigoAgencia: 'ABC', claveRecojo: 'ab12' } })
  for (const c of ['12', '123456789', '12-4']) assert.equal(leerGuia('movil_bus', f('ABC', '', c)).ok, false)
  assert.equal(pideGuia('otra'), false)
  assert.equal(enlaceRastreo('otra'), null)
})

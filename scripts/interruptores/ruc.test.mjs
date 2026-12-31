// Qué se muestra según la respuesta de SUNAT al escribir un RUC.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { respuestaDeSunat } from '../../src/one/rucBase.ts'

const datos = { razonSocial: 'EMPRESA S.A.C.', direccion: 'AV. UNO 1', estado: 'ACTIVO', condicion: 'HABIDO', activo: true, habido: true }

test('activo y habido: completa razón social y dirección', () => {
  const r = respuestaDeSunat({ tipo: 'ok', datos })
  assert.deepEqual([r.estado, r.razonSocial, r.direccion], ['ok', 'EMPRESA S.A.C.', 'AV. UNO 1'])
})
test('de baja o no habido: no deja continuar y dice el motivo', () => {
  const baja = respuestaDeSunat({ tipo: 'ok', datos: { ...datos, estado: 'BAJA DE OFICIO', activo: false } })
  const noHabido = respuestaDeSunat({ tipo: 'ok', datos: { ...datos, condicion: 'NO HABIDO', habido: false } })
  assert.equal(baja.estado, 'error'); assert.match(baja.mensaje, /BAJA DE OFICIO/)
  assert.equal(noHabido.estado, 'error'); assert.match(noHabido.mensaje, /NO HABIDO/)
  assert.equal(baja.razonSocial, undefined)
})
test('no existe: error; sin respuesta: se escribe a mano', () => {
  assert.equal(respuestaDeSunat({ tipo: 'no_existe' }).estado, 'error')
  assert.equal(respuestaDeSunat({ tipo: 'sin_servicio' }).estado, 'manual')
})

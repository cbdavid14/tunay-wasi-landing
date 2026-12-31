// Claves de DNI y RUC, y el registro de las cuentas que ya existían.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { clavesDe, clavesDelPerfil } from '../../src/one/documentosBase.ts'
import { planificar } from '../documentos/indexar.mjs'

test('un RUC 10 reserva también el DNI; un RUC 20 no', () => {
  assert.deepEqual(clavesDe({ ruc: '10456789124' }), ['RUC_10456789124', 'DNI_45678912'])
  assert.deepEqual(clavesDe({ dni: '45678912', ruc: '20601234565' }), ['RUC_20601234565', 'DNI_45678912'])
  assert.deepEqual(clavesDelPerfil({ empresa: {}, caficultor: { dni: '45678912', habilitacionTostado: { ruc: '10456789124' } } }), ['RUC_10456789124', 'DNI_45678912'])
  assert.deepEqual(clavesDelPerfil({}), [])
})
test('entre repetidos se queda la aprobada, o la más antigua', () => {
  const caf = (uid, _creado, x = {}) => ({ uid, rol: 'seller', _creado, caficultor: { dni: '45678912' }, ...x })
  const p = planificar([caf('a', 1), caf('b', 2, { estadoKyc: 'ACTIVO' }), { uid: 'c', _creado: 3, consumidor: { dni: '11112222' } }], new Map([['DNI_B2C_11112222', 'c']]))
  assert.deepEqual(p.crear.map(x => [x.clave, x.uid]), [['DNI_45678912', 'b'], ['DNI_11112222', 'c']])
  assert.deepEqual(p.repetidos, [{ clave: 'DNI_45678912', dueno: 'b', otros: ['a'] }])
  assert.deepEqual(p.viejas, ['DNI_B2C_11112222'])
  assert.deepEqual(planificar([caf('a', 1)], new Map([['DNI_45678912', 'a']])).crear, [])
})

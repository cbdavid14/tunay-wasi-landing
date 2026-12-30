// Cupos reservados: reconocer al invitado por correo o celular (src/one/invitaciones.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { celularPeru, esInvitado } from '../../src/one/invitaciones.ts'

test('celular peruano en cualquier formato', () => {
  for (const v of ['900000001', '+51 900 000 001', '51900000001', 900000001]) assert.equal(celularPeru(v), '900000001')
  for (const v of ['', null, '812345678', '90000000', '+54 900000001']) assert.equal(celularPeru(v), null)
})
test('invitado por correo o celular; dos vacíos no coinciden', () => {
  const i = { correo: 'Uno@x.pe', celular: '900000001' }
  assert.equal(esInvitado({ email: 'uno@X.pe ' }, i), true)
  assert.equal(esInvitado({ telefono: '+51900000001' }, i), true)
  assert.equal(esInvitado({ email: 'otro@x.pe', telefono: '900000002' }, i), false)
  assert.equal(esInvitado({ email: '', telefono: '' }, { correo: '', celular: '' }), false)
  assert.equal(esInvitado(undefined, i), false)
})

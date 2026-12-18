'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { _armarPayload: armar, _clienteCaficultor: cliente, _fechaLima: fechaLima } = require('../handler')

const cafRuc = { nombre: 'Juan Pérez', caficultor: { tipoRegistroCaficultor: 'RUC_PROPIO', ruc: '10456789012', dni: '45678901' } }
const cafDni = { nombre: 'Rosa Quispe', caficultor: { tipoRegistroCaficultor: 'SOLO_DNI', dni: '41234567' } }
const opts = { serie: 'F001', correlativo: 7, fecha: '2026-12-17' }

test('factura la comisión con IGV encima, nunca el total del pedido', () => {
  const p = armar('pago1', { comisionCents: 10000, montoBrutoCents: 200000, pedidoRef: 'ONE-1' }, cafRuc, opts)
  assert.equal(p.tipo_doc, '01')
  assert.deepEqual(p.client, { tipo_doc: '6', num_doc: '10456789012', rzn_social: 'Juan Pérez' })
  assert.equal(p.mto_oper_gravadas, 100)
  assert.equal(p.mto_igv, 18)
  assert.equal(p.mto_imp_venta, 118)
  assert.equal(p.items.length, 1)
  assert.equal(p.items[0].precio_unitario, 118)
  assert.match(p.items[0].descripcion, /Comisión.*ONE-1/)
  assert.equal(p.correlativo, '7')
})

test('caficultor sin RUC propio recibe boleta con su DNI', () => {
  const c = cliente(cafDni)
  assert.equal(c.esFactura, false)
  assert.deepEqual(c.client, { tipo_doc: '1', num_doc: '41234567', rzn_social: 'Rosa Quispe' })
})

test('sin comisión (beta 0%) no arma comprobante', () => {
  assert.throws(() => armar('p', { comisionCents: 0 }, cafRuc, opts), /no tiene comisión/)
})

test('sin RUC ni DNI válido no emite', () => {
  assert.throws(() => cliente({ caficultor: { tipoRegistroCaficultor: 'SOLO_DNI' } }), /ni DNI válido/)
})

test('redondeo de céntimos y fecha de Lima', () => {
  const p = armar('p', { comisionCents: 333 }, cafDni, { ...opts, serie: 'B001' })
  assert.equal(p.mto_oper_gravadas, 3.33)
  assert.equal(p.mto_igv, 0.6)
  assert.equal(p.mto_imp_venta, 3.93)
  assert.equal(fechaLima(new Date('2026-12-18T03:00:00Z')), '2026-12-17')
})

test('con habilitación de tostado aprobada factura a su RUC, aunque el alta fue solo con DNI', () => {
  const hab = (estado) => ({ nombre: 'Rosa Huamán', caficultor: {
    tipoRegistroCaficultor: 'SOLO_DNI', dni: '41234567', tostadoValidationStatus: estado,
    habilitacionTostado: { ruc: '10412345671', razonSocial: 'HUAMAN TORRES ROSA' },
  } })
  const aprobada = cliente(hab('APPROVED'))
  assert.equal(aprobada.esFactura, true)
  assert.deepEqual(aprobada.client, { tipo_doc: '6', num_doc: '10412345671', rzn_social: 'HUAMAN TORRES ROSA' })
  for (const estado of ['PENDING_REVIEW', 'REJECTED']) {
    const r = cliente(hab(estado))
    assert.equal(r.esFactura, false, estado)
    assert.equal(r.client.num_doc, '41234567')
  }
})

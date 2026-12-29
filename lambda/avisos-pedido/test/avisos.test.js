'use strict'
// Pruebas sin emulador: qué avisos salen de cada evento y quién puede pedirlos.
const test = require('node:test')
const assert = require('node:assert')
const A = require('../avisos')

const base = () => ({
  negocioId: 'comp', negocioNombre: 'Café Prueba', pagoStatus: 'pendiente', logisticaStatus: 'preparando',
  items: [{ caficultorId: 'caf1', productoNombre: 'Caturra', qty: 2 }, { caficultorId: 'caf2', productoNombre: 'Geisha', qty: 1 }],
})

test('pedido creado avisa a cada caficultor con sus ítems', () => {
  const av = A.avisosDe({ evento: 'pedido_creado', pedidoId: 'TW-1', pedido: base() })
  assert.deepStrictEqual(av.map(a => a.data.destinatarioId), ['caf1', 'caf2'])
  assert.match(av[0].data.descripcion, /Caturra × 2/)
  assert.doesNotMatch(av[0].data.descripcion, /Geisha/)
  assert.strictEqual(av[0].data.tipo, 'nuevo_pedido')
  assert.strictEqual(av[0].data.leida, false)
})

test('cada evento exige el estado del pedido', () => {
  assert.throws(() => A.avisosDe({ evento: 'pago_verificado', pedidoId: 'TW-1', pedido: base() }), e => e.statusCode === 409)
  assert.throws(() => A.avisosDe({ evento: 'despachado', pedidoId: 'TW-1', pedido: base(), caficultorId: 'caf1' }), e => e.statusCode === 409)
  assert.throws(() => A.avisosDe({ evento: 'disputa_abierta', pedidoId: 'TW-1', pedido: base() }), e => e.statusCode === 409)
  assert.throws(() => A.avisosDe({ evento: 'pago_liberado', pedidoId: 'TW-1', pedido: base(), pago: { estado: 'RETENIDO' } }), e => e.statusCode === 409)
  assert.throws(() => A.avisosDe({ evento: 'inventado', pedidoId: 'TW-1', pedido: base() }), e => e.statusCode === 400)
})

test('pago verificado avisa al comprador y a los caficultores', () => {
  const av = A.avisosDe({ evento: 'pago_verificado', pedidoId: 'TW-1', pedido: { ...base(), pagoStatus: 'verificado' } })
  assert.deepStrictEqual(av.map(a => [a.data.destinatarioId, a.data.tipo]), [['comp', 'pago_confirmado'], ['caf1', 'nuevo_pedido'], ['caf2', 'nuevo_pedido']])
})

test('despacho de un caficultor en pedido de varios avisa al comprador con su código', () => {
  const p = { ...base(), enviosCaficultor: { caf1: { logisticaStatus: 'en_agencia', agencia: 'Shalom', codigoAgencia: 'AB12' } } }
  const av = A.avisosDe({ evento: 'despachado', pedidoId: 'TW-1', pedido: p, caficultorId: 'caf1' })
  assert.strictEqual(av.length, 1)
  assert.strictEqual(av[0].data.destinatarioId, 'comp')
  assert.match(av[0].data.descripcion, /Shalom · código de seguimiento AB12/)
  assert.throws(() => A.avisosDe({ evento: 'despachado', pedidoId: 'TW-1', pedido: p, caficultorId: 'caf2' }), e => e.statusCode === 409)
})

test('un segundo rechazo con otra constancia es otro aviso', () => {
  const a = A.avisosDe({ evento: 'pago_rechazado', pedidoId: 'TW-1', pedido: { ...base(), pagoStatus: 'rechazado', voucherUrl: 'gs://a' } })
  const b = A.avisosDe({ evento: 'pago_rechazado', pedidoId: 'TW-1', pedido: { ...base(), pagoStatus: 'rechazado', voucherUrl: 'gs://b' } })
  assert.notStrictEqual(a[0].id, b[0].id)
})

test('eventos del job', () => {
  const v = A.avisosDe({ evento: 'pedido_vencido', pedidoId: 'TW-1', pedido: { ...base(), cancelado: true, motivoCancelacion: 'PAYMENT_EXPIRED' } })
  assert.deepStrictEqual(v.map(a => a.data.destinatarioId), ['comp'])
  const c = A.avisosDe({ evento: 'conformidad_automatica', pedidoId: 'TW-1', pedido: { ...base(), recepcionConfirmada: true, autoConfirmado: true } })
  assert.deepStrictEqual(c.map(a => a.data.tipo), ['pedido_entregado', 'conformidad_auto', 'conformidad_auto'])
})

test('quién puede pedir cada aviso', () => {
  const p = base()
  assert.ok(A.puedePedir('pedido_creado', p, 'comp', false))
  assert.ok(!A.puedePedir('pedido_creado', p, 'caf1', false))
  assert.ok(A.puedePedir('despachado', p, 'caf2', false))
  assert.ok(!A.puedePedir('despachado', p, 'comp', false))
  assert.ok(!A.puedePedir('pago_verificado', p, 'comp', false))
  assert.ok(A.puedePedir('pago_verificado', p, 'otro', true))
  assert.ok(A.esAdminToken({ email: 'x@tunaywasi.pe', email_verified: true }))
  assert.ok(!A.esAdminToken({ email: 'x@tunaywasi.pe', email_verified: false }))
  assert.ok(!A.esAdminToken({ email: 'x@tunaywasi.pe.evil.com', email_verified: true }))
})

test('pago verificado le dice al caficultor por dónde enviar', () => {
  const p = { ...base(), pagoStatus: 'verificado', envioDetalle: { caf1: { tipo: 'domicilio', agencia: 'olva', agenciaNombre: 'Olva Courier' }, caf2: { tipo: 'agencia', agencia: 'shalom' } } }
  const av = A.avisosDe({ evento: 'pago_verificado', pedidoId: 'TW-1', pedido: p })
  assert.match(av[1].data.descripcion, /Envíalo por Olva Courier, a domicilio\.$/)
  assert.match(av[2].data.descripcion, /Envíalo por shalom, para recoger en agencia\.$/)
})

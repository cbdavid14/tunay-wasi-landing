'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { armarCotizacion, leerPedido, kgMuestra, pesoConEmpaque, tipoCafeDe, esSimulada, preciosSimulados } = require('../cotizar')

const op = (carrier, serviceType, priceCents, extra = {}) => ({ carrier, serviceType, priceCents, source: 'LIVE', ...extra })
const api = { options: [op('shalom', 'AGENCY', 1700, { destinationAgency: { name: 'LARCOMAR', address: 'Malecón 610' } }), op('olva', 'AGENCY', 1800), op('olva', 'HOME', 3000)], unavailable: [] }
const log = { agenciasActivas: { movil_carga: true, shalom: true, olva_courier: true, civa: false }, agenciasMap: { movil_carga: 'Movil Carga' } }
const cot = (kg, x = api, l = log) => armarCotizacion({ logistica: l, kg, api: x, margenCents: 200 })

test('hasta 5 kg: precio real + S/ 2; las demás agencias, referencial sin cobro', () => {
  const r = cot(4)
  assert.deepEqual([r.agencias.shalom.cobrarCents, r.agencias.olva_courier.cobrarCents, r.domicilio.cobrarCents], [1900, 2000, 3200])
  assert.deepEqual(r.agencias.movil_carga, { estado: 'similar', precioCents: 1700 })
  assert.equal(r.agencias.shalom.destino.nombre, 'LARCOMAR')
  assert.ok(!('civa' in r.agencias) && !('origen' in r.agencias.shalom))
})
test('de 5 a 15 kg: solo se cobra el domicilio; la agencia es referencial', () => {
  for (const kg of [5.5, 8, 15]) {
    const r = cot(kg)
    assert.deepEqual(r.domicilio, { estado: 'precio', precioCents: 3000, cobrarCents: 3200 })
    assert.ok(Object.values(r.agencias).every(a => !('cobrarCents' in a)))
  }
  assert.equal(cot(15.25).domicilio, null)
})
test('más de 15 kg: nada se cobra y no hay domicilio', () => {
  const r = cot(60)
  assert.equal(r.domicilio, null)
  assert.ok(Object.values(r.agencias).every(a => !('cobrarCents' in a)))
  assert.equal(cot(5).agencias.shalom.cobrarCents, 1900)
})
test('distingue que no llega de que no respondió, y nunca usa precios del tarifario', () => {
  const r = cot(1, { options: [op('olva', 'AGENCY', 900, { source: 'TARIFF' })], unavailable: [{ carrier: 'shalom', code: 'OUT_OF_COVERAGE' }, { carrier: 'olva', code: 'CARRIER_ERROR' }] })
  assert.deepEqual([r.agencias.shalom.estado, r.agencias.olva_courier.estado, r.agencias.movil_carga.estado, r.domicilio.estado], ['sin_cobertura', 'sin_precio', 'sin_precio', 'sin_precio'])
})
test('sin Olva no hay precio a domicilio', () => assert.equal(cot(1, api, { agenciasActivas: { shalom: true } }).domicilio, null))
test('valida lo que manda el navegador y calcula el peso', () => {
  const b = { caficultorId: 'c', destinoUbigeo: '150122', items: [{ productoId: 'p', presentacion: '1kg', qty: 4 }, { productoId: 'q', presentacion: '250g', qty: 2 }] }
  assert.equal(leerPedido(b).kg, 4.5)
  for (const x of [{}, { ...b, destinoUbigeo: 'Lima' }, { ...b, caficultorId: 'a/b' }, { ...b, items: [] }, { ...b, items: [{ productoId: 'p', presentacion: '3kg', qty: 1 }] }, { ...b, items: [{ productoId: 'p', presentacion: '1kg', qty: -1 }] }, { ...b, items: [{ productoId: 'p', presentacion: 'toString', qty: 1 }] }])
    assert.throws(() => leerPedido(x), e => e.statusCode === 400)
})
test('tipo de café: el que más ocupa', () => {
  assert.equal(tipoCafeDe([{ tipoCafe: 'verde' }]), 'verde')
  assert.equal(tipoCafeDe([{ tipoCafe: 'verde' }, { presentacion: 'tostado_molido' }]), 'tostado_molido')
  assert.equal(tipoCafeDe([{ tipoCafe: 'verde' }, { presentacion: 'tostado_grano' }]), 'tostado_grano')
})
test('las bolsas se cotizan con su empaque; los sacos, tal cual', () => assert.deepEqual([0.25, 2, 5, 15, 60].map(pesoConEmpaque), [0.26, 2.1, 5.25, 15.75, 60]))
test('guarda la configuración con la que se cotizó, sin datos de más ni vacíos', () => {
  const { reglasDe } = require('../cotizar')
  assert.deepEqual(reglasDe({ ubigeo: '060801', agenciasActivas: { m: true }, tarifaFijaAgenciaSoles: 0, gratisAgenciaKg: undefined, agenciasDetalle: { m: { nombre: 'Movil', direccion: 'x', precioDomicilioSoles: 20 }, s: { nombre: 'S' } } }),
    { agenciasActivas: { m: true }, tarifaFijaAgenciaSoles: 0, agenciasDetalle: { m: { id: 'm', nombre: 'Movil', precioDomicilioSoles: 20 } } })
  assert.deepEqual(reglasDe({}), {})
})
test('más de 15 kg a domicilio: solo consulta Olva si llega a los kg del envío gratis', () => {
  const l = { ...log, gratisDomicilioActivo: true, gratisDomicilioKg: 15 }
  assert.equal(cot(20, api, { ...l, gratisDomicilioKg: 30 }).domicilio, null)
  assert.deepEqual(cot(60, api, l).domicilio, { estado: 'precio', precioCents: 3000 })
  assert.equal(cot(60, api, { ...l, gratisDomicilioActivo: false }).domicilio, null)
})
test('muestra B2B: una sola, con el peso que ofrece el lote', () => {
  const b = { caficultorId: 'c', destinoUbigeo: '150122', items: [{ productoId: 'p', presentacion: 'muestra', qty: 1 }] }
  assert.equal(leerPedido(b).muestra, true)
  for (const items of [[{ ...b.items[0], qty: 2 }], [b.items[0], b.items[0]], [b.items[0], { productoId: 'q', presentacion: '1kg', qty: 1 }]]) assert.throws(() => leerPedido({ ...b, items }), e => e.statusCode === 400)
  assert.equal(kgMuestra({ muestras: { on: true, peso: '300g' } }), 0.3)
  for (const m of [undefined, { on: false, peso: '300g' }, { on: true, peso: '5000g' }]) assert.throws(() => kgMuestra({ muestras: m }), e => e.statusCode === 422)
})

test('QA: precios de prueba estables, con agencia sin cobertura y courier que no responde', () => {
  const pide = (destino, weightKg = 2) => preciosSimulados({ origin: { ubigeo: '120601' }, destination: { ubigeo: destino }, weightKg })
  assert.deepEqual(pide('150122'), pide('150122'))
  assert.ok(pide('150122', 5).options[0].priceCents > pide('150122', 1).options[0].priceCents)
  const lima = cot(2, pide('150122'))
  assert.equal(lima.agencias.shalom.cobrarCents, 900 + 500 + 150 + 200)
  assert.match(lima.agencias.shalom.destino.nombre, /de prueba/)
  assert.equal(lima.domicilio.estado, 'precio')
  assert.equal(cot(2, pide('160101')).agencias.shalom.estado, 'sin_cobertura')
  assert.equal(cot(2, pide('250101')).agencias.olva_courier.estado, 'sin_precio')
})
test('la simulación solo vale en el proyecto de pruebas', () => {
  assert.equal(esSimulada({ LOGISTICA_SIMULADA: '1', FIREBASE_PROJECT_ID: 'alpaso-app' }), true)
  assert.equal(esSimulada({ LOGISTICA_SIMULADA: '1', FIREBASE_PROJECT_ID: 'tunay-wasi' }), false)
  assert.equal(esSimulada({ LOGISTICA_SIMULADA: '0', FIREBASE_PROJECT_ID: 'alpaso-app' }), false)
})

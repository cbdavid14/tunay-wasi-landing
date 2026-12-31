// Editar un lote: qué se guarda al instante y qué lo devuelve a revisión (src/one/pages/caficultor/_shared/edicionLote.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cambiosDelLote, camposPorRevisar, estadoTrasEditar } from '../../src/one/pages/caficultor/_shared/edicionLote.ts'

const antes = { nombre: 'Geisha', precioBaseKgCents: 4500, kgDisponibles: 100, pesosVentaKg: [5, 10], empaque: { tipo: 'yute', pesoSaco: '10kg', vacioVerde: false }, muestras: { on: true, stock: 5 } }

test('precio, stock, pesos y muestras no piden revisión', () => {
  const ahora = { ...antes, precioBaseKgCents: 5000, kgDisponibles: 80, pesosVentaKg: [5, 60], empaque: { ...antes.empaque, pesoSaco: '60kg' }, muestras: { on: false } }
  const c = cambiosDelLote(antes, ahora, antes)
  assert.deepEqual(Object.keys(c).sort(), ['empaque', 'kgDisponibles', 'muestras', 'pesosVentaKg', 'precioBaseKgCents'])
  assert.deepEqual(camposPorRevisar(c, antes), [])
})

test('nombre, fotos o tipo de empaque piden revisión', () => {
  const ahora = { ...antes, nombre: 'Otro', fotos: ['a'], empaque: { ...antes.empaque, tipo: 'grain-pro' } }
  assert.deepEqual(camposPorRevisar(cambiosDelLote(antes, ahora, antes), antes).sort(), ['empaque', 'fotos', 'nombre'])
})

test('sin cambios no hay nada que guardar, aunque el lote tenga datos que el formulario no muestra', () => {
  assert.deepEqual(cambiosDelLote(antes, { ...antes }, { ...antes, nombre: 'Antiguo', altitudMsnm: 1800 }), {})
  // Un interruptor que carga tarde hace aparecer un valor que ya estaba guardado
  assert.deepEqual(cambiosDelLote({ pricingMode: 'FIXED' }, { pricingMode: 'NEGOTIABLE' }, { pricingMode: 'NEGOTIABLE' }), {})
  assert.deepEqual(cambiosDelLote({}, { muestras: { on: true, stock: 5 } }, { muestras: { on: true, stock: 5, ultimaMuestraId: 'x' } }), {})
})

test('estado tras guardar', () => {
  assert.equal(estadoTrasEditar('activo', true, 10), 'en_revision')
  assert.equal(estadoTrasEditar('activo', false, 10), 'activo')
  assert.equal(estadoTrasEditar('activo', false, 0), 'agotado')
  assert.equal(estadoTrasEditar('agotado', false, 5), 'activo')
  assert.equal(estadoTrasEditar('pausado', false, 5), 'pausado')
})

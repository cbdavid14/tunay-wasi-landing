// Pesos del café verde (src/one/pesos.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { etiquetaFormato, formatoDePeso, kgDeFormato, paraCotizar, pesosVerde } from '../../src/one/pesos.ts'

test('kilos de cada formato', () => {
  assert.deepEqual(['250g', '2kg', '45kg', '1quintal', '1saco', '12.5kg', '100g'].map(kgDeFormato), [0.25, 2, 45, 46, 60, 12.5, 0.1])
  assert.deepEqual([undefined, '', 'muestra', '0kg', 'kg', 'toString'].map(kgDeFormato), [null, null, null, null, null, null])
})

test('pesos del lote: los que definió el caficultor, sin repetidos ni inválidos', () => {
  assert.deepEqual(pesosVerde({ pesosVentaKg: [45, 30, 45, 0, -1, 2.5, '60', 500] }), [30, 45])
})

test('lotes de antes: 5, 10 y su saco', () => {
  assert.deepEqual(pesosVerde({}), [5, 10, 60])
  assert.deepEqual(pesosVerde({ pesosVentaKg: [] , pesoSacoKg: 30 }), [5, 10, 30])
  assert.deepEqual(pesosVerde({ empaque: { pesoSaco: '46kg' } }), [5, 10, 46])
  assert.deepEqual(pesosVerde({ pesoSacoKg: 0, empaque: { pesoSaco: 'personalizado' } }), [5, 10, 60])
})

test('el formato guardado vuelve a dar el mismo peso', () => {
  for (let kg = 1; kg <= 100; kg++) assert.equal(kgDeFormato(formatoDePeso(kg)), kg)
  assert.deepEqual(['250g', '5kg', '45kg', '1saco', 'raro'].map(etiquetaFormato), ['250 g', '5 kg', 'Saco 45 kg', 'Saco 60 kg', 'raro'])
})

test('al cotizador los pesos nuevos van en kilos', () => {
  assert.deepEqual(paraCotizar({ productoId: 'a', presentacion: '45kg', qty: 2 }), { productoId: 'a', presentacion: '1kg', qty: 90 })
  assert.deepEqual(paraCotizar({ presentacion: '1saco', qty: 2 }), { presentacion: '1saco', qty: 2 })
  assert.deepEqual(paraCotizar({ presentacion: 'muestra', qty: 1 }), { presentacion: 'muestra', qty: 1 })
})

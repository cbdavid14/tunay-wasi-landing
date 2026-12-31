// Pesos del café verde (src/one/pesos.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { leerOpcionesLote, OPCIONES_BASE } from '../../src/one/opcionesLoteBase.ts'
import { etiquetaFormato, formatoDePeso, kgDeFormato, normalizarFormato, paraCotizar, pesosVerde, precioDeFormato, tamanosTostado, formatoInicial, solesCorto } from '../../src/one/pesos.ts'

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

test('bolsas de 100 g: se cotiza el mismo peso o un poco más, nunca menos', () => {
  assert.deepEqual(paraCotizar({ presentacion: '100g', qty: 10 }), { presentacion: '250g', qty: 4 })
  assert.deepEqual(paraCotizar({ presentacion: '100g', qty: 1 }), { presentacion: '250g', qty: 1 })
})

const f = t => t.map(x => `${x.formato}:${x.cents}`)

test('tostado a granel: solo los tamaños que marcó el caficultor, a su precio por kilo', () => {
  const lote = { precioBaseKgCents: 8000, modalidadVenta: 'granel', formatosDisponibles: ['1kg', '250g', 'raro'] }
  assert.deepEqual(f(tamanosTostado(lote, ['500g'])), ['250g:2000', '1kg:8000'])
  // Lote antiguo que no lo dice: los de la configuración
  assert.deepEqual(f(tamanosTostado({ precioBaseKgCents: 8000 }, ['500g'])), ['500g:4000'])
})

test('empacado: se cobra el precio de cada bolsa, no el precio por kilo', () => {
  const web = { precioBaseKgCents: 0, modalidadVenta: 'empacado', formatosEmpacado: [{ peso: '500g', precioUnd: 52.5 }, { peso: '100g', precioUnd: 12 }, { peso: '1kg', precioUnd: 0 }] }
  assert.deepEqual(f(tamanosTostado(web, ['250g'])), ['100g:1200', '500g:5250'])
  assert.equal(precioDeFormato(web, '500g'), 5250)
  const app = { precioBaseKgCents: 9000, modalidad: 'empacado', presentaciones: [{ talla: '250g', cantidad: 4, precioCents: 2800 }] }
  assert.deepEqual(f(tamanosTostado(app, [])), ['250g:2800'])
  // La app antigua guardaba precios de bolsas también en lotes a granel: no cuentan
  assert.equal(precioDeFormato({ ...app, modalidad: 'granel' }, '250g'), 2250)
})

test('tamaño escrito a mano', () => {
  assert.deepEqual(['250 G', '2 kg', '1,5 kilos', '300gr', 'grande', '5'].map(normalizarFormato), ['250g', '2kg', '1.5kg', '300g', null, null])
})

test('opciones de configurations/lotes: se respeta lo configurado y lo mal escrito usa el respaldo', () => {
  assert.deepEqual(leerOpcionesLote(null), OPCIONES_BASE)
  const o = leerOpcionesLote({ variedades: [' Sidra ', 'Sidra', 3], pesosVerdeKg: [60, 25, 0, '5'], presentaciones: ['300g', 'x'], notasVerde: [] })
  assert.deepEqual([o.variedades, o.pesosVerdeKg, o.presentaciones, o.notasVerde], [['Sidra'], [25, 60], ['300g'], OPCIONES_BASE.notasVerde])
})

test('formato inicial: uno que el lote sí vende; precio corto sin redondear', () => {
  assert.equal(formatoInicial({ tipoCafe: 'verde', precioBaseKgCents: 3000, pesosVentaKg: [25, 7] }, ['1kg']), '7kg')
  assert.equal(formatoInicial({ tipoCafe: 'tostado_grano', precioBaseKgCents: 8000, formatosDisponibles: ['250g', '1kg'] }, ['1kg']), '1kg')
  assert.equal(formatoInicial({ tipoCafe: 'tostado_grano', modalidadVenta: 'empacado', precioBaseKgCents: 0, formatosEmpacado: [{ peso: '500g', precioUnd: 52 }] }, ['1kg']), '500g')
  assert.equal(solesCorto(1250), '12.50'); assert.equal(solesCorto(5200), '52')
})

'use strict'
// Pruebas sin emulador: qué calificaciones cuentan para el puntaje del caficultor y qué se guarda.
const test = require('node:test')
const assert = require('node:assert')
const P = require('../puntaje')

const pedido = (extra = {}) => ({
  negocioId: 'comp', calificado: true, calificacionId: 'cal1', logisticaStatus: 'entregado',
  items: [{ caficultorId: 'caf1' }], ...extra,
})
const cal = (extra = {}) => ({ pedidoId: 'TW-1', caficultorId: 'caf1', negocioId: 'comp', estrellas: 4, ...extra })

test('cuenta solo la calificación que el pedido guarda, del comprador y a un caficultor del pedido', () => {
  assert.strictEqual(P.calificacionValida('cal1', cal(), pedido()), true)
  assert.strictEqual(P.calificacionValida('otra', cal(), pedido()), false, 'no es la del pedido')
  assert.strictEqual(P.calificacionValida('cal1', cal({ negocioId: 'otro' }), pedido()), false, 'otro comprador')
  assert.strictEqual(P.calificacionValida('cal1', cal({ caficultorId: 'caf9' }), pedido()), false, 'caficultor ajeno')
  assert.strictEqual(P.calificacionValida('cal1', cal(), pedido({ calificado: false })), false, 'pedido sin calificar')
  assert.strictEqual(P.calificacionValida('cal1', cal(), null), false, 'pedido inexistente')
  for (const e of [0, 6, 4.5, '5', null]) {
    assert.strictEqual(P.calificacionValida('cal1', cal({ estrellas: e }), pedido()), false, `estrellas ${e}`)
  }
  assert.strictEqual(P.calificacionValida('cal1', cal({ caficultorId: 'caf2' }),
    pedido({ items: [], caficultorIds: ['caf1', 'caf2'] })), true, 'pedido con varios caficultores')
})

test('promedio con un decimal, como la web', () => {
  assert.strictEqual(P.promedio([]), null)
  assert.strictEqual(P.promedio([5, 4, 4]), 4.3)
  assert.strictEqual(P.promedio([5, 4]), 4.5)
  assert.strictEqual(P.promedio([1]), 1)
})

test('calcularPuntaje ignora las calificaciones que no cuentan', () => {
  const pedidos = new Map([['TW-1', pedido()], ['TW-2', pedido({ calificacionId: 'cal2', negocioId: 'b' })]])
  const cals = [
    { id: 'cal1', data: cal({ estrellas: 5 }) },
    { id: 'cal2', data: cal({ pedidoId: 'TW-2', negocioId: 'b', estrellas: 3 }) },
    { id: 'spam', data: cal({ pedidoId: 'TW-1', estrellas: 1 }) },   // creada a mano sobre el mismo pedido
    { id: 'x', data: cal({ pedidoId: 'TW-404', estrellas: 1 }) },    // pedido que no existe
  ]
  assert.deepStrictEqual(P.calcularPuntaje(cals, pedidos), { scoreConfianza: 4, totalCalificaciones: 2 })
  assert.strictEqual(P.calcularPuntaje([{ id: 'spam', data: cal() }], pedidos), null)
})

// Base falsa con lo justo de firebase-admin que usa recalcularPuntaje.
function baseFalsa(docs) {
  const updates = []
  const ref = (col, id) => ({
    id,
    async get() { const d = docs[col]?.[id]; return { id, exists: !!d, data: () => d } },
    async update(datos) { updates.push({ col, id, datos }) },
  })
  return {
    updates,
    collection: (col) => ({
      doc: (id) => ref(col, id),
      where: (campo, op, valor) => ({
        async get() {
          const lista = Object.entries(docs[col] || {}).filter(([, d]) => d[campo] === valor)
          return { docs: lista.map(([id, d]) => ({ id, data: () => d })) }
        },
      }),
    }),
    async getAll(...refs) { return Promise.all(refs.map(r => r.get())) },
  }
}

test('recalcularPuntaje guarda score y total dentro de caficultor', async () => {
  const db = baseFalsa({
    one_calificaciones_caficultor: {
      cal1: cal({ estrellas: 5 }),
      cal2: cal({ pedidoId: 'TW-2', estrellas: 2 }),
      spam: cal({ estrellas: 1 }),
      otroCaf: cal({ caficultorId: 'caf2', pedidoId: 'TW-3' }),
    },
    one_pedidos: { 'TW-1': pedido(), 'TW-2': pedido({ calificacionId: 'cal2' }) },
    one_usuarios: { caf1: { rol: 'seller', caficultor: { scoreConfianza: 4.8, totalCalificaciones: 5 } } },
  })
  const r = await P.recalcularPuntaje(db, 'caf1')
  assert.deepStrictEqual(r, { scoreConfianza: 3.5, totalCalificaciones: 2 })
  assert.deepStrictEqual(db.updates, [{ col: 'one_usuarios', id: 'caf1',
    datos: { 'caficultor.scoreConfianza': 3.5, 'caficultor.totalCalificaciones': 2 } }])
})

test('recalcularPuntaje no toca nada si ninguna calificación cuenta o el caficultor no existe', async () => {
  const db = baseFalsa({
    one_calificaciones_caficultor: { spam: cal() },
    one_pedidos: { 'TW-1': pedido() },
    one_usuarios: { caf1: { rol: 'seller' } },
  })
  assert.strictEqual(await P.recalcularPuntaje(db, 'caf1'), null)
  const db2 = baseFalsa({ one_calificaciones_caficultor: { cal1: cal() }, one_pedidos: { 'TW-1': pedido() } })
  assert.strictEqual(await P.recalcularPuntaje(db2, 'caf1'), null)
  assert.deepStrictEqual([...db.updates, ...db2.updates], [])
})

test('recalcularPuntaje copia el puntaje a la ficha pública solo si está visible', async () => {
  for (const visible of [true, false]) {
    const db = baseFalsa({
      one_calificaciones_caficultor: { cal1: cal({ estrellas: 5 }) },
      one_pedidos: { 'TW-1': pedido() },
      one_usuarios: { caf1: { rol: 'seller' } },
      one_caficultores: { caf1: { uid: 'caf1', visible } },
    })
    await P.recalcularPuntaje(db, 'caf1')
    assert.deepStrictEqual(db.updates.filter(u => u.col === 'one_caficultores'),
      visible ? [{ col: 'one_caficultores', id: 'caf1', datos: { scoreConfianza: 5, totalCalificaciones: 1 } }] : [])
  }
})

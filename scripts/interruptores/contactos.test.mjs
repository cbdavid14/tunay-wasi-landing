import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buscarContactos, mensajePara, ordenarContactos, porCotizar } from '../../src/one/contactos.ts'

const en = n => ({ toMillis: () => n })
const L = [
  { id: 'casa', segmento: 'b2c', nombre: 'Lucía Ramos', email: 'lucia@ejemplo.pe', createdAt: en(9) },
  { id: 'chico', segmento: 'b2b', nombre: 'Ana', empresa: 'Aurora', volumenMensual: '10-50kg', etapa: 'listo-cotizar', createdAt: en(8) },
  { id: 'grande', segmento: 'b2b', nombre: 'Marco Salas', empresa: 'Mirador', volumenMensual: 'mas-200kg', etapa: 'listo-cotizar', createdAt: en(1) },
  { id: 'averigua', segmento: 'b2b', nombre: 'Eva', empresa: 'Nube', volumenMensual: 'mas-200kg', etapa: 'explorando', createdAt: en(2) },
]
test('primero los listos para cotizar, el que compra más arriba, y luego lo más reciente', () =>
  assert.deepEqual(ordenarContactos(L).map(c => c.id), ['grande', 'chico', 'casa', 'averigua']))
test('el número del menú no cuenta a los ya contactados', () => {
  assert.equal(porCotizar(L), 2)
  assert.equal(porCotizar(L.map(c => ({ ...c, contactadoAt: en(10) }))), 0)
})
test('busca por empresa o correo y el mensaje usa el primer nombre', () => {
  assert.deepEqual(buscarContactos(L, ' MIRADOR ').map(c => c.id), ['grande'])
  assert.deepEqual(buscarContactos(L, 'lucia@').map(c => c.id), ['casa'])
  assert.match(mensajePara(L[2]).texto, /^Hola, Marco\.[\s\S]*Mirador está listo/)
})

// Correr: node --test scripts/logistica/test/limpiar-agencias.test.mjs
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { limpiar } from '../limpiar-agencias.mjs'

const leer = r => JSON.parse(readFileSync(new URL(`../../../src/${r}`, import.meta.url), 'utf8'))
const inei = leer('data/peru-ubigeo-inei.json')
const jaen = { _id: '060801', departamento: 'Cajamarca', provincia: 'Jaén', distrito: 'Jaén' }

test('une la misma empresa cargada con dos ids', () => {
  const { distritos } = limpiar([{ ...jaen, agencias: [
    { id: 'civa', nombre: 'Civa', direccion: 'Av. A 1' }, { id: 'civa_cargo', nombre: 'Civa Cargo', direccion: 'Av. A 1' },
  ] }], inei)
  assert.deepEqual(distritos[0].agencias, [{ id: 'civa', nombre: 'Civa Cargo', direccion: 'Av. A 1' }])
})
test('mueve la agencia al distrito de su dirección cuando el código está mal', () => {
  const sede = { departamento: 'Lima', provincia: 'Lima', distrito: 'Lince', ubigeo: '150122', direccion: 'Av. Arenales 1775' }
  const { distritos, cambios } = limpiar([{ _id: '150122', departamento: 'Lima', provincia: 'Lima', distrito: 'Miraflores', agencias: [{ id: 'olva', nombre: 'Olva', direccion: sede.direccion, sedes_destino: [sede] }] }], inei)
  assert.deepEqual(distritos.map(d => d.distrito), ['Lince']); assert.equal(cambios.length, 1)
})
test('conserva la empresa que atiende un distrito sin local registrado', () => {
  const { distritos } = limpiar([{ _id: '060902', departamento: 'Cajamarca', provincia: 'San Ignacio', distrito: 'Chirinos', agencias: [{ id: 'shalom', nombre: 'Shalom' }] }], inei)
  assert.deepEqual(distritos[0].agencias, [{ id: 'shalom', nombre: 'Shalom' }])
})
test('la lista guardada usa códigos y nombres del INEI, sin empresas repetidas', () => {
  const nombres = new Map(Object.values(inei).flatMap(p => Object.values(p).flat()))
  for (const u of leer('one/seed/one_ubigeos.json')) {
    assert.equal(nombres.get(u.id), u.distrito)
    assert.equal(new Set(u.agencias.map(a => a.id)).size, u.agencias.length)
  }
})

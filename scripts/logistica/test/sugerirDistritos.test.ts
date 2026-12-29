// npx tsx --test scripts/logistica/test/sugerirDistritos.test.ts
import test from 'node:test'
import assert from 'node:assert/strict'
import { sugerirDistritos } from '../../../src/one/sugerirDistritos'

const d = (provincia: string, distrito: string, agencias: number) => ({ codigo: distrito, provincia, distrito, agencias })
const CAJ = [d('Cajamarca', 'Cajamarca', 4), d('Jaén', 'Las Pirias', 1), d('San Ignacio', 'San Ignacio', 2), d('Jaén', 'Jaén', 6), d('Jaén', 'Chontali', 2), d('Jaén', 'Colasay', 0)]
const nombres = (prov: string) => sugerirDistritos(CAJ, prov).map(x => x.distrito)

test('primero los de su provincia, con más agencias antes', () => assert.deepEqual(nombres('jaen'), ['Jaén', 'Chontali', 'Las Pirias']))
test('sin agencias en la provincia, los del departamento', () => assert.deepEqual(nombres('Cutervo'), ['Jaén', 'Cajamarca', 'Chontali']))
test('nunca sugiere un distrito sin agencias', () => assert.deepEqual(sugerirDistritos([d('Jaén', 'Colasay', 0)], 'Jaén'), []))

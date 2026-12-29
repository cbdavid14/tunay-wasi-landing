import test from 'node:test'
import assert from 'node:assert/strict'
import { pasosEntrega } from '../../../src/one/envio'

const ag = { nombre: 'Ana', casa: false, agencia: 'Shalom', lugar: '' }
const casa = { nombre: 'Beto', casa: true, agencia: 'Olva Courier', lugar: 'Av. Sol 1, Lince' }
const recoge = 'Shalom. Quien recoge lleva su DNI.', recibe = 'Olva Courier lo lleva a Av. Sol 1, Lince. Quien recibe muestra su DNI.'

test('solo agencia: se recoge, sin hablar de domicilio', () => assert.deepEqual(pasosEntrega([ag, ag]), [{ t: 'Recoges tu café en la agencia', s: recoge }]))
test('solo domicilio: se recibe, sin hablar de agencia', () => assert.deepEqual(pasosEntrega([casa]), [{ t: 'Recibes tu café en tu domicilio', s: recibe }]))
test('los dos: un paso por cada uno, con el caficultor', () => assert.deepEqual(pasosEntrega([casa, ag]), [
  { t: 'Recoges el café de Ana en la agencia', s: recoge }, { t: 'Recibes el café de Beto en tu domicilio', s: recibe }]))

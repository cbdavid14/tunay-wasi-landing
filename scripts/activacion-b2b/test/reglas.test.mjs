import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  esRucValido, rucEmpresaValido, razonCoincide, rucEnTexto,
  motivosDeDatos, motivosDePadron, motivosDeFicha, decidir, b2bActivo,
} from '../reglas.mjs'
import { urlPermitida, urlComoImagen } from '../fichas.mjs'

// RUC 20 ficticio con dígito verificador correcto
const RUC = [...'0123456789'].map(d => `2012345678${d}`).find(esRucValido)
const empresa = (extra = {}) => ({ ruc: RUC, razonSocial: 'Cafetería Prueba S.A.C.', fichaRucUrl: 'https://res.cloudinary.com/x/image/upload/f.jpg', ...extra })
const padron = (fila = {}) => new Map([[RUC, { nombre: 'CAFETERIA PRUEBA SOCIEDAD ANONIMA CERRADA', estado: 'ACTIVO', condicion: 'HABIDO', ...fila }]])

test('una empresa completa no tiene motivos', () => {
  assert.deepEqual(motivosDeDatos('u1', empresa(), {}), [])
  assert.deepEqual(motivosDePadron(empresa(), padron()), [])
  assert.deepEqual(motivosDeFicha(empresa(), ['FICHA RUC', `RUC: ${RUC}`, 'CAFETERIA PRUEBA SAC']), [])
  assert.equal(decidir([]), 'APROBADO')
})

test('RUC: solo prefijos 10 y 20 con dígito verificador', () => {
  assert.equal(rucEmpresaValido(RUC), true)
  assert.equal(rucEmpresaValido(RUC.slice(0, 10) + ((Number(RUC[10]) + 1) % 10)), false)
  assert.equal(rucEmpresaValido('15' + RUC.slice(2)), false)
})

test('razón social: ignora tildes, puntos y forma societaria', () => {
  assert.equal(razonCoincide('Cafetería Prueba S.A.C.', 'CAFETERIA PRUEBA SAC'), true)
  assert.equal(razonCoincide('Cafetería Prueba S.A.C.', 'CAFETERIA OTRA SAC'), false)
  assert.equal(razonCoincide('', 'X'), false)
})

test('RUC en el texto de la ficha, aunque tenga espacios', () => {
  assert.equal(rucEnTexto(RUC, [`RUC ${RUC.slice(0, 5)} ${RUC.slice(5)}`]), true)
  assert.equal(rucEnTexto(RUC, ['RUC 20000000001']), false)
})

test('B2B-08: solo un RUC inexistente rechaza; lo demás queda para el admin', () => {
  assert.equal(decidir(motivosDePadron(empresa(), new Map())), 'RECHAZADO')
  assert.equal(decidir(motivosDeDatos('u1', empresa({ ruc: '20123' }), {})), 'RECHAZADO')
  assert.equal(decidir(motivosDePadron(empresa(), padron({ estado: 'BAJA DE OFICIO' }))), 'PENDIENTE')
  assert.equal(decidir(motivosDePadron(empresa(), padron({ condicion: 'NO HABIDO' }))), 'PENDIENTE')
  assert.equal(decidir(motivosDePadron(empresa(), padron({ nombre: 'OTRA EMPRESA SAC' }))), 'PENDIENTE')
  assert.equal(decidir(motivosDePadron(empresa(), null)), 'PENDIENTE')
  assert.equal(decidir(motivosDeFicha(empresa(), ['OTRO DOCUMENTO'])), 'PENDIENTE')
  assert.equal(decidir(motivosDeDatos('u1', empresa(), { duenoRuc: 'u2' })), 'PENDIENTE')
  assert.equal(decidir(motivosDeDatos('u1', empresa(), { compraSusLotes: true })), 'PENDIENTE')
})

test('Ficha RUC: solo del Cloudinary propio; un PDF se lee como imagen de su primera página', () => {
  assert.equal(urlPermitida('https://res.cloudinary.com/mia/image/upload/v1/f.pdf', 'mia'), true)
  assert.equal(urlPermitida('https://res.cloudinary.com/otra/image/upload/v1/f.pdf', 'mia'), false)
  assert.equal(urlPermitida('http://res.cloudinary.com/mia/image/upload/v1/f.pdf', 'mia'), false)
  assert.equal(urlComoImagen('https://res.cloudinary.com/mia/image/upload/v1/f.pdf'),
    'https://res.cloudinary.com/mia/image/upload/pg_1,f_jpg/v1/f.jpg')
  assert.equal(urlComoImagen('https://res.cloudinary.com/mia/image/upload/v1/f.png'),
    'https://res.cloudinary.com/mia/image/upload/v1/f.png')
})

test('interruptor b2b: el job solo se apaga con b2b en false explícito', () => {
  assert.equal(b2bActivo(undefined), true)       // sin documento configurations/features
  assert.equal(b2bActivo({}), true)              // documento sin el campo
  assert.equal(b2bActivo({ b2b: true }), true)
  assert.equal(b2bActivo({ b2b: 'false' }), true) // solo cuenta el booleano
  assert.equal(b2bActivo({ b2b: false }), false)
})

// Evidencias de un lote por pasos (src/one/evidencias.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nivelDe, nivelDelLote, documentosDelPaso, TIPOS, leerDatos, fechaValida, fechaCorta } from '../../src/one/evidencias.ts'

const d = (...tipos) => tipos.map(tipo => ({ tipo }))

test('el nivel sube por pasos: una catación sola no da Verificado+', () => {
  assert.equal(nivelDe([]), 'N1')
  assert.equal(nivelDe(d('PHOTO', 'INVENTADO')), 'N1')
  assert.equal(nivelDe(d('CUPPING_REPORT')), 'N1')
  assert.equal(nivelDe(d('MOISTURE_REPORT')), 'N2')
  assert.equal(nivelDe(d('CUPPING_REPORT', 'MOISTURE_REPORT')), 'N3')
})

test('solo cuenta el nivel que aprobó TunayWasi', () => {
  assert.equal(nivelDelLote({}), 'N1')
  assert.equal(nivelDelLote({ evidenciaNivel: 'N3', evidenciaStatus: 'PENDING_REVIEW' }), 'N1')
  assert.equal(nivelDelLote({ evidenciaNivel: 'N3', evidenciaStatus: 'APPROVED' }), 'N3')
})

test('qué puede subir el caficultor: basta uno y los demás siguen abiertos', () => {
  const lote = (evidenciaNivel, status = 'activo') => ({ status, evidenciaNivel, evidenciaStatus: evidenciaNivel && 'APPROVED' })
  const ver = (p, n, ...evs) => documentosDelPaso(p, n, evs.map(([tipoDocumento, estado]) => ({ tipoDocumento, estado }))).map(d => `${d.estado}${d.puede ? '+' : ''}`)
  assert.deepEqual(ver(lote(), 'N2'), ['falta+', 'falta+'])
  assert.deepEqual(ver(lote(), 'N3'), ['falta', 'falta'])
  assert.deepEqual(ver(lote(), 'N2', ['PHYSICAL_ANALYSIS', 'PENDING_REVIEW']), ['revision', 'falta+'])
  assert.deepEqual(ver(lote('N2'), 'N2', ['PHYSICAL_ANALYSIS', 'APPROVED']), ['aprobado', 'falta+'])
  assert.deepEqual(ver(lote('N2'), 'N3'), ['falta+', 'falta+'])
  assert.deepEqual(ver(lote('N3'), 'N3', ['CUPPING_REPORT', 'APPROVED']), ['aprobado', 'falta+'])
  assert.deepEqual(ver(lote(), 'N2', ['PHYSICAL_ANALYSIS', 'PENDING_REVIEW'], ['PHYSICAL_ANALYSIS', 'REJECTED']), ['revision', 'falta+'])
  assert.deepEqual(ver(lote(), 'N2', ['PHYSICAL_ANALYSIS', 'REJECTED']), ['rechazado+', 'falta+'])
  // El informe de humedad de Android cuenta como análisis del grano
  assert.deepEqual(ver(lote('N2'), 'N2', ['MOISTURE_REPORT', 'APPROVED']), ['aprobado', 'falta+'])
  for (const s of ['borrador', 'en_revision', 'rechazado']) assert.deepEqual(ver(lote(undefined, s), 'N2'), ['falta', 'falta'])
})

test('todo documento que se ofrece explica qué es, quién lo da y qué debe decir', () => {
  const con = Object.values(TIPOS).filter(t => t.ayuda)
  assert.equal(con.length, 4)
  for (const t of con) for (const k of ['que', 'quien', 'debe']) assert.ok(t.ayuda[k].length > 20)
})

test('datos del documento y fechas', () => {
  assert.deepEqual(leerDatos('MOISTURE_REPORT', { humedad: '11,2', puntaje: '90' }), { humedad: 11.2 })
  assert.deepEqual(leerDatos('CUPPING_REPORT', { humedad: '', puntaje: '85.5' }), { puntaje: 85.5 })
  assert.equal(leerDatos('CUPPING_REPORT', { puntaje: '855' }), null)
  assert.equal(leerDatos('CUPPING_REPORT', { puntaje: 'alto' }), null)
  assert.deepEqual(leerDatos('CERTIFICATION', { puntaje: '90' }), {})
  assert.equal(fechaValida('2027-01-01', '2027-01-01'), true)
  assert.equal(fechaValida('2027-01-02', '2027-01-01'), false)
  assert.equal(fechaValida('', '2027-01-01'), false)
  assert.equal(fechaCorta('2026-12-10'), '10/12/2026')
})

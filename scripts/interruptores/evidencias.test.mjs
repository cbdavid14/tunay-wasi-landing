// Evidencias de un lote por pasos (src/one/evidencias.ts).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { nivelDe, nivelDelLote, pasoActual, leerDatos, tiposDelNivel, fechaValida, fechaCorta } from '../../src/one/evidencias.ts'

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

test('qué puede subir el caficultor', () => {
  const n = evidenciaNivel => ({ status: 'activo', evidenciaNivel, evidenciaStatus: 'APPROVED' })
  assert.deepEqual(pasoActual({ status: 'activo' }, []), { sube: 'N2' })
  assert.deepEqual(pasoActual({ status: 'activo' }, [{ estado: 'REJECTED' }]), { sube: 'N2' })
  assert.deepEqual(pasoActual(n('N2'), [{ estado: 'APPROVED' }]), { sube: 'N3' })
  assert.deepEqual(pasoActual(n('N2'), [{ estado: 'PENDING_REVIEW' }]), { espera: 'documento' })
  assert.deepEqual(pasoActual(n('N3'), []), { completo: true })
  for (const status of ['borrador', 'en_revision', 'rechazado']) assert.deepEqual(pasoActual({ status }, []), { espera: 'lote' })
  assert.ok(tiposDelNivel('N2').every(t => !/catación|Certificación/.test(t.nombre)))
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

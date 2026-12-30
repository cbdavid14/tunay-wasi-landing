// Interruptores, piloto y acceso de la web (src/one/featuresBase.ts).
// Node 22.18+ ejecuta el .ts directamente (quita los tipos): `node --test scripts/interruptores/features.test.mjs`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cambioDeFuncion, combinarFeatures, estadoFuncion, featuresPara, FEATURES_POR_DEFECTO, leerConfigFeatures, puertaDe } from '../../src/one/featuresBase.ts'

// Los mismos valores que la app Android y que firestore.rules
const ESPERADOS = { compras: true, b2b: true, chatPedido: true, cotizaciones: false, muestras: false }

test('sin documento, todo queda en los valores por defecto', () => {
  assert.deepEqual(FEATURES_POR_DEFECTO, ESPERADOS)
  for (const sinDatos of [undefined, null, 'x', 3, []]) {
    assert.deepEqual(leerConfigFeatures(sinDatos), { features: ESPERADOS, piloto: [], acceso: 'abierto', ingresoWhatsapp: 'entrante' })
  }
})

test('solo valen los booleanos; lo demás y los campos viejos se ignoran', () => {
  assert.deepEqual(combinarFeatures({ muestras: true, b2b: false }), { ...ESPERADOS, muestras: true, b2b: false })
  assert.deepEqual(combinarFeatures({ muestras: 'true', pagoTarjeta: true, b2b: 0, chatPedido: null, wasi: true, seguroCarga: true }), ESPERADOS)
})

test('piloto: solo lo ven los pilotos, y solo en las funciones que lo permiten', () => {
  const c = leerConfigFeatures({ piloto: ['muestras', 'compras', 'otra', 7], compras: false })
  assert.deepEqual(c.piloto, ['muestras'])
  assert.equal(featuresPara(c, false).muestras, false)
  assert.equal(featuresPara(c, true).muestras, true)
  assert.equal(featuresPara(c, true).compras, false)
  assert.equal(c.features.muestras, false)
})

test('Apagado, Piloto y Todos se guardan y se leen igual', () => {
  let doc = { piloto: ['cotizaciones'] }
  for (const estado of ['piloto', 'todos', 'off', 'piloto', 'piloto']) {
    doc = { ...doc, ...cambioDeFuncion(leerConfigFeatures(doc), 'muestras', estado) }
    assert.equal(estadoFuncion(leerConfigFeatures(doc), 'muestras'), estado)
    assert.equal(estadoFuncion(leerConfigFeatures(doc), 'cotizaciones'), 'piloto')
  }
  assert.deepEqual(doc.piloto, ['cotizaciones', 'muestras'])
})

test('puerta: la lista deja entrar a los aprobados; abierta, a todos menos los rechazados', () => {
  assert.deepEqual(['APROBADO', 'PENDIENTE', null, 'RECHAZADO'].map(e => puertaDe('lista', e)), ['entra', 'espera', 'espera', 'rechazado'])
  assert.deepEqual(['APROBADO', 'PENDIENTE', null, 'RECHAZADO'].map(e => puertaDe('abierto', e)), ['entra', 'entra', 'entra', 'rechazado'])
  assert.equal(leerConfigFeatures({ acceso: 'otro' }).acceso, 'abierto')
  assert.equal(leerConfigFeatures({ ingresoWhatsapp: 'enviado' }).ingresoWhatsapp, 'enviado')
  assert.equal(leerConfigFeatures({ ingresoWhatsapp: true }).ingresoWhatsapp, 'entrante')
})

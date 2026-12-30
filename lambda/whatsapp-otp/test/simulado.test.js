'use strict'
const test = require('node:test')
const assert = require('node:assert/strict')
const { esSimulado, esDePrueba, leerModo } = require('../entrante')

test('la simulación solo existe en el proyecto de QA', () => {
  assert.equal(esSimulado({ WA_SIMULADO: '1', FIREBASE_PROJECT_ID: 'alpaso-app' }), true)
  assert.equal(esSimulado({ WA_SIMULADO: '1', FIREBASE_PROJECT_ID: 'tunay-wasi' }), false)
  assert.equal(esSimulado({ FIREBASE_PROJECT_ID: 'alpaso-app' }), false)
})
test('solo celulares de prueba', () => {
  for (const n of ['900000123', '+51 900 000 123']) assert.equal(esDePrueba(n), true, n)
  for (const n of ['987654321', '900001123', '9000001234', '', undefined]) assert.equal(esDePrueba(n), false, String(n))
})
test('en producción /wa/simular no hace nada, y en QA rechaza celulares reales', async () => {
  const { simular, initLogin } = require('../handler')
  const antes = { ...process.env }
  try {
    Object.assign(process.env, { WA_SIMULADO: '1', FIREBASE_PROJECT_ID: 'tunay-wasi' })
    assert.equal((await simular({ body: '{"codigo":"CAFE-AB12CD34","celular":"900000123"}' })).statusCode, 404)
    process.env.FIREBASE_PROJECT_ID = 'alpaso-app'
    assert.equal((await simular({ body: '{"codigo":"CAFE-AB12CD34","celular":"987654321"}' })).statusCode, 400)
    // Con «enviado» elegido por el admin tampoco se envía
    assert.equal(await leerModo({ collection() { throw new Error('no debe leer') } }), 'entrante')
    assert.equal(typeof initLogin, 'function')
  } finally { for (const k of ['WA_SIMULADO', 'FIREBASE_PROJECT_ID']) antes[k] === undefined ? delete process.env[k] : process.env[k] = antes[k] }
})

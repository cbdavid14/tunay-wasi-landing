'use strict'
// firestore.rules contra el emulador de Firestore, sin dependencias (API REST del emulador):
// nadie más que el servidor escribe el puntaje del caficultor, y el comprador puede calificar.
//   firebase emulators:exec --only firestore --project demo-puntaje "node --test test/reglas-puntaje.emulador.test.js"
const test = require('node:test')
const assert = require('node:assert')
const { readFileSync } = require('node:fs')
const path = require('node:path')

const HOST = process.env.FIRESTORE_EMULATOR_HOST
const PROYECTO = 'demo-puntaje-reglas'
const BASE = `http://${HOST}/v1/projects/${PROYECTO}/databases/(default)/documents`

// Token sin firma, como los de @firebase/rules-unit-testing: el emulador no revisa la firma.
function token(uid) {
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url')
  const ahora = Math.floor(Date.now() / 1000)
  return `${b64({ alg: 'none', typ: 'JWT' })}.${b64({
    iss: `https://securetoken.google.com/${PROYECTO}`, aud: PROYECTO, iat: ahora, exp: ahora + 3600,
    sub: uid, user_id: uid, auth_time: ahora, firebase: { sign_in_provider: 'custom', identities: {} },
  })}.`
}

// Valores REST de Firestore para objetos simples (texto, enteros, decimales, booleanos, mapas).
function valor(v) {
  if (typeof v === 'string') return { stringValue: v }
  if (typeof v === 'boolean') return { booleanValue: v }
  if (Number.isInteger(v)) return { integerValue: String(v) }
  if (typeof v === 'number') return { doubleValue: v }
  return { mapValue: { fields: campos(v) } }
}
const campos = (o) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)]))

async function escribir(quien, ruta, datos, mascara) {
  const q = mascara ? '?' + mascara.map(m => `updateMask.fieldPaths=${encodeURIComponent(m)}`).join('&') : ''
  const r = await fetch(`${BASE}/${ruta}${q}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${quien === 'servidor' ? 'owner' : token(quien)}` },
    body: JSON.stringify({ fields: campos(datos) }),
  })
  return r.status
}

test('reglas del puntaje del caficultor', { skip: !HOST && 'sin emulador' }, async () => {
  const reglas = readFileSync(path.join(__dirname, '../../../firestore.rules'), 'utf8')
  const r = await fetch(`http://${HOST}/emulator/v1/projects/${PROYECTO}:securityRules`, {
    method: 'PUT', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rules: { files: [{ name: 'firestore.rules', content: reglas }] } }),
  })
  assert.strictEqual(r.status, 200, await r.text())

  const caf = { uid: 'caf1', rol: 'seller', nombre: 'Caf 1', caficultor: { region: 'Cusco', scoreConfianza: 4.5, totalCalificaciones: 2 } }
  assert.strictEqual(await escribir('servidor', 'one_usuarios/caf1', caf), 200)
  assert.strictEqual(await escribir('servidor', 'one_pedidos/TW-1', { negocioId: 'comp', logisticaStatus: 'entregado', recepcionConfirmada: true }), 200)

  // El comprador no puede escribir el puntaje (por eso lo recalcula la Lambda)
  assert.strictEqual(await escribir('comp', 'one_usuarios/caf1', { caficultor: { scoreConfianza: 5 } }, ['caficultor.scoreConfianza']), 403)
  // El caficultor tampoco puede subirse su propio puntaje, ni dentro de caficultor ni arriba
  assert.strictEqual(await escribir('caf1', 'one_usuarios/caf1', { caficultor: { scoreConfianza: 5 } }, ['caficultor.scoreConfianza']), 403)
  assert.strictEqual(await escribir('caf1', 'one_usuarios/caf1', { caficultor: { totalCalificaciones: 99 } }, ['caficultor.totalCalificaciones']), 403)
  assert.strictEqual(await escribir('caf1', 'one_usuarios/caf1', { scoreConfianza: 5 }, ['scoreConfianza']), 403)
  // ...pero sí edita el resto de su finca, aunque mande el puntaje sin cambiar
  assert.strictEqual(await escribir('caf1', 'one_usuarios/caf1', { caficultor: { region: 'Puno' } }, ['caficultor.region']), 200)
  assert.strictEqual(await escribir('caf1', 'one_usuarios/caf1',
    { caficultor: { region: 'Cusco', scoreConfianza: 4.5, totalCalificaciones: 2 } }, ['caficultor']), 200)
  // Una cuenta nueva no nace con puntaje
  assert.strictEqual(await escribir('caf2', 'one_usuarios/caf2', { uid: 'caf2', nombre: 'Caf 2', caficultor: { scoreConfianza: 5 } }), 403)
  assert.strictEqual(await escribir('caf2', 'one_usuarios/caf2', { uid: 'caf2', nombre: 'Caf 2', caficultor: { region: 'Junín' } }), 200)

  // El comprador califica y marca su pedido, como hacen la web y la app
  assert.strictEqual(await escribir('comp', 'one_calificaciones_caficultor/cal1',
    { pedidoId: 'TW-1', caficultorId: 'caf1', negocioId: 'comp', estrellas: 4 }), 200)
  assert.strictEqual(await escribir('comp', 'one_pedidos/TW-1', { calificado: true, calificacionId: 'cal1' }, ['calificado', 'calificacionId']), 200)
  // El servidor (cuenta de servicio) sí escribe el puntaje
  assert.strictEqual(await escribir('servidor', 'one_usuarios/caf1', { caficultor: { scoreConfianza: 4.3, totalCalificaciones: 3 } },
    ['caficultor.scoreConfianza', 'caficultor.totalCalificaciones']), 200)
})

// Requiere el emulador de Firestore (FIRESTORE_EMULATOR_HOST). Datos ficticios; SUNAT y Ficha RUC simulados.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { ejecutar } from '../job.mjs'
import { esRucValido } from '../reglas.mjs'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const ruc = base => [...'0123456789'].map(d => `${base}${d}`).find(esRucValido)

test('simulación, aprobación, rechazo, pendientes y pedidos en validación', { skip: !emulador && 'sin emulador' }, async () => {
  const db = getFirestore(initializeApp({ projectId: 'demo-b2b-job' }))
  const RUC_OK = ruc('2010000000'), RUC_NO_EXISTE = ruc('2020000000'), RUC_BAJA = ruc('2030000000')
  const comprador = (r, extra = {}) => ({
    rol: 'buyer_b2b', nombre: 'Compras',
    empresa: { ruc: r, razonSocial: 'Cafetería Prueba S.A.C.', fichaRucUrl: `ficha-${r}`, estadoAprobacion: 'PENDING_APPROVAL', ...extra },
  })
  await db.doc('one_usuarios/bueno').set(comprador(RUC_OK))
  await db.doc('one_usuarios/noexiste').set(comprador(RUC_NO_EXISTE))
  await db.doc('one_usuarios/baja').set(comprador(RUC_BAJA))
  await db.doc('one_usuarios/sinpedido').set({ rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' } })
  await db.doc('one_usuarios/yaaprobado').set(comprador(RUC_OK, { estadoAprobacion: 'APPROVED' }))
  await db.doc('one_pedidos/P1').set({ negocioId: 'bueno', validacionB2b: 'PENDIENTE_VALIDACION', caficultorIds: ['caf1'], pagoStatus: 'pendiente' })

  const padron = new Map([
    [RUC_OK, { nombre: 'CAFETERIA PRUEBA SAC', estado: 'ACTIVO', condicion: 'HABIDO' }],
    [RUC_BAJA, { nombre: 'CAFETERIA PRUEBA SAC', estado: 'BAJA DE OFICIO', condicion: 'HABIDO' }],
  ])
  const leerFicha = async e => [`RUC ${e.ruc}`, 'CAFETERIA PRUEBA S.A.C.']
  const correr = extra => ejecutar({ db, leerFicha, consultarPadron: async () => padron, aplicar: true, ...extra })
  const leer = async ruta => (await db.doc(ruta).get()).data()

  const sim = await correr({ aplicar: false })
  assert.deepEqual([sim.empresas, sim.sinPrimerPedido, sim.aprobadas, sim.rechazadas, sim.pendientes], [5, 1, 1, 1, 1])
  assert.equal((await leer('one_usuarios/bueno')).empresa.estadoAprobacion, 'PENDING_APPROVAL')
  assert.equal((await db.collection('one_b2b_revisiones').get()).size, 0)

  const sinLector = await correr({ leerFicha: null, uid: 'bueno' })
  assert.deepEqual([sinLector.evaluadas, sinLector.pendientes], [1, 1])

  const real = await correr()   // reintenta lo pendiente por falta de lector
  assert.deepEqual([real.aprobadas, real.rechazadas, real.pendientes], [1, 1, 1])
  const bueno = (await leer('one_usuarios/bueno')).empresa
  assert.deepEqual([bueno.estadoAprobacion, bueno.aprobadoPor], ['APPROVED', 'auto'])
  const p1 = await leer('one_pedidos/P1')
  assert.equal(p1.validacionB2b, 'APROBADA')
  assert.equal(p1.pagoStatus, 'pendiente')   // el job no cobra
  const noexiste = (await leer('one_usuarios/noexiste')).empresa
  assert.deepEqual([noexiste.estadoAprobacion, noexiste.motivoRechazo], ['REJECTED', 'RUC_NO_FIGURA_EN_SUNAT'])
  assert.equal((await leer('one_usuarios/baja')).empresa.estadoAprobacion, 'PENDING_APPROVAL')   // B2B-08: decide el admin

  // Sin cambios no se repite nada; el rechazado que envía otro RUC se revisa de nuevo
  assert.equal((await correr()).evaluadas, 0)
  await db.doc('one_usuarios/noexiste').update({ 'empresa.ruc': RUC_OK, 'empresa.fichaRucUrl': 'ficha-nueva' })
  assert.equal((await correr()).aprobadas, 1)
})

test('con configurations/features.b2b en false el job no revisa ni cambia nada', { skip: !emulador && 'sin emulador' }, async () => {
  const db = getFirestore(initializeApp({ projectId: 'demo-b2b-job-apagado' }, 'b2b-apagado'))
  const RUC_OK = ruc('2010000000')
  await db.doc('configurations/features').set({ b2b: false })
  await db.doc('one_usuarios/pendiente').set({
    rol: 'buyer_b2b',
    empresa: { ruc: RUC_OK, razonSocial: 'Cafetería Prueba S.A.C.', fichaRucUrl: 'ficha', estadoAprobacion: 'PENDING_APPROVAL' },
  })
  const resumen = await ejecutar({
    db, aplicar: true,
    leerFicha: async () => [`RUC ${RUC_OK}`, 'CAFETERIA PRUEBA S.A.C.'],
    consultarPadron: async () => new Map([[RUC_OK, { nombre: 'CAFETERIA PRUEBA SAC', estado: 'ACTIVO', condicion: 'HABIDO' }]]),
  })
  assert.equal(resumen.modo, 'APAGADO')
  assert.equal(resumen.errores, 0)
  assert.equal((await db.doc('one_usuarios/pendiente').get()).data().empresa.estadoAprobacion, 'PENDING_APPROVAL')
  assert.equal((await db.collection('one_b2b_revisiones').get()).size, 0)
})

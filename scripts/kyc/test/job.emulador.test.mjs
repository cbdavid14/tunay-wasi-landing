// Requiere el emulador de Firestore (FIRESTORE_EMULATOR_HOST). Datos ficticios; fotos y SUNAT simulados.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initializeApp } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { ejecutar } from '../job.mjs'

const emulador = process.env.FIRESTORE_EMULATOR_HOST

test('simulación, aprobación, rechazo, pendientes e historial', { skip: !emulador && 'sin emulador' }, async () => {
  const db = getFirestore(initializeApp({ projectId: 'demo-kyc-job' }))
  const seller = (dni, yape, extra = {}) => ({
    rol: 'seller', nombre: 'Ana Quispe Rojas', estadoKyc: 'PENDING_REVIEW',
    fotoDniUrl: `dni-${dni}`, fotoSelfieUrl: `selfie-${dni}`,
    caficultor: { region: 'Cajamarca', distrito: 'Jaén', activo: false, dni, tipoRegistroCaficultor: 'SOLO_DNI', cci: yape.padStart(20, '0') },
    ...extra,
  })
  const reservar = (dni, uid) => db.doc(`one_documentos/DNI_SELLER_${dni}`).set({ uid })
  await db.doc('one_usuarios/bueno').set(seller('11111111', '987000001'))
  await db.doc('one_usuarios/malo').set(seller('22222222', '987000002'))   // sin reserva de DNI
  await db.doc('one_usuarios/autoaprobado').set(seller('33333333', '987000003', { estadoKyc: 'ACTIVO' }))
  await db.doc('one_usuarios/porlogin').set({ rol: 'seller', nombre: 'Sin Fotos', caficultor: {} })
  await reservar('11111111', 'bueno')

  const analizarFotos = async p => ({ mismaImagen: false, similitud: 99, rostrosEnSelfie: 2, lineasDni: [p.caficultor.dni, 'ANA QUISPE ROJAS'] })
  const correr = extra => ejecutar({ db, analizarFotos, consultarPadron: async () => new Map(), aplicar: true, ...extra })
  const leer = async ruta => (await db.doc(ruta).get()).data()
  const historial = async uid => (await db.collection('one_kyc_revisiones').orderBy('fecha').get()).docs.map(d => d.data()).filter(r => r.uid === uid)

  const sim = await correr({ aplicar: false })
  assert.deepEqual([sim.aprobados, sim.rechazados, sim.sinEstadoDeRevision, sim.activosSinRegistro], [1, 1, 1, 1])
  assert.equal((await leer('one_usuarios/bueno')).estadoKyc, 'PENDING_REVIEW')
  assert.equal((await db.collection('one_kyc_revisiones').get()).size, 0)

  const sinFacial = await correr({ analizarFotos: null })
  assert.deepEqual([sinFacial.aprobados, sinFacial.rechazados, sinFacial.pendientes], [0, 1, 1])

  const real = await correr()   // reintenta lo pendiente; no repite lo rechazado sin cambios
  assert.deepEqual([real.evaluados, real.aprobados], [1, 1])
  const bueno = await leer('one_usuarios/bueno')
  assert.equal(bueno.estadoKyc, 'ACTIVO')
  assert.equal(bueno.caficultor.activo, true)
  assert.equal(bueno.caficultor.dni, '11111111')
  assert.deepEqual((await historial('bueno')).map(r => r.resultado), ['PENDIENTE', 'APROBADO'])
  assert.deepEqual((await historial('bueno'))[1].criteriosPendientes, [])
  const malo = (await historial('malo'))[0]
  assert.equal(malo.resultado, 'RECHAZADO')
  assert.deepEqual(malo.pasos.find(p => p.id === 'DNI'), { id: 'DNI', estado: 'NO_CUMPLE', motivos: ['DNI_SIN_RESERVA'] })
  assert.equal((await leer('one_usuarios/malo')).estadoKyc, 'RECHAZADO')

  // El rechazado corrige el problema y cambia un dato: se revisa de nuevo y se aprueba
  await reservar('22222222', 'malo')
  await db.doc('one_usuarios/malo').update({ 'caficultor.distrito': 'San Ignacio' })
  assert.equal((await correr()).aprobados, 1)

  // Un rechazo del admin no lo deshace el job
  await db.doc('one_usuarios/malo').update({ estadoKyc: 'RECHAZADO', 'caficultor.distrito': 'Otro' })
  await db.collection('one_kyc_revisiones').add({ uid: 'malo', origen: 'ADMIN', resultado: 'RECHAZADO', fecha: FieldValue.serverTimestamp() })
  assert.equal((await correr()).evaluados, 0)

  // Alta solo con DNI: un RUC guardado en la cuenta no cambia nada ni se consulta el padrón
  await db.doc('one_usuarios/conruc').set(seller('55555555', '987000005', { caficultor: {
    region: 'Cajamarca', distrito: 'Jaén', activo: false, dni: '55555555', ruc: '20131312955',
  } }))
  await reservar('55555555', 'conruc')
  const alta = await correr({ consultarPadron: async () => assert.fail('el alta no consulta SUNAT') })
  assert.deepEqual([alta.aprobados, alta.rechazados, alta.errores], [1, 0, 0])
  assert.equal((await leer('one_usuarios/conruc')).estadoKyc, 'ACTIVO')
  await db.doc('one_usuarios/conruc').delete()
  // Cuenta de Cloudinary mal configurada: pendiente (no rechazado), con error, y se reintenta al corregirla
  await db.doc('one_usuarios/foto').set(seller('66666666', '987000006'))
  await reservar('66666666', 'foto')
  const malConfigurado = await correr({
    analizarFotos: async () => { throw Object.assign(new Error('x'), { motivo: 'FOTO_ORIGEN_NO_PERMITIDO' }) },
  })
  assert.deepEqual([malConfigurado.pendientes, malConfigurado.rechazados, malConfigurado.errores], [1, 0, 1])
  assert.equal((await leer('one_usuarios/foto')).estadoKyc, 'PENDING_REVIEW')
  assert.equal((await correr()).aprobados, 1)

  // Modo de prueba: aprueba sin analizar fotos y deja constancia; los demás criterios siguen valiendo
  await db.doc('one_usuarios/sinrostro').set(seller('77777777', '987000007'))
  await reservar('77777777', 'sinrostro')
  await db.doc('one_usuarios/sinreserva2').set(seller('88888888', '987000008'))
  const prueba = await correr({ omitirRostro: true, analizarFotos: async () => assert.fail('no debe analizar fotos') })
  assert.deepEqual([prueba.aprobados, prueba.rechazados, prueba.errores], [1, 1, 0])
  const registro = (await historial('sinrostro'))[0]
  assert.equal(registro.rostroOmitido, true)
  assert.deepEqual(registro.criteriosPendientes, [])
  assert.equal(registro.pasos.find(p => p.id === 'IDENTIDAD').estado, 'OMITIDO')
  await assert.rejects(ejecutar({ db: { projectId: 'tunay-wasi' }, omitirRostro: true, aplicar: true }), /No se puede omitir/)

  // Si el perfil cambia mientras se analiza, no se decide
  await db.doc('one_usuarios/cambia').set(seller('44444444', '987000004'))
  await reservar('44444444', 'cambia')
  const carrera = await correr({
    analizarFotos: async p => { await db.doc('one_usuarios/cambia').update({ 'caficultor.cci': '9'.repeat(20) }); return analizarFotos(p) },
  })
  assert.deepEqual([carrera.aprobados, carrera.errores], [0, 1])
  assert.equal((await historial('cambia')).length, 0)
  assert.equal((await correr()).aprobados, 1)
})

test('habilitación de tostado: el job revisa el RUC, rechaza o lo deja al admin', { skip: !emulador && 'sin emulador' }, async () => {
  const db = getFirestore(initializeApp({ projectId: 'demo-kyc-hab' }, 'hab'))
  const leer = async uid => (await db.doc(`one_usuarios/${uid}`).get()).data().caficultor
  const caf = (dni, ruc, extra = {}) => ({
    rol: 'seller', nombre: 'Rosa Huamán Torres', estadoKyc: 'ACTIVO',
    caficultor: {
      region: 'Junín', distrito: 'Satipo', activo: true, dni, tipoRegistroCaficultor: 'SOLO_DNI',
      tostadoValidationStatus: 'PENDING_REVIEW',
      habilitacionTostado: { ruc, razonSocial: 'Rosa Huamán Torres', registroSanitarioDigesa: 'R-123' },
      ...extra,
    },
  })
  const ruc10 = dni => { const base = `10${dni}`; const f = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
    const r = 11 - ([...base].reduce((s, d, i) => s + Number(d) * f[i], 0) % 11); return base + (r === 10 ? 0 : r === 11 ? 1 : r) }
  await db.doc('one_usuarios/ok').set(caf('41234567', ruc10('41234567')))
  await db.doc('one_usuarios/ajeno').set(caf('42345678', ruc10('41111111')))           // RUC 10 de otro DNI
  await db.doc('one_usuarios/malformado').set(caf('43456789', '1234'))
  await db.doc('one_usuarios/sinalta').set(caf('44567890', ruc10('44567890'), {}))
  await db.doc('one_usuarios/sinalta').update({ estadoKyc: 'PENDING_REVIEW' })
  await db.doc('one_usuarios/inactivo').set(caf('45678901', ruc10('45678901')))
  await db.doc('one_usuarios/aprobada').set(caf('46789012', ruc10('46789012'), { tostadoValidationStatus: 'APPROVED' }))

  const padron = new Map([
    [ruc10('41234567'), { estado: 'ACTIVO', condicion: 'HABIDO', nombre: 'HUAMAN TORRES ROSA' }],
    [ruc10('44567890'), { estado: 'ACTIVO', condicion: 'HABIDO', nombre: 'HUAMAN TORRES ROSA' }],
    [ruc10('47890123'), { estado: 'ACTIVO', condicion: 'HABIDO', nombre: 'HUAMAN TORRES ROSA' }],
    [ruc10('45678901'), { estado: 'BAJA DE OFICIO', condicion: 'HABIDO', nombre: 'HUAMAN TORRES ROSA' }],
  ])
  const consultas = []
  const correr = extra => ejecutar({
    db, analizarFotos: null, aplicar: true,
    consultarPadron: async rucs => { consultas.push(...rucs); return padron }, ...extra,
  })

  const r = await correr()
  assert.equal(r.habilitaciones.porRevisar, 5)
  assert.equal(r.errores, 0)
  assert.ok(!consultas.includes('1234'), 'un RUC mal escrito no se consulta')
  assert.equal(r.habilitaciones.rucOk, 1)
  assert.equal(r.habilitaciones.enEspera, 1)   // identidad sin aprobar
  assert.equal(r.habilitaciones.rechazadas, 3)

  const ok = await leer('ok')
  assert.equal(ok.tostadoValidationStatus, 'PENDING_REVIEW', 'el job nunca aprueba: DIGESA lo revisa el admin')
  assert.equal(ok.habilitacionTostado.revisionRuc.resultado, 'RUC_OK')
  for (const uid of ['ajeno', 'malformado', 'inactivo']) {
    const c = await leer(uid)
    assert.equal(c.tostadoValidationStatus, 'REJECTED', uid)
    assert.equal(c.habilitacionTostado.revisadoPor, 'job-kyc')
    assert.ok(c.habilitacionTostado.motivoRechazo.length > 10)
  }
  assert.ok((await leer('ajeno')).habilitacionTostado.revisionRuc.motivos.includes('RUC_NO_CORRESPONDE_AL_DNI'))
  const espera = await leer('sinalta')
  assert.equal(espera.tostadoValidationStatus, 'PENDING_REVIEW')
  assert.equal(espera.habilitacionTostado.revisionRuc, undefined)
  assert.equal((await leer('aprobada')).habilitacionTostado.revisionRuc, undefined)
  // El alta (flujo 1) no se toca
  assert.equal((await db.doc('one_usuarios/ok').get()).data().estadoKyc, 'ACTIVO')

  // Sin cambios no se revisa otra vez; SUNAT caído deja en espera sin rechazar
  const segunda = await correr()
  assert.equal(segunda.habilitaciones.porRevisar, 1)   // solo la que quedó en espera
  await db.doc('one_usuarios/nuevo').set(caf('47890123', ruc10('47890123')))
  const caida = await correr({ consultarPadron: async () => { throw new Error('caído') } })
  assert.equal(caida.habilitaciones.rechazadas, 0)
  assert.equal((await leer('nuevo')).tostadoValidationStatus, 'PENDING_REVIEW')
  assert.equal((await leer('nuevo')).habilitacionTostado.revisionRuc, undefined)
})

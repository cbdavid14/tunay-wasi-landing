// firestore.rules contra el emulador — TRIB-01: habilitación para vender café tostado o molido.
// El dueño solo la envía a revisión; el admin la aprueba o rechaza; sin aprobación, un lote de
// tostado o molido se queda en borrador.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, updateDoc, getDoc, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-tostado-rules',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.clearFirestore()   // los ids fijos de las revisiones no sirven dos veces
})
after(async () => { await env?.cleanup() })

const como = (uid, token = {}) => env.authenticatedContext(uid, token).firestore()
const admin = () => como('jefe', { email: 'tunaywasi@gmail.com', email_verified: true })
const anonimo = () => env.unauthenticatedContext().firestore()
const perfil = (uid, caf = {}) => ({ uid, rol: 'seller', nombre: 'María', estadoKyc: 'ACTIVO', caficultor: { activo: true, dni: '45678912', ...caf } })
async function sembrar(uid, datos) {
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', uid), datos)
    // REG-01/02: los documentos del envío ya están a nombre de quien los envía
    for (const clave of ['DNI_45678912', 'RUC_10456789124']) await setDoc(doc(db, 'one_documentos', clave), { uid })
  })
}
const habilitacion = (uid, extra = {}) => ({
  ruc: '10456789124', razonSocial: 'QUISPE MAMANI MARIA', registroSanitarioDigesa: 'J1234567N',
  certificadoPath: `privado/digesa/${uid}/1.jpg`, certificadoTipo: 'image/jpeg', enviadoAt: serverTimestamp(), ...extra,
})
const enviar = (db, uid, hab = habilitacion(uid), status = 'PENDING_REVIEW') => updateDoc(doc(db, 'one_usuarios', uid), {
  'caficultor.tostadoValidationStatus': status,
  'caficultor.habilitacionTostado': hab,
  updatedAt: serverTimestamp(),
})

test('el dueño envía su habilitación a revisión, sin aprobarse', opciones, async () => {
  await sembrar('a', perfil('a'))
  const db = como('a')
  await assertFails(enviar(db, 'a', habilitacion('a'), 'APPROVED'))
  await assertFails(enviar(db, 'a', habilitacion('a', { certificadoPath: 'privado/digesa/otro/1.jpg' })))
  await assertFails(enviar(db, 'a', habilitacion('a', { ruc: '15456789124' })))
  await assertFails(enviar(db, 'a', habilitacion('a', { revisadoPor: 'yo@tunaywasi.pe' })))
  await assertFails(enviar(db, 'a', habilitacion('a', { enviadoAt: '2026-01-01' })))
  await assertSucceeds(enviar(db, 'a'))
  // En revisión: no puede cambiar los datos ni aprobarse
  await assertFails(updateDoc(doc(db, 'one_usuarios', 'a'), { 'caficultor.habilitacionTostado.ruc': '20601234565' }))
  await assertFails(updateDoc(doc(db, 'one_usuarios', 'a'), { 'caficultor.tostadoValidationStatus': 'APPROVED' }))
  // Sigue pudiendo editar otros datos de su perfil
  await assertSucceeds(updateDoc(doc(db, 'one_usuarios', 'a'), { 'caficultor.numeroYape': '987654321' }))
  // Otro usuario no puede enviarla por él
  await assertFails(enviar(como('z'), 'a'))
})

test('el admin aprueba o rechaza; el dueño reenvía tras un rechazo', opciones, async () => {
  await sembrar('b', perfil('b', { tostadoValidationStatus: 'PENDING_REVIEW', habilitacionTostado: { ruc: '10456789124' } }))
  await assertFails(updateDoc(doc(como('x', { email: 'x@gmail.com', email_verified: true }), 'one_usuarios', 'b'),
    { 'caficultor.tostadoValidationStatus': 'APPROVED' }))
  await assertFails(updateDoc(doc(admin(), 'one_usuarios', 'b'), { 'caficultor.tostadoValidationStatus': 'APPROVED', nombre: 'Otro' }))
  await assertSucceeds(updateDoc(doc(admin(), 'one_usuarios', 'b'), {
    'caficultor.tostadoValidationStatus': 'REJECTED', 'caficultor.habilitacionTostado.motivoRechazo': 'El certificado está borroso', updatedAt: serverTimestamp(),
  }))
  await assertSucceeds(enviar(como('b'), 'b'))
  await assertSucceeds(updateDoc(doc(admin(), 'one_usuarios', 'b'), { 'caficultor.tostadoValidationStatus': 'APPROVED', updatedAt: serverTimestamp() }))
  // Aprobado: el dueño no reescribe sus datos sin volver a revisión
  await assertFails(updateDoc(doc(como('b'), 'one_usuarios', 'b'), { 'caficultor.habilitacionTostado.registroSanitarioDigesa': 'OTRO123' }))
})

test('los datos de la habilitación no son públicos', opciones, async () => {
  await sembrar('c', { uid: 'c', rol: 'seller', nombre: 'C', caficultor: { activo: true, habilitacionTostado: { ruc: '10456789124' } } })
  await sembrar('d', { uid: 'd', rol: 'seller', nombre: 'D', caficultor: { activo: true } })
  await assertFails(getDoc(doc(anonimo(), 'one_usuarios', 'c')))
  await assertSucceeds(getDoc(doc(anonimo(), 'one_usuarios', 'd')))
  await assertSucceeds(getDoc(doc(como('c'), 'one_usuarios', 'c')))
})

const lote = (uid, extra = {}) => ({ caficultorId: uid, nombre: 'Lote', tipoCafe: 'tostado_grano', status: 'borrador', kgDisponibles: 10, ...extra })

test('sin aprobación, un lote de tostado o molido solo se guarda como borrador', opciones, async () => {
  await sembrar('e', perfil('e', { tostadoValidationStatus: 'PENDING_REVIEW' }))
  const db = como('e')
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'e1'), lote('e')))
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'e2'), lote('e', { tipoCafe: 'cafe_verde', status: 'en_revision' })))
  await assertFails(setDoc(doc(db, 'one_productos', 'e3'), lote('e', { status: 'en_revision' })))
  await assertFails(setDoc(doc(db, 'one_productos', 'e4'), lote('e', { tipoCafe: 'tostado_molido', status: 'activo' })))
  await assertFails(updateDoc(doc(db, 'one_productos', 'e1'), { status: 'en_revision' }))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'e1'), { nombre: 'Lote editado' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'e2'), { tipoCafe: 'tostado_molido' }))   // verde publicado → molido
  // Lotes desde la app Android (status en inglés y campo tipo)
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'e5'), lote('e', { tipoCafe: 'tostado_grano', tipo: 'TYPE_B', status: 'draft' })))
  await assertFails(setDoc(doc(db, 'one_productos', 'e6'), { caficultorId: 'e', tipo: 'TYPE_C', status: 'pending_review' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'e5'), { status: 'pending_review' }))
})

test('con aprobación publica; los lotes que ya estaban activos siguen editables', opciones, async () => {
  await sembrar('f', perfil('f', { tostadoValidationStatus: 'APPROVED' }))
  await assertSucceeds(setDoc(doc(como('f'), 'one_productos', 'f1'), lote('f', { status: 'en_revision' })))
  // Lote antiguo de tostado, activo, de alguien sin habilitación: editar stock o pausarlo sigue funcionando
  await sembrar('g', perfil('g'))
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_productos', 'g1'), lote('g', { status: 'activo', kgReservados: 0 })))
  await assertSucceeds(updateDoc(doc(como('g'), 'one_productos', 'g1'), { kgDisponibles: 8 }))
  await assertSucceeds(updateDoc(doc(como('g'), 'one_productos', 'g1'), { status: 'pausado' }))
})

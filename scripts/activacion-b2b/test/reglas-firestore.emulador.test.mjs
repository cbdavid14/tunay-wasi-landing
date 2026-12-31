// firestore.rules contra el emulador: el admin decide sobre una empresa B2B solo dejando su revisión,
// y nadie más puede aprobarla (B2B-08).
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { addDoc, deleteDoc, doc, getDoc, setDoc, updateDoc, writeBatch, serverTimestamp, deleteField, collection } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-b2b-rules',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.clearFirestore()   // los ids fijos de las revisiones no sirven dos veces
})
after(async () => { await env?.cleanup() })

const como = (uid, token = {}) => env.authenticatedContext(uid, token).firestore()
const ADMIN = { uid: 'jefe', email: 'tunaywasi@gmail.com' }
const admin = () => como(ADMIN.uid, { email: ADMIN.email, email_verified: true })
const empresa = (extra = {}) => ({ ruc: '20123456786', razonSocial: 'Cafetería Prueba S.A.C.', fichaRucUrl: 'ficha', estadoAprobacion: 'PENDING_APPROVAL', ...extra })
async function sembrar(uid, extraEmpresa = {}) {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_usuarios', uid), { uid, rol: 'buyer_b2b', nombre: 'Compras', empresa: empresa(extraEmpresa) })
    await setDoc(doc(c.firestore(), 'one_pedidos', `P-${uid}`), { negocioId: uid, validacionB2b: 'PENDIENTE_VALIDACION', pagoStatus: 'pendiente', caficultorIds: ['caf1'] })
  })
}

// Lo mismo que escribe decidirSolicitudB2B en src/one/service.ts
function decision(db, uid, resultado, { mensaje = '', quien = ADMIN, revisionId, sinRevision = false, extraUsuario = {} } = {}) {
  const revision = revisionId ? doc(db, 'one_b2b_revisiones', revisionId) : doc(collection(db, 'one_b2b_revisiones'))
  const lote = writeBatch(db)
  if (!sinRevision) {
    lote.set(revision, { uid, origen: 'ADMIN', resultado, mensaje, pedidos: [`P-${uid}`], adminUid: quien.uid, adminEmail: quien.email, fecha: serverTimestamp() })
  }
  lote.update(doc(db, 'one_usuarios', uid), {
    'empresa.estadoAprobacion': resultado === 'APROBADO' ? 'APPROVED' : 'REJECTED',
    'empresa.aprobadoPor': quien.uid,
    'empresa.aprobadoAt': new Date().toISOString(),
    'empresa.motivoRechazo': resultado === 'APROBADO' ? deleteField() : mensaje,
    'empresa.revisionId': revision.id,
    updatedAt: serverTimestamp(),
    ...extraUsuario,
  })
  lote.update(doc(db, 'one_pedidos', `P-${uid}`), { validacionB2b: resultado === 'APROBADO' ? 'APROBADA' : 'RECHAZADA', updatedAt: serverTimestamp() })
  return lote.commit()
}

test('el admin aprueba o rechaza dejando su revisión', opciones, async () => {
  await sembrar('a')
  await assertSucceeds(decision(admin(), 'a', 'APROBADO'))
  await sembrar('b')
  await assertSucceeds(decision(admin(), 'b', 'RECHAZADO', { mensaje: 'La Ficha RUC no es legible' }))
  // Un rechazo (del job o del admin) se puede reconsiderar
  await assertSucceeds(decision(admin(), 'b', 'APROBADO'))
})

test('sin revisión, con motivo corto o reusando una revisión, se rechaza', opciones, async () => {
  await sembrar('c')
  await assertFails(decision(admin(), 'c', 'APROBADO', { sinRevision: true }))
  await assertFails(decision(admin(), 'c', 'RECHAZADO', { mensaje: 'no' }))
  await sembrar('d')
  await assertSucceeds(decision(admin(), 'd', 'RECHAZADO', { mensaje: 'RUC dado de baja en SUNAT', revisionId: 'rev-d' }))
  await assertFails(decision(admin(), 'd', 'APROBADO', { revisionId: 'rev-d' }))
  // Una empresa ya aprobada no se vuelve a decidir por aquí
  await assertFails(decision(admin(), 'a', 'RECHAZADO', { mensaje: 'Cambio de opinión del admin' }))
})

test('el admin no aprovecha la decisión para cambiar otros datos', opciones, async () => {
  await sembrar('e')
  await assertFails(decision(admin(), 'e', 'APROBADO', { extraUsuario: { rol: 'admin' } }))
  await assertFails(decision(admin(), 'e', 'APROBADO', { extraUsuario: { 'empresa.ruc': '20000000001' } }))
  await assertFails(decision(admin(), 'e', 'APROBADO', { quien: { uid: 'otro', email: ADMIN.email } }))
})

test('nadie más aprueba una empresa', opciones, async () => {
  await sembrar('f')
  // El dueño, aunque escriba una revisión
  await assertFails(decision(como('f'), 'f', 'APROBADO', { quien: { uid: 'f', email: 'f@x.pe' } }))
  await assertFails(updateDoc(doc(como('f'), 'one_usuarios', 'f'), { 'empresa.estadoAprobacion': 'APPROVED' }))
  // Un admin sin email verificado
  await assertFails(decision(como(ADMIN.uid, { email: ADMIN.email, email_verified: false }), 'f', 'APROBADO'))
  // Nadie edita ni borra el historial
  await sembrar('g')
  await assertSucceeds(decision(admin(), 'g', 'APROBADO', { revisionId: 'rev-g' }))
  await assertFails(updateDoc(doc(admin(), 'one_b2b_revisiones', 'rev-g'), { resultado: 'RECHAZADO' }))
})

// Regalos de las landings (src/one/publicas/Regalo.tsx): sin sesión, con celular o con correo
test('one_leads acepta celular o correo válidos y solo los lee el admin', opciones, async () => {
  const visita = env.unauthenticatedContext().firestore()
  const dejar = datos => addDoc(collection(visita, 'one_leads'), { nombre: 'Rosa', segmento: 'caficultor', canal: 'web', createdAt: serverTimestamp(), n8nStatus: 'no_aplica', ...datos })
  const guardado = await assertSucceeds(dejar({ celular: '987654321', novedades: false }))
  await assertSucceeds(dejar({ email: 'rosa@ejemplo.pe', segmento: 'b2c', novedades: true }))
  await assertSucceeds(dejar({ email: 'rosa@ejemplo.pe', segmento: 'b2b', empresa: 'Café', volumenMensual: 'menos-10kg', etapa: 'explorando' }))
  await assertFails(dejar({}))
  await assertFails(dejar({ celular: '12345' }))
  await assertFails(dejar({ celular: 987654321 }))
  await assertFails(dejar({ celular: '987654321', email: 5 }))
  await assertFails(dejar({ celular: '987654321', novedades: 'sí' }))
  await assertFails(dejar({ celular: '987654321', rol: 'admin' }))
  await assertFails(getDoc(doc(visita, 'one_leads', guardado.id)))
  await assertSucceeds(getDoc(doc(admin(), 'one_leads', guardado.id)))
  await assertFails(updateDoc(doc(admin(), 'one_leads', guardado.id), { nombre: 'Otra' }))
  // Solo el admin marca que ya lo contactó, con la hora del servidor, y puede deshacerlo
  const marcar = (db, datos) => updateDoc(doc(db, 'one_leads', guardado.id), datos)
  await assertFails(marcar(visita, { contactadoAt: serverTimestamp() }))
  await assertFails(marcar(como('otra', { email: 'otra@ejemplo.pe', email_verified: true }), { contactadoAt: serverTimestamp() }))
  await assertFails(marcar(admin(), { contactadoAt: 'ayer' }))
  await assertFails(marcar(admin(), { contactadoAt: serverTimestamp(), email: 'x@ejemplo.pe' }))
  await assertSucceeds(marcar(admin(), { contactadoAt: serverTimestamp() }))
  await assertSucceeds(marcar(admin(), { contactadoAt: null }))
  await assertFails(deleteDoc(doc(admin(), 'one_leads', guardado.id)))
  await assertFails(dejar({ celular: '987654321', contactadoAt: serverTimestamp() }))
})

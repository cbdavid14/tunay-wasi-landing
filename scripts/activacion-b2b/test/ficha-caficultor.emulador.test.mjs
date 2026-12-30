// firestore.rules contra el emulador: ficha pública del caficultor (one_caficultores/{uid}).
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, collection, query, where, writeBatch, arrayUnion, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env
before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-ficha',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const como = uid => env.authenticatedContext(uid).firestore()
const admin = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()
const FOTO = 'https://res.cloudinary.com/demo/image/upload/v1/a.jpg'
const ficha = (extra = {}, uid = 'caf') => ({
  uid, nombre: 'Pedro', visible: true, certsVerificadas: [], nombreFinca: 'Lomas', region: 'Puno', provincia: 'Sandia', distrito: 'Sandia',
  altitudMsnm: 1950, hectareas: 4.5, cultivaDesde: 2010, variedades: ['Typica'], procesos: ['Honey'], portadaUrl: FOTO, foto: '',
  frase: 'Hola', historia: '', impacto: '', fotos: [FOTO, FOTO], scoreConfianza: 4.5, totalCalificaciones: 2, ...extra,
})
const guardar = (datos, uid = 'caf', id = uid) => setDoc(doc(como(uid), 'one_caficultores', id), datos)

beforeEach(async () => {
  if (!emulador) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', 'caf'), { rol: 'seller', nombre: 'Pedro', kycDocs: { selfie: 'x' }, caficultor: { activo: true, scoreConfianza: 4.5, totalCalificaciones: 2 } })
    await setDoc(doc(db, 'one_usuarios', 'nuevo'), { rol: 'seller', nombre: 'Ana', caficultor: { activo: false } })
    await setDoc(doc(db, 'one_usuarios', 'compra'), { rol: 'buyer_b2c', nombre: 'Luis' })
  })
})

test('el caficultor aprobado publica la suya y la lee cualquiera', opciones, async () => {
  await assertSucceeds(guardar(ficha()))
  await assertSucceeds(guardar({ uid: 'caf', nombre: 'Pedro', visible: false, certsVerificadas: [] }))
  await assertSucceeds(guardar(ficha({ fotos: [], frase: 'x'.repeat(160) })))
  const visita = env.unauthenticatedContext().firestore()
  await assertSucceeds(getDoc(doc(visita, 'one_caficultores', 'caf')))
  await assertSucceeds(getDocs(query(collection(visita, 'one_caficultores'), where('visible', '==', true))))
})

test('nadie publica sin aprobación ni en nombre de otro', opciones, async () => {
  const sin = f => { const { scoreConfianza, totalCalificaciones, ...r } = f; return r }
  await assertFails(guardar(sin(ficha({ nombre: 'Ana' }, 'nuevo')), 'nuevo'))
  await assertFails(guardar(sin(ficha({ nombre: 'Luis' }, 'compra')), 'compra'))
  await assertFails(guardar(ficha(), 'nuevo', 'caf'))
  await assertFails(setDoc(doc(env.unauthenticatedContext().firestore(), 'one_caficultores', 'caf'), ficha()))
  await assertFails(deleteDoc(doc(como('caf'), 'one_caficultores', 'caf')))
})

test('rechaza datos personales, nombre o puntaje falsos, textos largos y fotos de fuera', opciones, async () => {
  for (const mal of [
    { dni: '12345678' }, { telefono: '999' }, { nombre: 'Otro' }, { uid: 'x' }, { scoreConfianza: 5 }, { totalCalificaciones: 99 },
    { frase: 'x'.repeat(161) }, { historia: 'x'.repeat(801) }, { impacto: 'x'.repeat(401) }, { altitudMsnm: 'alto' }, { visible: 'si' },
    { portadaUrl: 'https://otro.com/a.jpg' }, { foto: 'javascript:alert(1)' }, { fotos: [FOTO, 'https://otro.com/a.jpg'] }, { fotos: Array(9).fill(FOTO) },
  ]) await assertFails(guardar(ficha(mal)))
})

test('las certificaciones verificadas solo las agrega el admin; el dueño puede quitarlas', opciones, async () => {
  await assertFails(guardar(ficha({ certsVerificadas: ['UTZ'] })))
  await assertSucceeds(guardar(ficha()))
  await assertFails(updateDoc(doc(como('caf'), 'one_caficultores', 'caf'), { certsVerificadas: ['UTZ'] }))
  await assertSucceeds(updateDoc(doc(admin(), 'one_caficultores', 'caf'), { certsVerificadas: arrayUnion('UTZ') }))
  await assertSucceeds(guardar(ficha({ certsVerificadas: ['UTZ'], frase: 'Otra' })))
  await assertSucceeds(guardar(ficha({ certsVerificadas: [] })))
  await assertFails(guardar(ficha({ certsVerificadas: ['UTZ'] })))
})

test('al aprobar, el admin publica la ficha en la misma operación; al rechazar la borra', opciones, async () => {
  const db = admin()
  const b = writeBatch(db)
  b.update(doc(db, 'one_usuarios', 'nuevo'), { estadoKyc: 'ACTIVO', 'caficultor.activo': true, kycRevisionId: 'r1' })
  b.set(doc(db, 'one_kyc_revisiones', 'r1'), {
    uid: 'nuevo', nombre: 'Ana', origen: 'ADMIN', resultado: 'APROBADO', pasos: [], criteriosPendientes: [], mensaje: 'Revisado',
    adminUid: 'jefe', adminEmail: 'tunaywasi@gmail.com', fecha: serverTimestamp(),
  })
  b.set(doc(db, 'one_caficultores', 'nuevo'), { uid: 'nuevo', nombre: 'Ana', visible: false, certsVerificadas: [] })
  await assertSucceeds(b.commit())
  await assertSucceeds(deleteDoc(doc(db, 'one_caficultores', 'nuevo')))
})

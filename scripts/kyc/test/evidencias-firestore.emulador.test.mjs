// firestore.rules contra el emulador — evidencias por pasos: el nivel del lote lo pone solo el admin,
// Verificado+ exige ser Verificado, y lo verificado lo leen negocios aprobados, el dueño y el admin.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, query, where, getDocs, runTransaction, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env
before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({ projectId: 'demo-evidencias-rules', firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') } })
  await sembrar('one_usuarios', 'caf', { uid: 'caf', rol: 'seller', estadoKyc: 'ACTIVO', caficultor: { activo: true } })
  await sembrar('one_usuarios', 'neg', { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
  await sembrar('one_usuarios', 'pen', { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' } })
  await sembrar('one_usuarios', 'hog', { rol: 'buyer_b2c' })
})
after(async () => { await env?.cleanup() })
const como = (uid, token = {}) => env.authenticatedContext(uid, token).firestore()
const admin = () => como('jefe', { email: 'tunaywasi@gmail.com', email_verified: true })
const sembrar = (col, id, datos) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), col, id), datos))
const lote = (extra = {}) => ({ caficultorId: 'caf', nombre: 'Lote', tipoCafe: 'cafe_verde', status: 'activo', kgDisponibles: 10, kgReservados: 0, ...extra })
const ev = (productoId, nivel, extra = {}) => ({ productoId, nivel, caficultorId: 'caf', estado: 'PENDING_REVIEW', ...extra })
const N = n => ({ evidenciaNivel: n, evidenciaStatus: 'APPROVED' })

test('el dueño no puede ponerse el nivel', opciones, async () => {
  await sembrar('one_productos', 'a', lote())
  await sembrar('one_productos', 'v', lote(N('N2')))
  const db = como('caf')
  await assertFails(updateDoc(doc(db, 'one_productos', 'a'), N('N3')))
  await assertFails(updateDoc(doc(db, 'one_productos', 'a'), { evidenciaNivel: 'N2' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'v'), N('N3')))
  await assertFails(setDoc(doc(db, 'one_productos', 'b'), lote({ status: 'borrador', ...N('N3') })))
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'b'), lote({ status: 'borrador' })))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'v'), { kgDisponibles: 8 }))
  await assertFails(updateDoc(doc(como('neg'), 'one_productos', 'a'), N('N3')))
})

test('sube por pasos y solo de sus lotes', opciones, async () => {
  await sembrar('one_productos', 'c', lote())
  await sembrar('one_productos', 'c2', lote(N('N2')))
  await sembrar('one_productos', 'x', lote({ caficultorId: 'otro' }))
  const col = collection(como('caf'), 'one_evidencias')
  await assertSucceeds(addDoc(col, ev('c', 'N2')))
  await assertFails(addDoc(col, ev('c', 'N3')))
  await assertSucceeds(addDoc(col, ev('c2', 'N3')))
  await assertFails(addDoc(col, ev('x', 'N2')))
  await assertFails(addDoc(col, ev('noexiste', 'N2')))
  await assertFails(addDoc(col, ev('c', 'N2', { estado: 'APPROVED' })))
  await assertSucceeds(getDocs(query(col, where('productoId', '==', 'c'), where('caficultorId', '==', 'caf'))))
  await assertFails(getDocs(query(collection(como('neg'), 'one_evidencias'), where('productoId', '==', 'c'))))
})

test('el admin aprueba en una sola operación; nadie más escribe la ficha', opciones, async () => {
  await sembrar('one_productos', 'd', lote())
  await sembrar('one_evidencias', 'e1', ev('d', 'N2'))
  const db = admin()
  await assertSucceeds(runTransaction(db, async tx => {
    await tx.get(doc(db, 'one_productos', 'd')); await tx.get(doc(db, 'one_fichas_lote', 'd'))
    tx.update(doc(db, 'one_evidencias', 'e1'), { estado: 'APPROVED' })
    tx.set(doc(db, 'one_fichas_lote', 'd'), { productoId: 'd', caficultorId: 'caf', nivel: 'N2', documentos: [], datos: {} })
    tx.update(doc(db, 'one_productos', 'd'), { ...N('N2'), updatedAt: serverTimestamp() })
  }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'd'), { ...N('N3'), precioBaseKgCents: 1 }))
  for (const u of ['caf', 'neg']) await assertFails(updateDoc(doc(como(u), 'one_fichas_lote', 'd'), { nivel: 'N3' }))
  await assertFails(setDoc(doc(como('caf'), 'one_fichas_lote', 'c'), { caficultorId: 'caf', nivel: 'N3' }))
  await assertFails(deleteDoc(doc(como('caf'), 'one_fichas_lote', 'd')))
})

test('lo verificado lo leen negocios aprobados y el dueño, no el hogar', opciones, async () => {
  await sembrar('one_fichas_lote', 'f', { caficultorId: 'caf', nivel: 'N2' })
  const lee = db => getDoc(doc(db, 'one_fichas_lote', 'f'))
  await assertSucceeds(lee(como('caf'))); await assertSucceeds(lee(como('neg'))); await assertSucceeds(lee(admin()))
  await assertSucceeds(getDoc(doc(como('neg'), 'one_fichas_lote', 'sinficha')))
  for (const u of ['pen', 'hog', 'nadie']) await assertFails(lee(como(u)))
  await assertFails(lee(env.unauthenticatedContext().firestore()))
})

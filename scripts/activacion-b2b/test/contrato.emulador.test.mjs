// B2B-10 — La empresa firma el contrato una sola vez, con la hora del servidor, y después no lo cambia.
import { test, before, beforeEach, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { deleteField, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'

const opciones = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador de Firestore' }
const RUC = '20601234565', OTRO = '20551234567'
let env
before(async () => {
  if (opciones.skip) return
  env = await initializeTestEnvironment({
    projectId: 'demo-contrato',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })
beforeEach(async () => {
  if (opciones.skip) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_usuarios', 'emp'), { uid: 'emp', rol: 'buyer_b2b', nombre: 'emp', empresa: { ruc: RUC, razonSocial: 'X SAC', estadoAprobacion: 'PENDING_APPROVAL' } })
    await setDoc(doc(c.firestore(), 'one_documentos', `RUC_${RUC}`), { uid: 'emp' })
    await setDoc(doc(c.firestore(), 'one_usuarios', 'otra'), { uid: 'otra', rol: 'buyer_b2b', nombre: 'otra' })
  })
})
const ref = (uid = 'emp') => doc(env.authenticatedContext(uid).firestore(), 'one_usuarios', 'emp')
const firma = (x = {}) => ({ version: '1.4', nombre: 'Rosa Quispe', dni: '45678912', cargo: 'Representante legal', ruc: RUC, razonSocial: 'X SAC', firmadoAt: serverTimestamp(), ...x })
const firmar = (x, uid) => updateDoc(ref(uid), { 'empresa.contrato': firma(x) })

test('la empresa firma y nadie más ve ni firma por ella', opciones, async () => {
  await assertFails(firmar({}, 'otra'))
  await assertSucceeds(firmar())
  await assertSucceeds(getDoc(ref()))
  await assertFails(getDoc(ref('otra')))
})
test('datos incompletos o inventados no entran', opciones, async () => {
  for (const x of [{ version: '9' }, { dni: '123' }, { nombre: 'R' }, { cargo: 'Amigo' }, { ruc: OTRO }, { razonSocial: 'Otra SAC' }, { firmadoAt: new Date(0) }, { extra: 1 }]) await assertFails(firmar(x))
})
test('una vez firmado no se cambia ni se borra, pero el resto de la empresa sí se guarda', opciones, async () => {
  await assertSucceeds(firmar())
  await assertFails(firmar({ nombre: 'Otra Persona' }))
  await assertFails(updateDoc(ref(), { 'empresa.contrato.nombre': 'Otra Persona' }))
  await assertFails(updateDoc(ref(), { 'empresa.contrato': deleteField() }))
  await assertSucceeds(updateDoc(ref(), { 'empresa.cuentaBancaria': { numeroCuenta: '194' }, 'empresa.docs.enviadoAt': 'hoy' }))
})
test('si la empresa cambia de RUC, vuelve a firmar', opciones, async () => {
  await assertSucceeds(firmar())
  const db = env.authenticatedContext('emp').firestore()
  const lote = writeBatch(db)
  lote.set(doc(db, 'one_documentos', `RUC_${OTRO}`), { uid: 'emp', rol: 'buyer_b2b', tipo: 'RUC', createdAt: serverTimestamp() })
  lote.update(doc(db, 'one_usuarios', 'emp'), { 'empresa.ruc': OTRO, 'empresa.razonSocial': 'Y SAC' })
  await assertSucceeds(lote.commit())
  await assertSucceeds(firmar({ ruc: OTRO, razonSocial: 'Y SAC' }))
})

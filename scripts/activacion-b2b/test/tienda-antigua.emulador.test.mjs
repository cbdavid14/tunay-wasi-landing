// firestore.rules contra el emulador: los datos personales de la tienda antigua solo los lee el admin.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore'

const opciones = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador' }
const CERRADAS = ['caficultores', 'waitlist-b2c', 'waitlist-b2b', 'waitlist-caficultores', 'solicitudes_b2b', 'pedidos', 'contactos']
let env
before(async () => {
  if (opciones.skip) return
  env = await initializeTestEnvironment({ projectId: 'demo-tienda-antigua', firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') } })
  await env.withSecurityRulesDisabled(async c => { for (const x of CERRADAS) await setDoc(doc(c.firestore(), x, 'a'), { email: 'a@example.com' }) })
})
after(async () => { await env?.cleanup() })

test('ni un visitante ni una persona registrada leen correos, celulares o pedidos antiguos', opciones, async () => {
  for (const db of [env.unauthenticatedContext().firestore(), env.authenticatedContext('ana').firestore()]) {
    for (const x of CERRADAS) {
      await assertFails(getDoc(doc(db, x, 'a')))
      await assertFails(getDocs(collection(db, x)))
    }
    await assertFails(updateDoc(doc(db, 'pedidos', 'a'), { estado: 'pagado' }))
  }
})
test('el admin sí los lee', opciones, async () => {
  const db = env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()
  for (const x of ['caficultores', 'waitlist-b2c', 'pedidos']) await assertSucceeds(getDoc(doc(db, x, 'a')))
})

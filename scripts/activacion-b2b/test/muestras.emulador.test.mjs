// one_muestras: el comprador B2B aprobado crea con empresaId y buyerId; él y el caficultor la leen
// consultando por su campo; nadie más la lee.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDocs, query, where, collection, addDoc } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador de Firestore' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-muestras',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_usuarios', 'b2b'), { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
    await setDoc(doc(c.firestore(), 'one_usuarios', 'b2bpend'), { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' } })
  })
})
after(async () => { await env?.cleanup() })

const fs = uid => env.authenticatedContext(uid).firestore()
const base = { caficultorId: 'caf', loteId: 'L1', loteNombre: 'Lote', caficultorNombre: 'C', pesoGramos: 200, estado: 'solicitada' }

test('el B2B aprobado crea la muestra con empresaId y buyerId', opciones, async () => {
  await assertSucceeds(addDoc(collection(fs('b2b'), 'one_muestras'), { ...base, empresaId: 'b2b', buyerId: 'b2b', buyerNombre: 'E' }))
  await assertFails(addDoc(collection(fs('b2b'), 'one_muestras'), { ...base, empresaId: 'b2b', buyerId: 'otro' }))
  await assertFails(addDoc(collection(fs('b2bpend'), 'one_muestras'), { ...base, empresaId: 'b2bpend', buyerId: 'b2bpend' }))
})

test('comprador y caficultor consultan sus muestras; un tercero no', opciones, async () => {
  await assertSucceeds(getDocs(query(collection(fs('b2b'), 'one_muestras'), where('buyerId', '==', 'b2b'))))
  await assertSucceeds(getDocs(query(collection(fs('caf'), 'one_muestras'), where('caficultorId', '==', 'caf'))))
  await assertFails(getDocs(query(collection(fs('intruso'), 'one_muestras'), where('buyerId', '==', 'b2b'))))
})

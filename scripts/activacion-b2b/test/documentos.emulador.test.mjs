// REG-01/02 y TIPO-02 — Un DNI o RUC tiene una sola cuenta, venda o compre, y la de caficultor no compra.
import { test, before, beforeEach, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { deleteDoc, doc, getDoc, serverTimestamp, setDoc, updateDoc, writeBatch } from 'firebase/firestore'
import { clavesDe } from '../../../src/one/documentosBase.ts'

const opciones = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador de Firestore' }
const DNI = '45678912', RUC10 = '10456789124', RUC20 = '20601234565'
let env
before(async () => {
  if (opciones.skip) return
  env = await initializeTestEnvironment({
    projectId: 'demo-documentos',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })
beforeEach(async () => {
  if (opciones.skip) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    for (const [uid, rol] of [['caf', 'seller'], ['caf2', 'seller'], ['casa', 'buyer_b2c'], ['emp', 'buyer_b2b'], ['emp2', 'buyer_b2b']]) {
      await setDoc(doc(c.firestore(), 'one_usuarios', uid), { uid, rol, nombre: uid, ...(rol === 'seller' ? { caficultor: { activo: false } } : {}) })
    }
  })
})
const como = uid => env.authenticatedContext(uid).firestore()
const admin = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()

/** Lo mismo que guardarConDocumentos (src/one/documentos.ts) y que la app Android. */
function guardar(uid, documentos, campos, claves = clavesDe(documentos)) {
  const db = como(uid), lote = writeBatch(db)
  for (const c of claves) lote.set(doc(db, 'one_documentos', c), { uid, rol: 'x', tipo: c.slice(0, 3), createdAt: serverTimestamp() })
  lote.update(doc(db, 'one_usuarios', uid), campos)
  return lote.commit()
}
const dniCaf = uid => guardar(uid, { dni: DNI }, { 'caficultor.dni': DNI })
const dniCasa = uid => guardar(uid, { dni: DNI }, { 'consumidor.dni': DNI })
const empresa = (uid, ruc) => guardar(uid, { ruc }, { 'empresa.ruc': ruc, 'empresa.razonSocial': 'X SAC' })
const tostado = (uid, ruc) => guardar(uid, { ruc }, {
  'caficultor.tostadoValidationStatus': 'PENDING_REVIEW',
  'caficultor.habilitacionTostado': { ruc, razonSocial: 'X SAC', registroSanitarioDigesa: 'J1234567N', certificadoPath: `privado/digesa/${uid}/1.jpg`, enviadoAt: serverTimestamp() },
})

test('un DNI: ni dos caficultores, ni uno que vende y otro que compra', opciones, async () => {
  await assertSucceeds(dniCaf('caf'))
  await assertSucceeds(dniCaf('caf'))           // reintentar es válido
  await assertFails(dniCaf('caf2'))
  await assertFails(dniCasa('casa'))
})

test('dos envíos del mismo DNI a la vez: entra uno solo', opciones, async () => {
  const r = await Promise.allSettled([dniCaf('caf'), dniCaf('caf2'), dniCasa('casa')])
  if (r.filter(x => x.status === 'fulfilled').length !== 1) throw new Error('entró más de uno o ninguno')
})

test('sin reserva, el perfil no acepta el DNI ni el RUC', opciones, async () => {
  await assertFails(updateDoc(doc(como('caf'), 'one_usuarios', 'caf'), { 'caficultor.dni': DNI }))
  await assertFails(updateDoc(doc(como('casa'), 'one_usuarios', 'casa'), { 'consumidor.dni': DNI }))
  await assertFails(updateDoc(doc(como('casa'), 'one_usuarios', 'casa'), { dni: DNI }))
  await assertFails(updateDoc(doc(como('emp'), 'one_usuarios', 'emp'), { 'empresa.ruc': RUC20 }))
  await assertSucceeds(updateDoc(doc(como('casa'), 'one_usuarios', 'casa'), { nombre: 'Rosa' }))
})

test('un RUC: una sola empresa o un solo caficultor de tostado', opciones, async () => {
  await assertSucceeds(empresa('emp', RUC20))
  await assertFails(empresa('emp2', RUC20))
  await assertFails(tostado('caf', RUC20))
  await assertSucceeds(dniCaf('caf2'))
  await assertSucceeds(tostado('caf2', '20131312955'))
  await assertFails(tostado('caf', '20131312955'))
})

test('un RUC 10 es también el DNI de su titular', opciones, async () => {
  await assertFails(guardar('emp', {}, { 'empresa.ruc': RUC10 }, [`RUC_${RUC10}`]))   // falta el DNI
  await assertSucceeds(empresa('emp', RUC10))
  await assertFails(dniCaf('caf'))
  await assertFails(dniCasa('casa'))
})

test('el caficultor con RUC 10 usa su mismo DNI', opciones, async () => {
  await assertSucceeds(dniCaf('caf'))
  await assertSucceeds(tostado('caf', RUC10))
  await assertFails(empresa('emp', RUC10))
})

test('nadie aparta números ajenos, suelta el que usa ni consulta de quién es', opciones, async () => {
  const db = como('casa'), clave = doc(db, 'one_documentos', `DNI_${DNI}`)
  await assertFails(setDoc(clave, { uid: 'casa', rol: 'x', tipo: 'DNI', createdAt: serverTimestamp() }))
  await assertSucceeds(dniCasa('casa'))
  await assertFails(deleteDoc(clave))
  await assertFails(getDoc(doc(como('caf'), 'one_documentos', `DNI_${DNI}`)))
  // Corrige su número: el anterior queda libre para su verdadero dueño
  await assertSucceeds(guardar('casa', { dni: '11112222' }, { 'consumidor.dni': '11112222' }))
  await assertSucceeds(deleteDoc(clave))
  await assertSucceeds(dniCaf('caf'))
  // El admin puede consultar y liberar
  await assertSucceeds(getDoc(doc(admin(), 'one_documentos', `DNI_${DNI}`)))
  await assertSucceeds(deleteDoc(doc(admin(), 'one_documentos', `DNI_${DNI}`)))
})

test('ya aprobados, el DNI y el RUC no se cambian', opciones, async () => {
  await dniCaf('caf'); await empresa('emp', RUC20)
  await env.withSecurityRulesDisabled(async c => {
    await updateDoc(doc(c.firestore(), 'one_usuarios', 'caf'), { estadoKyc: 'ACTIVO' })
    await updateDoc(doc(c.firestore(), 'one_usuarios', 'emp'), { 'empresa.estadoAprobacion': 'APPROVED' })
  })
  await assertFails(guardar('caf', { dni: '11112222' }, { 'caficultor.dni': '11112222' }))
  await assertFails(empresa('emp', '20131312955'))
  await assertSucceeds(updateDoc(doc(como('emp'), 'one_usuarios', 'emp'), { 'empresa.dirFiscal': 'Av. Uno 1' }))
})

const pedido = (uid, n = 1, comprador) => ({
  negocioId: uid, caficultorId: 'otro', caficultorIds: ['otro'], rolComprador: 'buyer_b2c', ...(comprador ? { comprador } : {}),
  items: Array.from({ length: n }, (_, i) => ({ productoId: `L${i}`, caficultorId: 'otro', qty: 1, unitCents: 1000, subtotalCents: 1000 })),
  subtotalCents: 1000 * n, deliveryCents: 0, totalCents: 1000 * n, pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false,
})
test('compra: el caficultor no puede, y el consumidor solo con su DNI', opciones, async () => {
  const crear = (uid, id, d) => setDoc(doc(como(uid), 'one_pedidos', id), d)
  const con = documento => ({ nombre: 'Rosa', tipoDocumento: 'DNI', documento })
  await assertFails(crear('caf', 'P1', pedido('caf')))
  await dniCaf('caf')
  await assertFails(crear('casa', 'P2', pedido('casa', 1, con(DNI))))
  await assertFails(crear('casa', 'P3', pedido('casa', 1, con('11112222'))))
  await guardar('casa', { dni: '11112222' }, { 'consumidor.dni': '11112222' })
  await assertSucceeds(crear('casa', 'P4', pedido('casa', 10, con('11112222'))))   // 10 líneas: el máximo
  await assertSucceeds(crear('casa', 'P5', pedido('casa', 1, { nombre: 'Tom', tipoDocumento: 'Pasaporte', documento: 'AB1234' })))
})

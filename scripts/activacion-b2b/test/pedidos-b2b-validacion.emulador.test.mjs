// B2B-06 / SEC-02: una empresa sin aprobar solo crea su primer pedido en validación y no lo paga
// hasta que la aprueben. Una empresa aprobada compra normal. B2C no usa la marca de validación.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, updateDoc } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador de Firestore' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-pedidos-b2b-validacion',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', 'emp-pendiente'), { uid: 'emp-pendiente', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' } })
    await setDoc(doc(db, 'one_usuarios', 'emp-sin-empresa'), { uid: 'emp-sin-empresa', rol: 'buyer_b2b' })
    await setDoc(doc(db, 'one_usuarios', 'emp-rechazada'), { uid: 'emp-rechazada', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'REJECTED' } })
    await setDoc(doc(db, 'one_usuarios', 'emp-aprobada'), { uid: 'emp-aprobada', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
    await setDoc(doc(db, 'one_usuarios', 'cliente'), { uid: 'cliente', rol: 'buyer_b2c' })
  })
})
after(async () => { await env?.cleanup() })

const fs = uid => env.authenticatedContext(uid).firestore()

// Subtotal bajo el umbral del seguro de carga: sin seguro. B2B no paga envío.
function pedido(uid, { b2b = true, extra = {} } = {}) {
  return {
    negocioId: uid,
    caficultorIds: ['caf'],
    caficultorId: 'caf',
    items: [{ productoId: 'lote-1', caficultorId: 'caf', qty: 2, unitCents: 10000, subtotalCents: 20000 }],
    subtotalCents: 20000,
    deliveryCents: 0,
    seguroCargaCents: 0,
    totalCents: 20000,
    pagoStatus: 'pendiente',
    logisticaStatus: 'preparando',
    recepcionConfirmada: false,
    ...(b2b ? { rolComprador: 'buyer_b2b' } : {}),
    ...extra,
  }
}
const crear = (uid, id, datos) => setDoc(doc(fs(uid), 'one_pedidos', id), datos)

test('empresa sin aprobar: solo crea el pedido en validación', opciones, async () => {
  for (const uid of ['emp-pendiente', 'emp-sin-empresa', 'emp-rechazada']) {
    await assertFails(crear(uid, `P-${uid}-libre`, pedido(uid)))
    await assertFails(crear(uid, `P-${uid}-aprobada`, pedido(uid, { extra: { validacionB2b: 'APROBADA' } })))
    await assertSucceeds(crear(uid, `P-${uid}-valida`, pedido(uid, { extra: { validacionB2b: 'PENDIENTE_VALIDACION' } })))
  }
})

test('empresa aprobada: compra sin marca de validación', opciones, async () => {
  await assertSucceeds(crear('emp-aprobada', 'P-aprobada', pedido('emp-aprobada')))
  await assertFails(crear('emp-aprobada', 'P-aprobada-marca', pedido('emp-aprobada', { extra: { validacionB2b: 'PENDIENTE_VALIDACION' } })))
})

test('B2C no lleva la marca de validación B2B', opciones, async () => {
  await assertSucceeds(crear('cliente', 'P-cliente', pedido('cliente', { b2b: false })))
  await assertFails(crear('cliente', 'P-cliente-marca', pedido('cliente', { b2b: false, extra: { validacionB2b: 'PENDIENTE_VALIDACION' } })))
})

test('un pedido en validación o rechazado no se paga con comprobante', opciones, async () => {
  await env.withSecurityRulesDisabled(async c => {
    for (const [id, v] of [['P-v-pend', 'PENDIENTE_VALIDACION'], ['P-v-rech', 'RECHAZADA'], ['P-v-ok', 'APROBADA']]) {
      await setDoc(doc(c.firestore(), 'one_pedidos', id), pedido('emp-pendiente', { extra: { validacionB2b: v } }))
    }
  })
  const voucher = { pagoStatus: 'voucher_subido', voucherUrl: 'gs://demo/voucher.jpg' }
  await assertFails(updateDoc(doc(fs('emp-pendiente'), 'one_pedidos', 'P-v-pend'), voucher))
  await assertFails(updateDoc(doc(fs('emp-pendiente'), 'one_pedidos', 'P-v-rech'), voucher))
  await assertSucceeds(updateDoc(doc(fs('emp-pendiente'), 'one_pedidos', 'P-v-ok'), voucher))
})

test('el comprador no se cambia la marca de validación', opciones, async () => {
  await assertFails(updateDoc(doc(fs('emp-pendiente'), 'one_pedidos', 'P-v-pend'), { validacionB2b: 'APROBADA' }))
})

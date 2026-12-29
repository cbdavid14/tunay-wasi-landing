// OFR-06: al aceptar una oferta se crea el pedido con lo acordado en la última ronda, envío incluido.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, updateDoc, writeBatch } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador de Firestore' }
let env

const ENVIO = { modo: 'domicilio', direccion: 'Av. Prueba 1', costoCents: 2500, estado: 'tarifa' }
const cotizacion = envio => ({
  productoId: 'lote-1', negocioId: 'emp', caficultorId: 'caf', estado: 'RESPONDIDA', rondaActual: 1,
  rondas: [{ ronda: 1, autorRol: 'seller', kgSolicitados: 60, precioOfertadoCents: 2600, plazoEntrega: '', ...(envio ? { envio } : {}) }],
})

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-cotizaciones',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', 'emp'), { uid: 'emp', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
    for (const id of ['con-envio', 'otro-envio', 'total-falso']) await setDoc(doc(db, 'one_cotizaciones', id), cotizacion(ENVIO))
    for (const id of ['sin-envio', 'sin-envio-cobrado']) await setDoc(doc(db, 'one_cotizaciones', id), cotizacion())
    await setDoc(doc(db, 'one_cotizaciones', 'excede'), cotizacion({ ...ENVIO, costoCents: 200001 }))
  })
})
after(async () => { await env?.cleanup() })

const fs = uid => env.authenticatedContext(uid).firestore()
const CAFE = 156000
const SEGURO = 1560

function aceptar(uid, cotId, deliveryCents, extra = {}) {
  const db = fs(uid)
  const id = `P-${cotId}`
  const b = writeBatch(db)
  b.set(doc(db, 'one_pedidos', id), {
    id, origenCotizacion: cotId, negocioId: 'emp', caficultorId: 'caf', caficultorIds: ['caf'], rolComprador: 'buyer_b2b',
    items: [{ productoId: 'lote-1', caficultorId: 'caf', presentacion: '60kg', qty: 1, unitCents: CAFE, subtotalCents: CAFE }],
    subtotalCents: CAFE, deliveryCents, totalCents: CAFE + deliveryCents + SEGURO,
    seguroCargaCents: SEGURO, seguroCarga: { pct: 1, montoCents: SEGURO, estado: 'PENDIENTE' },
    metodoPago: 'transferencia', pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false, ...extra,
  })
  b.update(doc(db, 'one_cotizaciones', cotId), { estado: 'ACEPTADA', pedidoId: id, expiraAt: null })
  return b.commit()
}

test('aceptar: el envío del pedido es el acordado en la última ronda', opciones, async () => {
  await assertFails(aceptar('emp', 'otro-envio', 0))
  await assertFails(aceptar('emp', 'otro-envio', 1000))
  await assertFails(aceptar('emp', 'total-falso', 2500, { totalCents: CAFE }))
  await assertFails(aceptar('emp', 'excede', 200001))
  await assertSucceeds(aceptar('emp', 'con-envio', 2500))
})

test('oferta sin datos de envío (anterior o de Android): el pedido va sin costo de envío', opciones, async () => {
  await assertFails(aceptar('emp', 'sin-envio-cobrado', 2500))
  await assertSucceeds(aceptar('caf', 'sin-envio', 0))
})

test('método de pago: lo cambia solo el comprador, en pedidos de oferta y antes de pagar', opciones, async () => {
  await env.withSecurityRulesDisabled(async c => {
    const p = { negocioId: 'emp', caficultorId: 'caf', caficultorIds: ['caf'], metodoPago: 'transferencia', pagoStatus: 'pendiente', logisticaStatus: 'preparando' }
    const db = c.firestore()
    await setDoc(doc(db, 'one_pedidos', 'M-oferta'), { ...p, origenCotizacion: 'x' })
    await setDoc(doc(db, 'one_pedidos', 'M-checkout'), p)
    await setDoc(doc(db, 'one_pedidos', 'M-pagado'), { ...p, origenCotizacion: 'x', pagoStatus: 'verificado' })
  })
  const cambia = (uid, id, metodoPago) => updateDoc(doc(fs(uid), 'one_pedidos', id), { metodoPago })
  await assertFails(cambia('caf', 'M-oferta', 'culqi'))
  await assertFails(cambia('emp', 'M-oferta', 'efectivo'))
  await assertFails(cambia('emp', 'M-checkout', 'culqi'))
  await assertFails(cambia('emp', 'M-pagado', 'culqi'))
  await assertSucceeds(cambia('emp', 'M-oferta', 'culqi'))
})

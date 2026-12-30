// one_muestras (§10c): quién lee, qué exige la solicitud y qué paso puede dar cada parte.
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, getDocs, query, where, collection, updateDoc, writeBatch, serverTimestamp, Timestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador de Firestore' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-muestras',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const sinReglas = fn => env.withSecurityRulesDisabled(c => fn(c.firestore()))
const fs = uid => env.authenticatedContext(uid).firestore()
const MUESTRAS = { on: true, costo: 'pagada', precio: 15.5, peso: '200g', stock: 2 }

beforeEach(async () => {
  if (!emulador) return
  await env.clearFirestore()
  await sinReglas(async db => {
    await setDoc(doc(db, 'configurations', 'features'), { muestras: true, cotizaciones: true })
    await setDoc(doc(db, 'one_usuarios', 'b2b'), { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
    await setDoc(doc(db, 'one_usuarios', 'b2bpend'), { rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' } })
    await setDoc(doc(db, 'one_usuarios', 'caf'), { rol: 'seller', estadoKyc: 'ACTIVO' })
    const cot = { compradorId: 'b2b', caficultorId: 'caf', muestraLoteId: 'L1', venceMs: Date.now() + 3_600_000, agencias: {
      olva: { estado: 'precio', precioCents: 1000, cobrarCents: 1200 }, movil: { estado: 'similar', precioCents: 1000 }, shalom: { estado: 'sin_cobertura' },
    }, domicilio: { estado: 'precio', precioCents: 1800, cobrarCents: 2000 } }
    await setDoc(doc(db, 'one_cotizaciones_flete', 'c1'), cot)
    await setDoc(doc(db, 'one_cotizaciones_flete', 'otra'), { ...cot, compradorId: 'b2bpend' })
    await setDoc(doc(db, 'one_cotizaciones_flete', 'pedido'), { ...cot, muestraLoteId: 'L2' })
    await setDoc(doc(db, 'one_cotizaciones_flete', 'vencida'), { ...cot, venceMs: Date.now() - 1000 })
    await setDoc(doc(db, 'one_productos', 'L1'), { caficultorId: 'caf', status: 'activo', tipoCafe: 'verde', muestras: MUESTRAS })
  })
})

const nueva = (uid, cambios = {}) => ({
  buyerId: uid, empresaId: uid, buyerNombre: 'E', caficultorId: 'caf', caficultorNombre: 'C', loteId: 'L1', loteNombre: 'Lote',
  pesoGramos: 200, costoMuestraCents: 1550, envio: { modo: 'agencia', agenciaId: 'olva', costoCents: 1200, estado: 'tarifa', cotizacionId: 'c1' }, totalCents: 2750,
  metodoPago: 'transferencia', pagoStatus: 'pendiente', estado: 'pendiente', fechaSolicitud: 'x', createdAt: 'x', updatedAt: 'x', ...cambios,
})
/** Igual que solicitarMuestra(): crea la muestra y aparta una del lote. */
function pedir(uid, id, cambios, stock = 1) {
  const db = fs(uid)
  const b = writeBatch(db)
  b.set(doc(db, 'one_muestras', id), nueva(uid, cambios))
  if (stock !== null) b.update(doc(db, 'one_productos', 'L1'), { 'muestras.stock': stock, 'muestras.ultimaMuestraId': id, updatedAt: serverTimestamp() })
  return b.commit()
}
const poner = (id, cambios) => sinReglas(db => setDoc(doc(db, 'one_muestras', id), nueva('b2b', cambios)))
const mover = (uid, id, cambios) => updateDoc(doc(fs(uid), 'one_muestras', id), { ...cambios, updatedAt: 'y' })

test('solicitar: empresa aprobada, con los datos del lote y apartando stock', opciones, async () => {
  await assertFails(pedir('b2bpend', 'm0'))
  await assertFails(pedir('b2b', 'm0', {}, null))
  await assertFails(pedir('b2b', 'm0', {}, 2))
  await assertFails(pedir('b2b', 'm0', { costoMuestraCents: 0, totalCents: 1200 }))
  await assertFails(pedir('b2b', 'm0', { totalCents: 1 }))
  await assertFails(pedir('b2b', 'm0', { envio: { modo: 'agencia', agenciaId: 'olva', costoCents: 100, estado: 'tarifa', cotizacionId: 'c1' }, totalCents: 1650 }))
  await assertFails(pedir('b2b', 'm0', { pesoGramos: 500 }))
  await assertFails(pedir('b2b', 'm0', { estado: 'preparando' }))
  await assertFails(pedir('b2b', 'm0', { buyerId: 'otro' }))
  await assertSucceeds(pedir('b2b', 'm1'))
  await assertSucceeds(pedir('b2b', 'm2', { envio: { modo: 'domicilio', direccion: 'Av. 1', costoCents: 2000, estado: 'tarifa', cotizacionId: 'c1' }, totalCents: 3550 }, 0))
  await assertFails(pedir('b2b', 'm3', {}, -1))
})

test('interruptor muestras: apagado no se piden nuevas; en piloto solo las piden los pilotos', opciones, async () => {
  const poner = valores => sinReglas(db => setDoc(doc(db, 'configurations', 'features'), valores))
  await poner({})
  await assertFails(pedir('b2b', 'm1'))
  await poner({ muestras: false, piloto: ['muestras'] })
  await assertFails(pedir('b2b', 'm1'))
  await sinReglas(db => setDoc(doc(db, 'one_accesos', 'b2b'), { estado: 'APROBADO', piloto: true }))
  await assertSucceeds(pedir('b2b', 'm1'))
  // Apagada otra vez, la que está en curso sigue
  await poner({ muestras: false })
  await assertSucceeds(mover('caf', 'm1', { estado: 'por_pagar', fechaAceptada: 'y' }))
})

test('el stock de muestras no se toca sin una muestra propia de por medio', opciones, async () => {
  const lote = db => doc(db, 'one_productos', 'L1')
  await assertFails(updateDoc(lote(fs('b2b')), { 'muestras.stock': 1, updatedAt: serverTimestamp() }))
  await assertFails(updateDoc(lote(fs('b2b')), { 'muestras.precio': 0, updatedAt: serverTimestamp() }))
  await assertSucceeds(pedir('b2b', 'm1'))
  // Ya creada: no se puede volver a restar ni sumar con ella
  await assertFails(updateDoc(lote(fs('b2b')), { 'muestras.stock': 0, updatedAt: serverTimestamp() }))
  await assertFails(updateDoc(lote(fs('b2b')), { 'muestras.stock': 2, updatedAt: serverTimestamp() }))
  const cancelar = () => {
    const db = fs('b2b'), b = writeBatch(db)
    b.update(doc(db, 'one_muestras', 'm1'), { estado: 'cancelada', fechaCierre: 'z', updatedAt: 'z' })
    b.update(lote(db), { 'muestras.stock': 2, 'muestras.ultimaMuestraId': 'm1', updatedAt: serverTimestamp() })
    return b.commit()
  }
  await assertSucceeds(cancelar())
  await assertFails(cancelar())
})

test('comprador y caficultor consultan sus muestras; un tercero no', opciones, async () => {
  await assertSucceeds(getDocs(query(collection(fs('b2b'), 'one_muestras'), where('buyerId', '==', 'b2b'))))
  await assertSucceeds(getDocs(query(collection(fs('caf'), 'one_muestras'), where('caficultorId', '==', 'caf'))))
  await assertFails(getDocs(query(collection(fs('intruso'), 'one_muestras'), where('buyerId', '==', 'b2b'))))
})

test('el caficultor acepta, declina con motivo y registra el envío; no confirma el pago', opciones, async () => {
  await poner('m1')
  await assertFails(mover('caf', 'm1', { estado: 'preparando' }))
  await assertFails(mover('caf', 'm1', { estado: 'declinada' }))
  await assertFails(mover('b2b', 'm1', { estado: 'por_pagar' }))
  await assertSucceeds(mover('caf', 'm1', { estado: 'por_pagar', fechaAceptada: 'y' }))
  await assertFails(mover('caf', 'm1', { estado: 'preparando' }))
  await assertFails(mover('caf', 'm1', { pagoStatus: 'verificado' }))
  await poner('m2')
  await assertSucceeds(mover('caf', 'm2', { estado: 'declinada', motivoDeclinacion: 'No tengo muestras listas', fechaCierre: 'y' }))
  await poner('m3', { estado: 'preparando' })
  await assertFails(mover('caf', 'm3', { estado: 'despachada', agenciaEnvio: 'Shalom' }))
  await assertSucceeds(mover('caf', 'm3', { estado: 'despachada', agenciaEnvio: 'Shalom', codigoTracking: 'SH1', fechaDespachada: 'y' }))
  await assertSucceeds(mover('caf', 'm3', { codigoTracking: 'SH2' }))
  await assertFails(mover('caf', 'm3', { estado: 'recibida' }))
  // Sin nada que cobrar se salta el pago
  await poner('m4', { totalCents: 0 })
  await assertSucceeds(mover('caf', 'm4', { estado: 'preparando', fechaAceptada: 'y', fechaPreparando: 'y' }))
})

test('el negocio envía su pago pero no lo confirma, y no cancela con el pago en revisión', opciones, async () => {
  await poner('m1', { estado: 'por_pagar' })
  await assertFails(mover('b2b', 'm1', { estado: 'preparando' }))
  await assertFails(mover('b2b', 'm1', { pagoStatus: 'verificado' }))
  await assertFails(mover('b2b', 'm1', { totalCents: 1 }))
  await assertSucceeds(mover('b2b', 'm1', { metodoPago: 'culqi' }))
  await assertSucceeds(mover('b2b', 'm1', { metodoPago: 'yape' }))
  await assertFails(mover('b2b', 'm1', { metodoPago: 'efectivo' }))
  await assertSucceeds(mover('b2b', 'm1', { voucherUrl: 'https://x.pe/v.png', pagoStatus: 'voucher_subido' }))
  await assertFails(mover('b2b', 'm1', { estado: 'cancelada' }))
  await poner('m2', { estado: 'por_pagar', culqiCobroEnCursoAt: Timestamp.now() })
  await assertFails(mover('b2b', 'm2', { estado: 'cancelada' }))
  await poner('m3', { estado: 'por_pagar' })
  await assertSucceeds(mover('b2b', 'm3', { estado: 'cancelada', fechaCierre: 'y' }))
})

test('recibir, catar y descartar', opciones, async () => {
  await poner('m1', { estado: 'despachada' })
  await assertSucceeds(mover('b2b', 'm1', { estado: 'recibida', fechaRecibida: 'y' }))
  await assertFails(mover('b2b', 'm1', { estado: 'catada', cataPuntajeSca: 101 }))
  await assertFails(mover('b2b', 'm1', { estado: 'catada', cataPuntajeSca: 85, cataSabores: ['1', '2', '3', '4', '5', '6', '7'] }))
  await assertFails(mover('caf', 'm1', { estado: 'catada', cataPuntajeSca: 99 }))
  await assertSucceeds(mover('b2b', 'm1', { estado: 'catada', cataPuntajeSca: 85.25, cataSabores: ['Miel'], cataNotes: '', fechaCatada: 'y' }))
  await assertFails(mover('b2b', 'm1', { cataPuntajeSca: 60 }))
  await assertSucceeds(mover('b2b', 'm1', { estado: 'descartada', fechaCierre: 'y' }))
  await poner('vieja', { estado: 'enviada' })
  await assertSucceeds(mover('b2b', 'vieja', { estado: 'recibida', fechaRecibida: 'y' }))
})

test('MUE-08: la muestra pasa a ofertada solo con su oferta', opciones, async () => {
  const ofertar = (id, muestraId, estado = 'ofertada') => {
    const db = fs('b2b'), b = writeBatch(db)
    b.set(doc(db, 'one_cotizaciones', id), { negocioId: 'b2b', caficultorId: 'caf', productoId: 'L1', muestraId, estado: 'ENVIADA' })
    if (estado) b.update(doc(db, 'one_muestras', muestraId), { estado, ofertaId: id, fechaCierre: 'y', updatedAt: 'y' })
    return b.commit()
  }
  await poner('m1', { estado: 'recibida' })
  await assertFails(ofertar('o1', 'm1'))
  await assertFails(ofertar('o1', 'm1', null))
  await poner('m1', { estado: 'catada' })
  await assertFails(mover('b2b', 'm1', { estado: 'ofertada', ofertaId: 'inventada' }))
  await assertSucceeds(ofertar('o1', 'm1'))
  await assertSucceeds(ofertar('o2', 'm1', null))
  await assertSucceeds(getDoc(doc(fs('caf'), 'one_muestras', 'm1')))
  await sinReglas(db => setDoc(doc(db, 'one_muestras', 'ajena'), nueva('otro', { estado: 'catada' })))
  await assertFails(ofertar('o3', 'ajena', null))
})

test('el envío de la muestra sale de la cotización del servidor', opciones, async () => {
  const envio = { modo: 'agencia', agenciaId: 'olva', costoCents: 1200, estado: 'tarifa', cotizacionId: 'c1' }
  for (const cotizacionId of ['otra', 'pedido', 'vencida', 'no-existe']) await assertFails(pedir('b2b', 'm1', { envio: { ...envio, cotizacionId } }))
  await assertFails(pedir('b2b', 'm1', { envio: { modo: 'agencia', agenciaId: 'olva', costoCents: 1200, estado: 'tarifa' } }))
  // Una agencia con precio no se puede pasar a «al recoger», ni usar una que no llega
  for (const agenciaId of ['olva', 'shalom']) await assertFails(pedir('b2b', 'm1', { envio: { ...envio, agenciaId, costoCents: 0, estado: 'recoger' }, totalCents: 1550 }))
  await assertSucceeds(pedir('b2b', 'm1', { envio: { ...envio, agenciaId: 'movil', costoCents: 0, estado: 'recoger' }, totalCents: 1550 }))
})

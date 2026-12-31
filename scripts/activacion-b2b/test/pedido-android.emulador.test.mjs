// firestore.rules contra el emulador: el pedido que arma la app Android (PedidoCheckout.armar en
// tunay-wasi-one-app) con la misma forma que createPedido de la web. Se crea igual que en la app:
// una transacción que reserva los kg de cada lote, guarda el pedido y lo suma a negocio.pedidoIds.
// El formato viejo de la app (compradorId, fechaCreacion, payment_pending) debe rechazarse.
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, runTransaction, serverTimestamp, arrayUnion } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-pedido-android',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const como = uid => env.authenticatedContext(uid).firestore()
const expira = () => new Date(Date.now() + 24 * 3600 * 1000).toISOString()

beforeEach(async () => {
  if (!emulador) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', 'casa'), { uid: 'casa', rol: 'buyer_b2c', negocio: { pedidoIds: [] } })
    await setDoc(doc(db, 'one_documentos', 'DNI_12345678'), { uid: 'casa' })
    await setDoc(doc(db, 'one_usuarios', 'empresa'), {
      uid: 'empresa', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' }, negocio: { pedidoIds: [] },
    })
    await setDoc(doc(db, 'one_productos', 'L1'), { caficultorId: 'caf1', status: 'activo', kgDisponibles: 100, kgReservados: 0 })
    await setDoc(doc(db, 'one_productos', 'L2'), { caficultorId: 'caf2', status: 'activo', kgDisponibles: 10, kgReservados: 2 })
  })
})

/** Lo que hace crearPedidoWeb de la app: reserva, pedido y pedidoIds en una sola transacción. */
function crearComoAndroid(uid, id, pedido, kgPorProducto) {
  const db = como(uid)
  return runTransaction(db, async tx => {
    const prods = {}
    for (const p of Object.keys(kgPorProducto)) prods[p] = await tx.get(doc(db, 'one_productos', p))
    const negocio = await tx.get(doc(db, 'one_usuarios', uid))
    for (const [p, kg] of Object.entries(kgPorProducto)) {
      tx.update(doc(db, 'one_productos', p), { kgReservados: (prods[p].data().kgReservados ?? 0) + kg, updatedAt: serverTimestamp() })
    }
    tx.set(doc(db, 'one_pedidos', id), { ...pedido, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    if (negocio.exists()) tx.update(doc(db, 'one_usuarios', uid), { 'negocio.pedidoIds': arrayUnion(id) })
  })
}

const linea = (productoId, caficultorId, presentacion, qty, unitCents) => ({
  productoId, productoNombre: 'Café ' + productoId, caficultorId, caficultorNombre: 'Caf ' + caficultorId,
  presentacion, qty, unitCents, subtotalCents: qty * unitCents,
})

// Igual a PedidoCheckoutTest "pedido B2C con los campos que piden las reglas": dos caficultores,
// 250g × 2 y 3 kg, envío de 10 soles al primero y flete a coordinar con el segundo.
function pedidoB2c() {
  return {
    negocioId: 'casa', negocioNombre: 'Rosa Paz', negocioEmail: 'r@x.pe', negocioTelefono: '987654321',
    comprador: { nombre: 'Rosa', apellidos: 'Paz', telefono: '987654321', tipoDocumento: 'DNI', documento: '12345678',
      consentimientoOfertas: false, consentimientoPerfiles: false },
    nombreLocal: '', distritoLocal: '',
    items: [linea('L1', 'caf1', '250g', 2, 4000), linea('L2', 'caf2', '1kg', 3, 3500)],
    caficultorIds: ['caf1', 'caf2'],
    subtotalCents: 18500, deliveryCents: 1000, totalCents: 19500,
    metodoPago: 'transferencia', pagoStatus: 'pendiente', logisticaStatus: 'preparando',
    kitGenerado: false, calificado: false, recepcionConfirmada: false, esKitProveedor: false,
    direccionEntrega: 'Av. Sol 1, Lima, Lima',
    envioDetalle: {
      caf1: { tipo: 'agencia', agencia: 'olva', costoCents: 1000, gratis: false },
      caf2: { tipo: 'domicilio', costoCents: 0, gratis: false },
    },
    isReposicion: false, expiresAt: expira(),
  }
}

// Igual a PedidoCheckoutTest "pedido B2B con rol, seguro y sin flete": 30 kg a 20 soles.
function pedidoB2b({ seguro }) {
  const p = {
    negocioId: 'empresa', negocioNombre: 'Cafe SAC', negocioEmail: 'e@x.pe', negocioTelefono: '987654321',
    negocioRazonSocial: 'Cafe SAC', negocioRuc: '20123456789',
    nombreLocal: '', distritoLocal: '',
    items: [linea('L1', 'caf1', '1kg', 30, 2000)],
    caficultorIds: ['caf1'], caficultorId: 'caf1',
    subtotalCents: 60000, deliveryCents: 0, totalCents: seguro ? 60600 : 60000,
    rolComprador: 'buyer_b2b',
    metodoPago: 'culqi', pagoStatus: 'pendiente', logisticaStatus: 'preparando',
    kitGenerado: false, calificado: false, recepcionConfirmada: false, esKitProveedor: false,
    envioDetalle: { caf1: { tipo: 'agencia', agencia: 'shalom', costoCents: 0, gratis: false } },
    isReposicion: false, expiresAt: expira(),
  }
  if (seguro) {
    p.seguroCargaCents = 600
    p.seguroCarga = { pct: 1, montoCents: 600, estado: 'PENDIENTE' }
  }
  return p
}

test('B2C: el pedido de la app con envío y dos caficultores pasa, con reserva y pedidoIds', opciones, async () => {
  await assertSucceeds(crearComoAndroid('casa', 'ONE-2026-0001', pedidoB2c(), { L1: 0.5, L2: 3 }))
})

test('B2C: un solo caficultor (caficultorId arriba) por transferencia', opciones, async () => {
  const p = pedidoB2c()
  p.items = [p.items[0]]; p.caficultorIds = ['caf1']; p.caficultorId = 'caf1'
  p.subtotalCents = 8000; p.totalCents = 9000
  p.envioDetalle = { caf1: p.envioDetalle.caf1 }
  await assertSucceeds(crearComoAndroid('casa', 'ONE-2026-0002', p, { L1: 0.5 }))
})

test('B2B: sin flete, con rol y con el seguro obligatorio', opciones, async () => {
  await assertSucceeds(crearComoAndroid('empresa', 'ONE-2026-0005', pedidoB2b({ seguro: true }), { L1: 30 }))
  await assertFails(crearComoAndroid('empresa', 'ONE-2026-0006', pedidoB2b({ seguro: false }), { L1: 30 }))
})

test('se rechaza si reserva más kg de los que hay o si el total no cuadra', opciones, async () => {
  await assertFails(crearComoAndroid('casa', 'ONE-2026-0007', pedidoB2c(), { L1: 0.5, L2: 9 }))
  const p = pedidoB2c(); p.totalCents = 18500
  await assertFails(crearComoAndroid('casa', 'ONE-2026-0008', p, { L1: 0.5, L2: 3 }))
})

test('el formato viejo de la app se rechaza', opciones, async () => {
  const viejo = {
    compradorId: 'casa', fechaCreacion: new Date().toISOString(), pagoStatus: 'payment_pending',
    items: [{ productoId: 'L1', cantidadKg: 1, precioKgCents: 2000 }], vendedorIds: ['caf1'],
  }
  await assertFails(crearComoAndroid('casa', 'ONE-2026-0009', viejo, { L1: 1 }))
})

test('el pedido más grande cabe en el límite de las reglas: 10 lotes, reserva, lista de espera y empresa por validar', opciones, async () => {
  const lotes = Array.from({ length: 10 }, (_, i) => `G${i}`)
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    for (const l of lotes) await setDoc(doc(db, 'one_productos', l), { caficultorId: 'caf1', status: 'activo', kgDisponibles: 100, kgReservados: 0 })
    await setDoc(doc(db, 'one_usuarios', 'nueva'), { uid: 'nueva', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'PENDING_APPROVAL' }, negocio: { pedidoIds: [] } })
    await setDoc(doc(db, 'configurations', 'features'), { acceso: 'lista', compras: true, b2b: true, piloto: ['muestras'] })
    await setDoc(doc(db, 'one_accesos', 'nueva'), { estado: 'APROBADO', piloto: false })
  })
  const p = { ...pedidoB2b({ seguro: true }), negocioId: 'nueva', validacionB2b: 'PENDIENTE_VALIDACION', items: lotes.map(l => linea(l, 'caf1', '1kg', 3, 2000)) }
  await assertSucceeds(crearComoAndroid('nueva', 'ONE-2026-0010', p, Object.fromEntries(lotes.map(l => [l, 3]))))
})

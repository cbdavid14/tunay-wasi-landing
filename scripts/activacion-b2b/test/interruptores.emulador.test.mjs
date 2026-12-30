// firestore.rules contra el emulador: interruptores, piloto y lista de espera (configurations/features y
// one_accesos). Sin documento valen los valores del lanzamiento: compras, empresas y chat encendidos;
// cotizaciones, muestras y tarjeta apagados.
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, addDoc, collection, writeBatch, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-interruptores',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const como = uid => env.authenticatedContext(uid).firestore()
const admin = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()
const FEATURES = ['configurations', 'features']

beforeEach(async () => {
  if (!emulador) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    const db = c.firestore()
    await setDoc(doc(db, 'one_usuarios', 'compra'), { uid: 'compra', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
    await setDoc(doc(db, 'one_usuarios', 'casa'), { uid: 'casa', rol: 'buyer_b2c' })
    await setDoc(doc(db, 'one_pedidos', 'P1'), { negocioId: 'compra', caficultorIds: ['caf'], pagoStatus: 'pendiente', logisticaStatus: 'preparando' })
  })
})

/** null = sin documento; si no, los campos del documento. */
async function interruptores(valores) {
  await env.withSecurityRulesDisabled(async c => {
    const ref = doc(c.firestore(), ...FEATURES)
    if (valores === null) await deleteDoc(ref)
    else await setDoc(ref, valores)
  })
}

const anotar = (uid, datos) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_accesos', uid), { uid, nombre: uid, rol: 'buyer_b2b', piloto: false, ...datos }))
const cotizar = (uid, id) => setDoc(doc(como(uid), 'one_cotizaciones', id), {
  negocioId: uid, caficultorId: 'caf', productoId: 'L1', estado: 'ENVIADA', rondas: [], rondaActual: 1,
})
const escribir = (uid, id) => setDoc(doc(como(uid), 'one_mensajes', id), { pedidoId: 'P1', autorId: uid, texto: 'Hola', createdAt: 'x' })

// Pedido de checkout por S/ 600; el de empresa lleva el seguro obligatorio desde S/ 500 (SEG-03).
function pedido(uid, rol, { seguro = rol === 'buyer_b2b', lineas = 1 } = {}) {
  const unit = 60000 / lineas
  return {
    negocioId: uid, rolComprador: rol, nombreLocal: 'Local', distritoLocal: 'Lima',
    items: Array.from({ length: lineas }, (_, i) => ({ productoId: `L${i}`, caficultorId: 'caf', presentacion: '1kg', qty: 1, unitCents: unit, subtotalCents: unit })),
    caficultorIds: ['caf'], subtotalCents: 60000, deliveryCents: 0, totalCents: 60000 + (seguro ? 600 : 0),
    ...(seguro ? { seguroCargaCents: 600, seguroCarga: { pct: 1, montoCents: 600, estado: 'PENDIENTE' } } : {}),
    metodoPago: 'transferencia', pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false,
  }
}
const comprar = (uid, rol, id, extra) => setDoc(doc(como(uid), 'one_pedidos', id), pedido(uid, rol, extra))

/** El admin cambia `ref` y deja su registro en la misma operación, como src/one/accesosService.ts. */
function cambiar(ruta, datos, { db = admin(), uid = 'jefe', email = 'tunaywasi@gmail.com', registro = true, id = `c${Math.random()}` } = {}) {
  const b = writeBatch(db)
  if (registro) b.set(doc(db, 'one_cambios_config', id), { texto: 'Cambio', porUid: uid, porEmail: email, at: serverTimestamp() })
  b.set(doc(db, ...ruta), { ...datos, cambioId: id, updatedAt: serverTimestamp() }, { merge: true })
  return b.commit()
}

test('sin documento valen los valores del lanzamiento', opciones, async () => {
  await interruptores(null)
  await assertSucceeds(comprar('compra', 'buyer_b2b', 'E1'))
  await assertSucceeds(comprar('casa', 'buyer_b2c', 'C1'))
  await assertSucceeds(escribir('compra', 'm1'))
  await assertFails(cotizar('compra', 'o1'))
})

test('compras y empresas: apagadas no entra ningún pedido nuevo', opciones, async () => {
  await interruptores({ compras: false })
  await assertFails(comprar('compra', 'buyer_b2b', 'E1'))
  await assertFails(comprar('casa', 'buyer_b2c', 'C1'))
  // Lo que está en curso sigue
  await assertSucceeds(updateDoc(doc(como('compra'), 'one_pedidos', 'P1'), { voucherUrl: 'x', pagoStatus: 'voucher_subido' }))
  await interruptores({ b2b: false })
  await assertFails(comprar('compra', 'buyer_b2b', 'E2'))
  await assertSucceeds(comprar('casa', 'buyer_b2c', 'C2'))
})

test('el seguro de carga es obligatorio para empresas y nunca para consumidores', opciones, async () => {
  await interruptores({ seguroCarga: false })   // campo viejo: ya no cambia nada
  await assertFails(comprar('compra', 'buyer_b2b', 'E1', { seguro: false }))
  await assertFails(comprar('casa', 'buyer_b2c', 'C1', { seguro: true }))
})

test('chat del pedido: apagado, solo escribe el admin; lo escrito se sigue leyendo', opciones, async () => {
  await interruptores({ chatPedido: true })
  await assertSucceeds(escribir('caf', 'm1'))
  await interruptores({ chatPedido: false })
  await assertFails(escribir('compra', 'm2'))
  await assertFails(setDoc(doc(como('caf'), 'one_pedidos', 'P1', 'mensajes', 'm2'), { autorId: 'caf', texto: 'Hola' }))
  await assertSucceeds(addDoc(collection(admin(), 'one_mensajes'), { pedidoId: 'P1', autorId: 'jefe', texto: 'Aviso' }))
  await assertSucceeds(getDoc(doc(como('compra'), 'one_mensajes', 'm1')))
})

test('ofertas: encendidas para todos o solo para pilotos aprobados', opciones, async () => {
  for (const [i, apagado] of [{ cotizaciones: false }, { cotizaciones: 'true' }].entries()) {
    await interruptores(apagado)
    await assertFails(cotizar('compra', `a${i}`))
  }
  await interruptores({ cotizaciones: true })
  await assertSucceeds(cotizar('compra', 'todos'))
  await interruptores({ cotizaciones: false, piloto: ['cotizaciones'] })
  await assertFails(cotizar('compra', 'p1'))
  await anotar('compra', { estado: 'APROBADO' })
  await assertFails(cotizar('compra', 'p2'))
  await anotar('compra', { estado: 'APROBADO', piloto: true })
  await assertSucceeds(cotizar('compra', 'p3'))
  await interruptores({ cotizaciones: false, piloto: ['muestras'] })
  await assertFails(cotizar('compra', 'p4'))
})

test('lista de espera: solo compra, oferta o publica quien fue aprobado', opciones, async () => {
  const publicar = id => setDoc(doc(como('caf'), 'one_productos', id), { caficultorId: 'caf', status: 'en_revision', tipoCafe: 'verde' })
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_usuarios', 'caf'), { uid: 'caf', rol: 'seller', estadoKyc: 'ACTIVO' }))
  await interruptores({ acceso: 'lista', cotizaciones: true })
  await assertFails(comprar('compra', 'buyer_b2b', 'E1'))
  await anotar('compra', { estado: 'PENDIENTE' })
  await assertFails(comprar('compra', 'buyer_b2b', 'E2'))
  await assertFails(cotizar('compra', 'o1'))
  await assertFails(publicar('N1'))
  await anotar('compra', { estado: 'APROBADO' })
  await anotar('caf', { estado: 'APROBADO' })
  await assertSucceeds(comprar('compra', 'buyer_b2b', 'E3'))
  await assertSucceeds(cotizar('compra', 'o2'))
  await assertSucceeds(publicar('N1'))
  // El pedido más grande no pasa el límite de expresiones de las reglas
  await assertSucceeds(comprar('compra', 'buyer_b2b', 'E10', { lineas: 10 }))
})

test('app abierta: entra cualquiera menos los rechazados', opciones, async () => {
  await interruptores({ acceso: 'abierto' })
  await anotar('casa', { estado: 'PENDIENTE' })
  await assertSucceeds(comprar('casa', 'buyer_b2c', 'C1'))
  await anotar('casa', { estado: 'RECHAZADO' })
  await assertFails(comprar('casa', 'buyer_b2c', 'C2'))
})

test('one_accesos: cada uno se anota solo como pendiente y no se aprueba', opciones, async () => {
  const mio = (uid, extra = {}) => setDoc(doc(como(uid), 'one_accesos', uid), { uid, nombre: 'Ana', rol: 'buyer_b2c', via: 'google', estado: 'PENDIENTE', piloto: false, creadoAt: serverTimestamp(), ...extra })
  await assertFails(mio('casa', { estado: 'APROBADO' }))
  await assertFails(mio('casa', { piloto: true }))
  await assertFails(mio('casa', { rol: 'admin' }))
  await assertFails(setDoc(doc(como('casa'), 'one_accesos', 'otro'), { uid: 'otro', nombre: 'x', rol: 'buyer_b2c', via: 'google', estado: 'PENDIENTE', piloto: false, creadoAt: serverTimestamp() }))
  await assertSucceeds(mio('casa'))
  await assertSucceeds(getDoc(doc(como('casa'), 'one_accesos', 'casa')))
  await assertFails(getDoc(doc(como('compra'), 'one_accesos', 'casa')))
  await assertFails(getDocs(collection(como('casa'), 'one_accesos')))
  await assertFails(updateDoc(doc(como('casa'), 'one_accesos', 'casa'), { estado: 'APROBADO' }))
  await assertSucceeds(getDocs(collection(admin(), 'one_accesos')))
  await assertSucceeds(cambiar(['one_accesos', 'casa'], { estado: 'APROBADO' }))
  await assertSucceeds(cambiar(['one_accesos', 'casa'], { piloto: true }))
  await assertFails(cambiar(['one_accesos', 'casa'], { estado: 'RECHAZADO' }))   // un rechazado no queda como piloto
  await assertSucceeds(cambiar(['one_accesos', 'casa'], { estado: 'RECHAZADO', piloto: false }))
  await assertFails(cambiar(['one_accesos', 'casa'], { estado: 'APROBADO' }, { registro: false }))
  await assertFails(cambiar(['one_accesos', 'casa'], { nombre: 'Otro' }))
})

test('configurations/features: solo el admin, con valores válidos y dejando registro', opciones, async () => {
  await interruptores({ b2b: true, versionMinimaAndroid: 3, seguroCarga: true })
  await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), ...FEATURES)))
  await assertFails(cambiar(FEATURES, { muestras: true }, { db: como('compra'), uid: 'compra' }))
  const sinVerificar = env.authenticatedContext('falso', { email: 'tunaywasi@gmail.com', email_verified: false }).firestore()
  await assertFails(cambiar(FEATURES, { muestras: true }, { db: sinVerificar, uid: 'falso' }))
  await assertFails(cambiar(FEATURES, { muestras: true }, { registro: false }))
  await assertFails(cambiar(FEATURES, { muestras: 'si' }))
  await assertFails(cambiar(FEATURES, { piloto: ['compras'] }))
  await assertFails(cambiar(FEATURES, { acceso: 'cerrado' }))
  await assertFails(cambiar(FEATURES, { versionMinimaAndroid: 99 }))
  await assertFails(cambiar(['configurations', 'comision'], { muestras: true }))
  await assertSucceeds(cambiar(FEATURES, { muestras: false, piloto: ['muestras'] }, { id: 'uno' }))
  await assertFails(cambiar(FEATURES, { muestras: true }, { registro: false, id: 'uno' }))   // no se reusa un registro
  await assertSucceeds(cambiar(FEATURES, { acceso: 'lista' }))
  await assertSucceeds(cambiar(FEATURES, { ingresoWhatsapp: 'enviado' }))
  await assertFails(cambiar(FEATURES, { ingresoWhatsapp: 'gratis' }))
  await interruptores(null)
  await assertSucceeds(cambiar(FEATURES, { compras: false, piloto: [] }))
  await assertFails(updateDoc(doc(admin(), 'one_cambios_config', 'uno'), { texto: 'Otro' }))
  await assertFails(getDocs(collection(como('compra'), 'one_cambios_config')))
  await assertSucceeds(getDocs(collection(admin(), 'one_cambios_config')))
})

test('medios de pago: solo el admin, con registro y con datos válidos', opciones, async () => {
  const PAGOS = ['configurations', 'pagos']
  const yape = { b2c: true, numero: '987654321', titular: 'Prueba', topeCents: 50000, qrUrl: '' }
  await assertSucceeds(cambiar(PAGOS, { yape: { b2b: true } }))   // encender un rol antes de escribir los datos
  await assertSucceeds(cambiar(PAGOS, { yape }))
  await assertSucceeds(cambiar(PAGOS, { yape: { topeCents: null, qrUrl: 'https://res.cloudinary.com/x/image/upload/qr.jpg' } }))
  await assertSucceeds(cambiar(PAGOS, { transferencia: { banco: 'BCP', cuenta: '191-00000000-0-00', cci: '00219100000000000000', titular: 'Prueba' } }))
  await assertSucceeds(cambiar(PAGOS, { culqi: { b2c: true, piloto: false } }))
  await assertSucceeds(getDoc(doc(env.unauthenticatedContext().firestore(), ...PAGOS)))   // el comprador ve a dónde pagar

  await assertFails(cambiar(PAGOS, { yape }, { registro: false }))
  for (const uid of ['casa', 'compra']) await assertFails(cambiar(PAGOS, { yape: { numero: '911111111' } }, { db: como(uid), uid, email: 'x@x.pe' }))
  await assertFails(cambiar(PAGOS, { yape }, { db: env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: false }).firestore() }))
  await assertFails(deleteDoc(doc(admin(), ...PAGOS)))
  for (const malo of [{ yape: { numero: '812' } }, { yape: { numero: 987654321 } }, { yape: { b2c: 'true' } }, { yape: { topeCents: 0 } }, { yape: { topeCents: 1.5 } }, { yape: { titular: '' } },
    { yape: { qrUrl: 'https://otro.com/qr.jpg' } }, { yape: { otro: 1 } }, { transferencia: { cci: '123' } }, { transferencia: { cuenta: 'abc' } }, { culqi: { piloto: 'no' } }, { otro: { b2c: true } }]) {
    await assertFails(cambiar(PAGOS, malo))
  }
  await assertFails(cambiar(['configurations', 'yapePlin'], { enabled: true }))
})

test('invitaciones y sesiones de WhatsApp: datos personales, solo el admin o el servidor', opciones, async () => {
  const buena = { nombre: 'Persona de prueba', correo: 'prueba@ejemplo.pe', celular: '900000000', creadoAt: serverTimestamp() }
  const ref = (db, id = 'I1') => doc(db, 'one_invitaciones', id)
  await assertSucceeds(setDoc(ref(admin()), buena))
  await assertSucceeds(getDocs(collection(admin(), 'one_invitaciones')))
  for (const db of [como('casa'), env.unauthenticatedContext().firestore()]) {
    await assertFails(getDoc(ref(db)))
    await assertFails(getDocs(collection(db, 'one_invitaciones')))
    await assertFails(setDoc(ref(db, 'I2'), buena))
    await assertFails(deleteDoc(ref(db)))
    for (const c of ['one_wa_sesiones', 'one_wa_limites', 'one_wa_telefonos']) {
      await assertFails(getDoc(doc(db, c, 'x')))
      await assertFails(setDoc(doc(db, c, 'x'), { estado: 'CONFIRMADO' }))
    }
  }
  for (const malo of [{ celular: '812' }, { nombre: '' }, { correo: '', celular: '' }, { otro: 1 }]) await assertFails(setDoc(ref(admin(), 'I3'), { ...buena, ...malo }))
  await assertSucceeds(deleteDoc(ref(admin())))
})

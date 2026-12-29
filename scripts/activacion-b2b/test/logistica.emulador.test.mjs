// Guía de envío y seguimiento (integración con tunay-wasi-logistics-api): el caficultor registra su guía
// con formato válido; el rastreo y la revisión de entrega solo los escriben el servidor y el admin.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, updateDoc } from 'firebase/firestore'

const opciones = { skip: !process.env.FIRESTORE_EMULATOR_HOST && 'sin emulador de Firestore' }
let env

before(async () => {
  if (opciones.skip) return
  env = await initializeTestEnvironment({
    projectId: 'demo-logistica',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const de = uid => env.authenticatedContext(uid).firestore()
const admin = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()
let n = 0
async function pedido(extra = {}) {
  const id = `P-${++n}`
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_pedidos', id), {
    negocioId: 'comprador', caficultorIds: ['caf', 'caf2'], pagoStatus: 'verificado', logisticaStatus: 'preparando', ...extra,
  }))
  return id
}
const despachar = (id, envio, uid = 'caf', clave = uid) => updateDoc(doc(de(uid), 'one_pedidos', id), {
  logisticaStatus: 'en_agencia', enAgenciaAt: '2026-12-29T10:00:00Z',
  [`enviosCaficultor.${clave}`]: { agencia: 'shalom', codigoAgencia: 'x', logisticaStatus: 'en_agencia', ...envio },
})
const shalom = { courier: 'shalom', orderNumber: '66479331', orderCode: '3KTH' }
const olva = { courier: 'olva', trackingNumber: '1234567', emision: '26' }

test('el caficultor registra una guía de Shalom u Olva', opciones, async () => {
  await assertSucceeds(despachar(await pedido(), { guia: shalom, claveRecojo: '7291' }))
  await assertSucceeds(despachar(await pedido(), { guia: shalom }))
  await assertSucceeds(despachar(await pedido(), { guia: olva }))
})
test('las versiones anteriores de la app siguen despachando sin guía', opciones, async () => {
  await assertSucceeds(despachar(await pedido(), {}))
})
test('no acepta guías mal formadas', opciones, async () => {
  for (const guia of [
    { ...shalom, orderNumber: '123' }, { ...shalom, orderCode: '3kt' }, { ...shalom, extra: 'x' }, { ...olva, emision: '2026' },
    { ...olva, trackingNumber: 1234567 }, { courier: 'dhl', trackingNumber: '1234567' }, 'texto', {},
  ]) await assertFails(despachar(await pedido(), { guia }))
  await assertSucceeds(despachar(await pedido(), { claveRecojo: 'ab12' }))
  for (const claveRecojo of ['12', 'ab-1', '123456789', 1234]) await assertFails(despachar(await pedido(), { guia: shalom, claveRecojo }))
})
test('un caficultor no registra la guía de otro', opciones, async () => {
  await assertFails(despachar(await pedido(), { guia: shalom }, 'caf', 'caf2'))
})
test('ni el caficultor ni el comprador escriben el rastreo o la revisión de entrega', opciones, async () => {
  const id = await pedido({ logisticaStatus: 'en_agencia' })
  for (const uid of ['caf', 'comprador']) {
    await assertFails(updateDoc(doc(de(uid), 'one_pedidos', id), { 'rastreo.caf': { estado: 'DELIVERED', entregadoAt: '2026-12-01T00:00:00Z' } }))
    await assertFails(updateDoc(doc(de(uid), 'one_pedidos', id), { revisionEntrega: { estado: 'RESUELTA' } }))
  }
  await assertSucceeds(updateDoc(doc(admin(), 'one_pedidos', id), { revisionEntrega: { estado: 'RESUELTA' } }))
})
test('el comprador confirma la recepción sin perder la guía', opciones, async () => {
  const id = await pedido({ logisticaStatus: 'en_agencia', enviosCaficultor: { caf: { guia: shalom, logisticaStatus: 'en_agencia' } } })
  await assertSucceeds(updateDoc(doc(de('comprador'), 'one_pedidos', id), {
    logisticaStatus: 'entregado', recepcionConfirmada: true, escrowStatus: 'RELEASED', 'enviosCaficultor.caf.logisticaStatus': 'entregado',
  }))
})
test('un pedido no nace con rastreo ni revisión de entrega', opciones, async () => {
  const base = {
    negocioId: 'comprador', caficultorIds: ['caf'], caficultorId: 'caf', rolComprador: 'buyer_b2c',
    items: [{ productoId: 'l1', caficultorId: 'caf', qty: 2, unitCents: 4500, subtotalCents: 9000 }],
    subtotalCents: 9000, deliveryCents: 0, totalCents: 9000, pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false,
  }
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_usuarios', 'comprador'), { uid: 'comprador', rol: 'buyer_b2c' }))
  await assertSucceeds(setDoc(doc(de('comprador'), 'one_pedidos', 'N-ok'), base))
  await assertFails(setDoc(doc(de('comprador'), 'one_pedidos', 'N-1'), { ...base, rastreo: { caf: { estado: 'DELIVERED' } } }))
  await assertFails(setDoc(doc(de('comprador'), 'one_pedidos', 'N-2'), { ...base, revisionEntrega: { estado: 'RESUELTA' } }))
})

test('más de 5 kg: el pedido nace con envío S/ 0 y la marca de pago al recoger', opciones, async () => {
  const base = (uid, rol) => ({
    negocioId: uid, caficultorIds: ['caf'], caficultorId: 'caf', rolComprador: rol,
    items: [{ productoId: 'l1', caficultorId: 'caf', qty: 6, unitCents: 4500, subtotalCents: 27000 }],
    subtotalCents: 27000, deliveryCents: 0, totalCents: 27000, pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false,
    envioDetalle: { caf: { tipo: 'agencia', agencia: 'shalom', costoCents: 0, gratis: false, pagoAlRecoger: true } },
  })
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_usuarios', 'comprador'), { uid: 'comprador', rol: 'buyer_b2c' })
    await setDoc(doc(c.firestore(), 'one_usuarios', 'empresa'), { uid: 'empresa', rol: 'buyer_b2b', empresa: { estadoAprobacion: 'APPROVED' } })
  })
  await assertSucceeds(setDoc(doc(de('comprador'), 'one_pedidos', 'R-1'), base('comprador', 'buyer_b2c')))
  await assertSucceeds(setDoc(doc(de('empresa'), 'one_pedidos', 'R-2'), base('empresa', 'buyer_b2b')))
  // El envío consultado también se cobra a una empresa, y el total tiene que calzar
  await assertSucceeds(setDoc(doc(de('empresa'), 'one_pedidos', 'R-3'), { ...base('empresa', 'buyer_b2b'), deliveryCents: 1900, totalCents: 28900 }))
  await assertFails(setDoc(doc(de('empresa'), 'one_pedidos', 'R-4'), { ...base('empresa', 'buyer_b2b'), deliveryCents: 1900, totalCents: 27000 }))
  await assertFails(setDoc(doc(de('empresa'), 'one_pedidos', 'R-5'), { ...base('empresa', 'buyer_b2b'), deliveryCents: -100, totalCents: 26900 }))
})

test('la cotización de envío solo la escribe el servidor y solo la lee su comprador', opciones, async () => {
  const cot = { compradorId: 'comprador', caficultorId: 'caf', kg: 4 }
  await env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), 'one_cotizaciones_flete', 'c1'), cot))
  await assertSucceeds(getDoc(doc(de('comprador'), 'one_cotizaciones_flete', 'c1')))
  await assertFails(getDoc(doc(de('otro'), 'one_cotizaciones_flete', 'c1')))
  await assertFails(setDoc(doc(de('comprador'), 'one_cotizaciones_flete', 'c2'), cot))
  await assertFails(setDoc(doc(de('comprador'), 'one_cotizaciones_flete', 'c1'), { ...cot, kg: 1 }))
})

test('el comprador indica quién recoge hasta el despacho; nadie más', opciones, async () => {
  const q = { nombre: 'Lucía Ramos', dni: '45678912', telefono: '987000222' }
  const pon = async (uid, quienRecoge, extra) => updateDoc(doc(de(uid), 'one_pedidos', await pedido(extra)), { quienRecoge })
  await assertSucceeds(pon('comprador', q))
  await assertSucceeds(pon('comprador', q, { pagoStatus: 'pendiente' }))
  await assertFails(pon('caf', q))
  await assertFails(pon('otro', q))
  await assertFails(pon('comprador', q, { logisticaStatus: 'en_agencia' }))
  for (const x of [{ dni: '123' }, { telefono: '14445555' }, { nombre: 'X' }, { extra: 1 }]) await assertFails(pon('comprador', { ...q, ...x }))
})

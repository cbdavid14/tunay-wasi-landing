// Reglas que cerraron hallazgos de la prueba en emulador (17 dic): el caficultor despacha solo con el
// pago verificado, las fotos de reclamos y despacho son privadas y la campana solo marca leída.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, updateDoc, getDoc, getDocs, query, where, collection } from 'firebase/firestore'
import { ref, uploadBytes, getBytes } from 'firebase/storage'

const emulador = process.env.FIRESTORE_EMULATOR_HOST && process.env.FIREBASE_STORAGE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador de Firestore y Storage' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-pedidos-archivos',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
    storage: { rules: readFileSync(new URL('../../../storage.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const fs = uid => env.authenticatedContext(uid).firestore()
const st = uid => env.authenticatedContext(uid).storage()
const ADMIN = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).storage()

async function pedido(id, pagoStatus) {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_pedidos', id), {
      negocioId: 'comprador', caficultorIds: ['caf'], pagoStatus, logisticaStatus: 'preparando',
    })
  })
}

test('el caficultor no despacha si el pago no está verificado', opciones, async () => {
  for (const estado of ['pendiente', 'voucher_subido', 'voucher_revisado_caficultor']) {
    await pedido(`P-${estado}`, estado)
    await assertFails(updateDoc(doc(fs('caf'), 'one_pedidos', `P-${estado}`), {
      logisticaStatus: 'en_agencia', agencia: 'Shalom', codigoAgencia: 'ABC123', enviosCaficultor: { caf: { agencia: 'Shalom' } },
    }))
  }
  await pedido('P-ok', 'verificado')
  await assertSucceeds(updateDoc(doc(fs('caf'), 'one_pedidos', 'P-ok'), {
    logisticaStatus: 'en_agencia', agencia: 'Shalom', codigoAgencia: 'ABC123', enviosCaficultor: { caf: { agencia: 'Shalom' } },
  }))
})

test('el caficultor aún revisa el comprobante antes de la verificación', opciones, async () => {
  await pedido('P-rev', 'voucher_subido')
  await assertSucceeds(updateDoc(doc(fs('caf'), 'one_pedidos', 'P-rev'), { pagoStatus: 'voucher_revisado_caficultor' }))
})

const img = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
const meta = { contentType: 'image/jpeg' }

test('fotos de reclamo y despacho: solo comprador, caficultor y admin', opciones, async () => {
  const ruta = 'privado/pedidos/comprador/caf/1_foto.jpg'
  await assertSucceeds(uploadBytes(ref(st('comprador'), ruta), img, meta))
  await assertSucceeds(uploadBytes(ref(st('caf'), 'privado/pedidos/comprador/caf/2_guia.jpg'), img, meta))
  await assertFails(uploadBytes(ref(st('intruso'), 'privado/pedidos/comprador/caf/3.jpg'), img, meta))
  // Nadie reemplaza un archivo ya subido
  await assertFails(uploadBytes(ref(st('comprador'), ruta), img, meta))
  // Solo imágenes o PDF
  await assertFails(uploadBytes(ref(st('comprador'), 'privado/pedidos/comprador/caf/4.txt'), img, { contentType: 'text/plain' }))
  await assertSucceeds(getBytes(ref(st('comprador'), ruta)))
  await assertSucceeds(getBytes(ref(st('caf'), ruta)))
  await assertSucceeds(getBytes(ref(ADMIN(), ruta)))
  await assertFails(getBytes(ref(st('intruso'), ruta)))
})

test('la campana: el destinatario lee y marca leída, nada más', opciones, async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_notificaciones', 'n1'), { destinatarioId: 'comprador', tipo: 'pedido', leida: false, createdAt: new Date() })
  })
  await assertSucceeds(getDocs(query(collection(fs('comprador'), 'one_notificaciones'), where('destinatarioId', '==', 'comprador'))))
  await assertFails(getDoc(doc(fs('otro'), 'one_notificaciones', 'n1')))
  await assertFails(updateDoc(doc(fs('comprador'), 'one_notificaciones', 'n1'), { tipo: 'otro' }))
  await assertSucceeds(updateDoc(doc(fs('comprador'), 'one_notificaciones', 'n1'), { leida: true }))
  await assertFails(setDoc(doc(fs('comprador'), 'one_notificaciones', 'n2'), { destinatarioId: 'comprador' }))
})

test('el comprador B2B guarda su dirección fiscal y su encargado, sin aprobarse', opciones, async () => {
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), 'one_usuarios', 'emp'), { uid: 'emp', rol: 'buyer_b2b', nombre: 'Compras' })
  })
  await assertSucceeds(updateDoc(doc(fs('emp'), 'one_usuarios', 'emp'), {
    'empresa.ruc': '20123456786', 'empresa.razonSocial': 'Cafetería Prueba S.A.C.', 'empresa.fichaRucUrl': 'ficha',
    'empresa.dirFiscal': 'Av. Los Próceres 123, Jaén', 'empresa.encargado': { dni: '12345678', nombre: 'Ana Pérez', cargo: 'Compras' },
    'empresa.solicitudAt': new Date().toISOString(), 'empresa.estadoAprobacion': 'PENDING_APPROVAL',
  }))
  await assertFails(updateDoc(doc(fs('emp'), 'one_usuarios', 'emp'), { 'empresa.estadoAprobacion': 'APPROVED' }))
})

// firestore.rules contra el emulador — un caficultor solo pone un lote a la vista (en revisión,
// activo o agotado) si su KYC está aprobado (one_usuarios/{uid}.estadoKyc == 'ACTIVO').
// Sin KYC puede guardar borradores, pausar o retirar, y editar sin cambiar el estado.
import { test, before, after } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env

before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({
    projectId: 'demo-kyc-lotes-rules',
    firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') },
  })
})
after(async () => { await env?.cleanup() })

const como = (uid, token = {}) => env.authenticatedContext(uid, token).firestore()
const admin = () => como('jefe', { email: 'tunaywasi@gmail.com', email_verified: true })
const perfil = (uid, extra = {}) => ({ uid, rol: 'seller', nombre: 'María', caficultor: { activo: true }, ...extra })
const sembrar = (col, id, datos) => env.withSecurityRulesDisabled(c => setDoc(doc(c.firestore(), col, id), datos))
const sinStatus = ({ status, ...resto }) => resto
const lote = (uid, extra = {}) => ({ caficultorId: uid, nombre: 'Lote', tipoCafe: 'cafe_verde', status: 'borrador', kgDisponibles: 10, kgReservados: 0, ...extra })

test('sin KYC aprobado solo guarda borradores (web)', opciones, async () => {
  for (const [uid, kyc] of [['p', 'PENDING_REVIEW'], ['r', 'RECHAZADO'], ['n', undefined]]) {
    await sembrar('one_usuarios', uid, perfil(uid, kyc ? { estadoKyc: kyc } : {}))
    const db = como(uid)
    await assertSucceeds(setDoc(doc(db, 'one_productos', `${uid}1`), lote(uid)))
    await assertFails(setDoc(doc(db, 'one_productos', `${uid}2`), lote(uid, { status: 'en_revision' })))
    await assertFails(setDoc(doc(db, 'one_productos', `${uid}3`), lote(uid, { status: 'activo' })))
    await assertFails(setDoc(doc(db, 'one_productos', `${uid}4`), sinStatus(lote(uid))))
    await assertFails(updateDoc(doc(db, 'one_productos', `${uid}1`), { status: 'en_revision' }))
    await assertSucceeds(updateDoc(doc(db, 'one_productos', `${uid}1`), { nombre: 'Lote editado' }))
  }
  // Escribir el KYC por su cuenta tampoco le sirve
  await assertFails(updateDoc(doc(como('p'), 'one_usuarios', 'p'), { estadoKyc: 'ACTIVO' }))
})

test('sin KYC aprobado tampoco publica desde la app Android', opciones, async () => {
  await sembrar('one_usuarios', 'a', perfil('a', { estadoKyc: 'PENDING_REVIEW', kycEstado: 'ACTIVE' }))
  const db = como('a')
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'a1'), lote('a', { status: 'draft', tipo: 'TYPE_A' })))
  await assertFails(setDoc(doc(db, 'one_productos', 'a2'), lote('a', { status: 'pending_review', tipo: 'TYPE_A' })))
  await assertFails(updateDoc(doc(db, 'one_productos', 'a1'), { status: 'pending_review' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'a1'), { status: 'AVAILABLE' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'a1'), { status: 'available' }))
})

test('con KYC ACTIVO publica igual que antes', opciones, async () => {
  await sembrar('one_usuarios', 'k', perfil('k', { estadoKyc: 'ACTIVO' }))
  const db = como('k')
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'k1'), lote('k', { status: 'en_revision' })))
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'k2'), lote('k', { status: 'pending_review' })))
  await assertSucceeds(setDoc(doc(db, 'one_productos', 'k3'), lote('k')))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'k3'), { status: 'en_revision' }))
  await sembrar('one_productos', 'k4', lote('k', { status: 'paused' }))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'k4'), { status: 'available' }))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'k4'), { kgDisponibles: 5, status: 'AVAILABLE' }))
})

test('si el admin le quita el KYC, sus lotes a la vista se pueden pausar y editar, pero no reactivar', opciones, async () => {
  await sembrar('one_usuarios', 'q', perfil('q', { estadoKyc: 'RECHAZADO' }))
  await sembrar('one_productos', 'q1', lote('q', { status: 'activo' }))
  const db = como('q')
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'q1'), { kgDisponibles: 8 }))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'q1'), { status: 'pausado' }))
  await assertFails(updateDoc(doc(db, 'one_productos', 'q1'), { status: 'activo' }))
  await assertSucceeds(updateDoc(doc(db, 'one_productos', 'q1'), { status: 'borrador' }))
})

test('la reserva de stock del comprador no depende del KYC del caficultor', opciones, async () => {
  await sembrar('one_usuarios', 's', perfil('s', { estadoKyc: 'PENDING_REVIEW' }))
  await sembrar('one_productos', 's1', lote('s', { status: 'activo' }))
  await assertSucceeds(updateDoc(doc(como('comprador'), 'one_productos', 's1'), { kgReservados: 2, updatedAt: serverTimestamp() }))
})

test('nadie más publica el lote de otro; el admin solo cambia el estado al revisarlo', opciones, async () => {
  await sembrar('one_usuarios', 'o', perfil('o', { estadoKyc: 'ACTIVO' }))
  await sembrar('one_productos', 'o1', lote('o', { status: 'en_revision', precioBaseKgCents: 3200 }))
  await assertFails(updateDoc(doc(como('x'), 'one_productos', 'o1'), { status: 'activo' }))
  await assertFails(setDoc(doc(como('x'), 'one_productos', 'o2'), lote('o', { status: 'activo' })))
  // Revisión de lotes: el admin aprueba o rechaza, pero no toca precio ni stock.
  await assertFails(updateDoc(doc(admin(), 'one_productos', 'o1'), { status: 'activo', precioBaseKgCents: 1 }))
  await assertFails(updateDoc(doc(admin(), 'one_productos', 'o1'), { kgDisponibles: 999 }))
  await assertSucceeds(updateDoc(doc(admin(), 'one_productos', 'o1'), { status: 'activo', revisadoPor: 'jefe' }))
})

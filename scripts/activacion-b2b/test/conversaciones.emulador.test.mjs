// firestore.rules contra el emulador: one_wa_chats y one_wa_config (Admin → WhatsApp).
import { test, before, after, beforeEach } from 'node:test'
import { readFileSync } from 'node:fs'
import { initializeTestEnvironment, assertSucceeds, assertFails } from '@firebase/rules-unit-testing'
import { doc, setDoc, getDoc, getDocs, deleteDoc, updateDoc, collection, writeBatch, serverTimestamp } from 'firebase/firestore'

const emulador = process.env.FIRESTORE_EMULATOR_HOST
const opciones = { skip: !emulador && 'sin emulador' }
let env
before(async () => {
  if (!emulador) return
  env = await initializeTestEnvironment({ projectId: 'demo-conversaciones', firestore: { rules: readFileSync(new URL('../../../firestore.rules', import.meta.url), 'utf8') } })
})
after(async () => { await env?.cleanup() })
const admin = () => env.authenticatedContext('jefe', { email: 'tunaywasi@gmail.com', email_verified: true }).firestore()
const otros = () => [env.authenticatedContext('rosa').firestore(), env.unauthenticatedContext().firestore(),
  env.authenticatedContext('x', { email: 'tunaywasi@gmail.com', email_verified: false }).firestore()]
const CHAT = ['one_wa_chats', '51900000001']
beforeEach(async () => {
  if (!emulador) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async c => {
    await setDoc(doc(c.firestore(), ...CHAT), { uid: 'rosa', estado: 'pide', nombre: 'Rosa' })
    await setDoc(doc(c.firestore(), ...CHAT, 'wa_mensajes', 'm'), { q: 'p', texto: 'Hola' })
    await setDoc(doc(c.firestore(), 'one_wa_telefonos', '51900000001'), { uid: 'rosa' })
  })
})

test('solo el admin lee las conversaciones, ni la propia persona', opciones, async () => {
  for (const db of otros()) {
    await assertFails(getDoc(doc(db, ...CHAT))); await assertFails(getDocs(collection(db, 'one_wa_chats')))
    await assertFails(getDocs(collection(db, ...CHAT, 'wa_mensajes'))); await assertFails(getDoc(doc(db, 'one_wa_config', 'avisos')))
    await assertFails(updateDoc(doc(db, ...CHAT), { estado: 'tu', estadoAt: serverTimestamp() }))
  }
  await assertSucceeds(getDocs(collection(admin(), 'one_wa_chats')))
  await assertSucceeds(getDocs(collection(admin(), ...CHAT, 'wa_mensajes')))
  await assertFails(getDoc(doc(admin(), 'one_wa_telefonos', '51900000001')))
})

test('el admin toma y devuelve el chat con su nota; no cambia nada más', opciones, async () => {
  const db = admin(), ref = doc(db, ...CHAT)
  for (const [estado, texto] of [['tu', 'Atiendes tú: Wasi no responde en este chat'], ['wasi', 'Wasi vuelve a atender']]) {
    const l = writeBatch(db)
    l.update(ref, { estado, estadoAt: serverTimestamp() })
    l.set(doc(collection(ref, 'wa_mensajes')), { q: 'n', texto, at: serverTimestamp() })
    await assertSucceeds(l.commit())
  }
  await assertFails(updateDoc(ref, { estado: 'pide', estadoAt: serverTimestamp() }))
  await assertFails(updateDoc(ref, { estado: 'tu', estadoAt: new Date(0) }))
  await assertFails(updateDoc(ref, { estado: 'tu', estadoAt: serverTimestamp(), entranteAt: serverTimestamp() }))
  await assertFails(setDoc(doc(ref, 'wa_mensajes', 'z'), { q: 't', texto: 'hola', at: serverTimestamp() }))
  await assertFails(setDoc(doc(ref, 'wa_mensajes', 'z'), { q: 'n', texto: 'otra cosa', at: serverTimestamp() }))
  await assertFails(updateDoc(doc(ref, 'wa_mensajes', 'm'), { texto: 'x' }))
  await assertFails(deleteDoc(ref)); await assertFails(setDoc(doc(db, 'one_wa_chats', 'nuevo'), { estado: 'tu' }))
})

test('preferencias de aviso: solo correo y dispositivos', opciones, async () => {
  const ref = doc(admin(), 'one_wa_config', 'avisos')
  await assertSucceeds(setDoc(ref, { correo: false }, { merge: true }))
  await assertSucceeds(setDoc(ref, { tokens: ['a'] }, { merge: true }))
  await assertFails(setDoc(ref, { correo: 'si' }, { merge: true }))
  await assertFails(setDoc(ref, { tokens: Array(11).fill('a') }, { merge: true }))
  await assertFails(setDoc(ref, { otro: 1 }, { merge: true }))
})

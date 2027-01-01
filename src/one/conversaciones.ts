// Admin → WhatsApp: conversaciones del número de Wasi. Las guarda Wasi (tunay-wasi-mvp/backend, src/chats.ts);
// las respuestas del admin salen por la Lambda whatsapp-otp (chats.js), desde el mismo número.
import { arrayRemove, arrayUnion, collection, doc, getDoc, limit, limitToLast, onSnapshot, orderBy, query, serverTimestamp, setDoc, writeBatch } from 'firebase/firestore'
import { app, auth, db } from '@/shared/firebase'
import type { ChatWa, MensajeWa } from './conversacionesBase'

const API = import.meta.env.VITE_LAMBDA_WA_URL as string | undefined
const MAX_CHATS = 300
const MAX_MENSAJES = 200

export const escucharChats = (ok: (l: ChatWa[]) => void, error: (e: Error) => void) =>
  onSnapshot(query(collection(db, 'one_wa_chats'), orderBy('ultimoAt', 'desc'), limit(MAX_CHATS)),
    s => ok(s.docs.map(d => ({ ...(d.data({ serverTimestamps: 'estimate' }) as ChatWa), id: d.id }))), error)

export const escucharMensajes = (chatId: string, ok: (l: MensajeWa[]) => void, error: (e: Error) => void) =>
  onSnapshot(query(collection(db, 'one_wa_chats', chatId, 'wa_mensajes'), orderBy('at'), limitToLast(MAX_MENSAJES)),
    s => ok(s.docs.map(d => ({ ...(d.data({ serverTimestamps: 'estimate' }) as MensajeWa), id: d.id }))), error)

/** Toma el chat o se lo devuelve a Wasi. */
export async function quienAtiende(chatId: string, estado: 'tu' | 'wasi'): Promise<void> {
  const ref = doc(db, 'one_wa_chats', chatId)
  const lote = writeBatch(db)
  lote.update(ref, { estado, estadoAt: serverTimestamp() })
  lote.set(doc(collection(ref, 'wa_mensajes')), { q: 'n', texto: estado === 'tu' ? 'Atiendes tú: Wasi no responde en este chat' : 'Wasi vuelve a atender', at: serverTimestamp() })
  await lote.commit()
}

interface Respuesta { ok: boolean; error?: string; puede?: boolean; enviado?: boolean }
async function pedir(ruta: string, cuerpo: object): Promise<Respuesta> {
  const usuario = auth.currentUser
  if (!API || !usuario) return { ok: false, error: 'no_disponible' }
  try {
    const res = await fetch(`${API}/wa/${ruta}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await usuario.getIdToken()}` }, body: JSON.stringify(cuerpo),
    })
    return await res.json() as Respuesta
  } catch (e) {
    console.error('[conversaciones]', e)
    return { ok: false, error: 'red' }
  }
}
export const responderChat = (chatId: string, texto: string) => pedir('responder', { chatId, texto })
/** ¿Wasi puede escribirle a esta persona ahora? */
export const puedeAvisarWasi = (uid: string) => pedir('avisar-aprobado', { uid, consultar: true })
export const avisarPorWasi = (uid: string) => pedir('avisar-aprobado', { uid })

// ─── Cómo avisar al admin ────────────────────────────────────────────────────
// `one_wa_config/avisos`: { correo, tokens }. Cada dispositivo activo es un token.
const avisosRef = () => doc(db, 'one_wa_config', 'avisos')
const K_TOKEN = 'tw_aviso_token'
const guardado = () => { try { return localStorage.getItem(K_TOKEN) } catch { return null } }
const recordar = (t: string | null) => { try { if (t) localStorage.setItem(K_TOKEN, t); else localStorage.removeItem(K_TOKEN) } catch { /* sin almacenamiento */ } }

export async function leerAvisos(): Promise<{ correo: boolean; aqui: boolean }> {
  const d = (await getDoc(avisosRef())).data()
  const mio = guardado()
  return { correo: d?.correo !== false, aqui: !!mio && hayNotificaciones() && Notification.permission === 'granted' && (d?.tokens ?? []).includes(mio) }
}
export const avisarPorCorreo = (correo: boolean) => setDoc(avisosRef(), { correo }, { merge: true })

/** En iPhone las notificaciones solo existen si la página se agregó a la pantalla de inicio. */
export const hayNotificaciones = () => 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window

export async function avisarAqui(si: boolean): Promise<'ok' | 'bloqueado'> {
  if (!si) {
    const mio = guardado()
    if (mio) await setDoc(avisosRef(), { tokens: arrayRemove(mio) }, { merge: true })
    recordar(null)
    return 'ok'
  }
  if (await Notification.requestPermission() !== 'granted') return 'bloqueado'
  const registro = await navigator.serviceWorker.register('/avisos-sw.js')
  await navigator.serviceWorker.ready
  const { getMessaging, getToken } = await import('firebase/messaging')
  const token = await getToken(getMessaging(app), { serviceWorkerRegistration: registro })
  await setDoc(avisosRef(), { tokens: arrayUnion(token) }, { merge: true })
  recordar(token)
  return 'ok'
}

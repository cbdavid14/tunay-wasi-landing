// Admin: cambia funciones, el modo de entrada y quién puede entrar. Cada cambio deja su registro en
// one_cambios_config en la misma operación; las reglas no aceptan uno sin el otro.
import { addDoc, collection, deleteDoc, doc, getDoc, onSnapshot, orderBy, limit, query, runTransaction, serverTimestamp } from 'firebase/firestore'
import type { Timestamp, Transaction } from 'firebase/firestore'
import { auth, db } from '@/shared/firebase'
import { avisarAcceso } from './avisosPedido'
import { cambioDeFuncion, estadoFuncion, leerConfigFeatures } from './featuresBase'
import type { EstadoAcceso, EstadoFuncion, FeatureONE, IngresoWhatsapp, ModoAcceso } from './featuresBase'
import type { Contacto, Invitacion } from './invitaciones'

export interface AccesoONE {
  uid: string
  nombre: string
  rol: string
  via: string
  estado: EstadoAcceso
  piloto: boolean
  creadoAt?: Timestamp | null
}
export interface CambioONE { id: string; texto: string; porEmail: string; at?: Timestamp | null }

export const NOMBRE_ESTADO: Record<EstadoFuncion, string> = { off: 'Apagado', piloto: 'Piloto', todos: 'Todos' }
const configRef = () => doc(db, 'configurations', 'features')

/** Anota el cambio y devuelve los campos que lo enlazan con el documento que cambia. */
export function anotarCambio(tx: Transaction, texto: string) {
  const yo = auth.currentUser
  if (!yo) throw new Error('Tu sesión terminó. Vuelve a entrar.')
  const ref = doc(collection(db, 'one_cambios_config'))
  tx.set(ref, { texto: texto.slice(0, 200), porUid: yo.uid, porEmail: yo.email ?? '', at: serverTimestamp() })
  return { cambioId: ref.id, updatedAt: serverTimestamp() }
}

export async function cambiarFuncion(f: FeatureONE, nombre: string, estado: EstadoFuncion): Promise<void> {
  await runTransaction(db, async tx => {
    const config = leerConfigFeatures((await tx.get(configRef())).data())
    const antes = estadoFuncion(config, f)
    if (antes === estado) return
    const rastro = anotarCambio(tx, `${nombre}: ${NOMBRE_ESTADO[antes]} → ${NOMBRE_ESTADO[estado]}`)
    tx.set(configRef(), { ...cambioDeFuncion(config, f, estado), ...rastro }, { merge: true })
  })
}

export async function cambiarModoAcceso(modo: ModoAcceso): Promise<void> {
  await runTransaction(db, async tx => {
    const config = leerConfigFeatures((await tx.get(configRef())).data())
    if (config.acceso === modo) return
    const rastro = anotarCambio(tx, modo === 'abierto' ? 'Entrada: abierta a todos' : 'Entrada: lista de espera')
    tx.set(configRef(), { acceso: modo, ...rastro }, { merge: true })
  })
}

export async function cambiarIngresoWhatsapp(modo: IngresoWhatsapp): Promise<void> {
  await runTransaction(db, async tx => {
    const config = leerConfigFeatures((await tx.get(configRef())).data())
    if (config.ingresoWhatsapp === modo) return
    const rastro = anotarCambio(tx, modo === 'enviado' ? 'Ingreso por WhatsApp: nosotros enviamos el código' : 'Ingreso por WhatsApp: la persona nos envía el código')
    tx.set(configRef(), { ingresoWhatsapp: modo, ...rastro }, { merge: true })
  })
}

/** Celular y correo para poder avisarle. Solo el admin puede leerlos. */
export async function contactoDe(uid: string): Promise<Contacto> {
  const u = (await getDoc(doc(db, 'one_usuarios', uid))).data()
  return { email: u?.email ?? null, telefono: u?.telefono ?? null, app: u?.appAndroid?.correo ?? null }
}

export function escucharInvitaciones(ok: (l: Invitacion[]) => void, error: (e: Error) => void) {
  return onSnapshot(collection(db, 'one_invitaciones'), s => ok(s.docs.map(d => ({ ...(d.data() as Invitacion), id: d.id }))), error)
}
export async function invitar(i: Invitacion): Promise<void> {
  await addDoc(collection(db, 'one_invitaciones'), { nombre: i.nombre.trim(), correo: i.correo.trim().toLowerCase(), celular: i.celular, creadoAt: serverTimestamp() })
}
export const quitarInvitacion = (id: string) => deleteDoc(doc(db, 'one_invitaciones', id))

async function cambiarAcceso(uid: string, cambio: (a: AccesoONE) => { texto: string; datos: Partial<AccesoONE> } | null) {
  await runTransaction(db, async tx => {
    const ref = doc(db, 'one_accesos', uid)
    const snap = await tx.get(ref)
    if (!snap.exists()) throw new Error('Esta persona ya no está en la lista')
    const c = cambio(snap.data() as AccesoONE)
    if (c) tx.update(ref, { ...c.datos, ...anotarCambio(tx, c.texto) })
  })
}

export async function aprobarAcceso(uid: string): Promise<void> {
  await cambiarAcceso(uid, a => a.estado === 'APROBADO' ? null : { texto: `${a.nombre}: acceso aprobado`, datos: { estado: 'APROBADO' } })
  void avisarAcceso(uid)
}
export const quitarAcceso = (uid: string) => cambiarAcceso(uid, a => a.estado === 'RECHAZADO' ? null
  : { texto: `${a.nombre}: ${a.estado === 'APROBADO' ? 'acceso quitado' : 'acceso rechazado'}`, datos: { estado: 'RECHAZADO', piloto: false } })
export const marcarPiloto = (uid: string, piloto: boolean) => cambiarAcceso(uid, a => a.estado !== 'APROBADO' || a.piloto === piloto ? null
  : { texto: `${a.nombre}: ${piloto ? 'ahora es piloto' : 'ya no es piloto'}`, datos: { piloto } })

export function escucharAccesos(ok: (l: AccesoONE[]) => void, error: (e: Error) => void) {
  return onSnapshot(query(collection(db, 'one_accesos'), orderBy('creadoAt', 'desc')), s => ok(s.docs.map(d => ({ ...(d.data() as AccesoONE), uid: d.id }))), error)
}
export function escucharCambios(ok: (l: CambioONE[]) => void, error: (e: Error) => void) {
  return onSnapshot(query(collection(db, 'one_cambios_config'), orderBy('at', 'desc'), limit(20)), s => ok(s.docs.map(d => ({ ...(d.data() as CambioONE), id: d.id }))), error)
}

// Lectura y publicación de la ficha pública del caficultor (one_caficultores/{uid}).
import { db } from '@/shared/firebase'
import { arrayRemove, arrayUnion, collection, doc, getDoc, getDocs, query, setDoc, updateDoc, where } from 'firebase/firestore'
import { ONE_COLLECTIONS } from './config'
import { fichaPublica, fichasIguales, leerFinca, type CertFinca, type FichaCaficultor } from './ficha'

const ref = (uid: string) => doc(db, ONE_COLLECTIONS.CAFICULTORES, uid)

export async function fetchFichas(): Promise<FichaCaficultor[]> {
  const snap = await getDocs(query(collection(db, ONE_COLLECTIONS.CAFICULTORES), where('visible', '==', true)))
  return snap.docs.map(d => ({ ...d.data(), uid: d.id }) as FichaCaficultor)
}

export async function fetchFicha(uid: string): Promise<FichaCaficultor | null> {
  const snap = await getDoc(ref(uid))
  return snap.exists() && snap.data().visible === true ? { ...snap.data(), uid } as FichaCaficultor : null
}

/** Actualiza la ficha del caficultor con lo que tiene en Mi Finca. No escribe si no cambió nada. */
export async function publicarFicha(uid: string): Promise<void> {
  const [usuario, actual] = await Promise.all([getDoc(doc(db, ONE_COLLECTIONS.USUARIOS, uid)), getDoc(ref(uid))])
  const ficha = fichaPublica(uid, usuario.data(), actual.data()?.certsVerificadas ?? [])
  if (ficha && !fichasIguales(ficha, actual.data())) await setDoc(ref(uid), ficha)
}

const alDia = new Set<string>()
/** Una vez por visita: recoge aprobaciones, reseñas o datos guardados desde otra versión de la app. */
export function ponerFichaAlDia(uid: string): void {
  if (alDia.has(uid)) return
  alDia.add(uid)
  publicarFicha(uid).catch(e => { alDia.delete(uid); console.warn('No se pudo actualizar la ficha pública', e) })
}

export interface CertPorRevisar extends CertFinca { uid: string; caficultor: string; verificada: boolean }

/** Certificaciones de los caficultores aprobados, con lo que ya verificó el admin. */
export async function fetchCertificaciones(caficultores: { uid: string; nombre?: string }[]): Promise<CertPorRevisar[]> {
  const con = caficultores.map(c => ({ c, certs: leerFinca(c).certificaciones })).filter(x => x.certs.length)
  const fichas = await Promise.all(con.map(x => getDoc(ref(x.c.uid))))
  return con.flatMap(({ c, certs }, i) => fichas[i].exists()
    ? certs.map(x => ({ ...x, uid: c.uid, caficultor: c.nombre ?? '', verificada: (fichas[i].data()?.certsVerificadas ?? []).includes(x.nombre) }))
    : [])
}

export async function verificarCertificacion(uid: string, nombre: string, verificada: boolean): Promise<void> {
  await updateDoc(ref(uid), { certsVerificadas: verificada ? arrayUnion(nombre) : arrayRemove(nombre) })
}

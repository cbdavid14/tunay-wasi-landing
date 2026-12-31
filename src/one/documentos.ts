// TunayWasi ONE — unicidad de documentos de identidad (REG-01 → REG-05)
//
// Índice `one_documentos/{clave}`: DNI_<dni> y RUC_<ruc>, un documento por número y una sola cuenta por
// número, venda o compre. La unicidad la garantiza firestore.rules: el perfil no acepta un DNI o RUC que la
// cuenta no tenga reservado, y nadie salvo el admin puede leer el índice.
import { doc, deleteDoc, getDoc, serverTimestamp, writeBatch, type DocumentData, type UpdateData } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { clavesDe, clavesDelPerfil, MSG_DOCUMENTO } from './documentosBase'

const COLECCION = 'one_documentos'

export function esDniValido(dni: string): boolean {
  return /^\d{8}$/.test(dni)
}

/**
 * REG-04 — Formato RUC SUNAT: 11 dígitos, prefijo válido y dígito verificador (módulo 11).
 * @param prefijos 10 = persona natural con negocio · 15/17 = casos especiales · 20 = persona jurídica
 */
export function esRucValido(ruc: string, prefijos: readonly string[] = ['10', '15', '17', '20']): boolean {
  if (!/^\d{11}$/.test(ruc)) return false
  if (!prefijos.includes(ruc.slice(0, 2))) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  const suma = pesos.reduce((acc, p, i) => acc + p * Number(ruc[i]), 0)
  let dv = 11 - (suma % 11)
  if (dv === 10) dv = 0
  if (dv === 11) dv = 1
  return dv === Number(ruc[10])
}

/** Mensaje de error de formato de RUC, o null si es válido. */
export function errorFormatoRuc(ruc: string, prefijos: readonly string[] = ['10', '15', '17', '20']): string | null {
  if (!/^\d{11}$/.test(ruc)) return 'El RUC debe tener 11 dígitos.'
  if (!prefijos.includes(ruc.slice(0, 2))) return `El RUC debe empezar con ${prefijos.join(', ')}.`
  if (!esRucValido(ruc, prefijos)) return 'El RUC no es válido — revisa el número (dígito verificador incorrecto).'
  return null
}

export class DocumentoDuplicadoError extends Error {
  readonly code = 'documento-duplicado'
  constructor(readonly tipo: 'DNI' | 'RUC') { super(MSG_DOCUMENTO[tipo]) }
}

export function esDocumentoDuplicado(e: unknown): e is DocumentoDuplicadoError {
  return e instanceof DocumentoDuplicadoError
}

/**
 * Guarda `campos` en el perfil y reserva su DNI o RUC en la misma operación: o entra todo, o nada.
 * Si el número es de otra cuenta lanza DocumentoDuplicadoError. Al cambiarlo, suelta el anterior.
 */
export async function guardarConDocumentos(
  uid: string, documentos: { dni?: string | null; ruc?: string | null }, campos: UpdateData<DocumentData>,
): Promise<void> {
  const ref = doc(db, 'one_usuarios', uid)
  const antes = (await getDoc(ref)).data() ?? {}
  const claves = clavesDe(documentos)
  const lote = writeBatch(db)
  for (const clave of claves) {
    lote.set(doc(db, COLECCION, clave), {
      uid, rol: antes.rol ?? '', tipo: clave.startsWith('RUC_') ? 'RUC' : 'DNI', createdAt: serverTimestamp(),
    })
  }
  lote.update(ref, campos)
  try {
    await lote.commit()
  } catch (e) {
    // Las reglas no dicen cuál falló. Si el perfil ya usaba esos números, el problema es otro.
    const nuevas = claves.filter(c => !clavesDelPerfil(antes).includes(c))
    if ((e as { code?: string })?.code === 'permission-denied' && nuevas.length) {
      throw new DocumentoDuplicadoError(nuevas[0].startsWith('RUC_') ? 'RUC' : 'DNI')
    }
    throw e
  }
  // Las reglas no dejan soltar un número que el perfil todavía usa.
  await Promise.all(clavesDelPerfil(antes).filter(c => !claves.includes(c)).map(c => deleteDoc(doc(db, COLECCION, c)).catch(() => {})))
}

/** ESC-06 — CCI: 20 dígitos. Se aceptan espacios y guiones al escribirlo. */
export const normalizarCci = (cci: string) => cci.replace(/[\s-]/g, '')
export const esCciValido = (cci: string) => /^\d{20}$/.test(normalizarCci(cci))

// TRIB-01 — Habilitación progresiva para vender café tostado (TYPE_B) o molido (TYPE_C).
// El caficultor registra una sola vez su RUC propio (10 o 20), la razón social y el Registro
// Sanitario DIGESA con su certificado. Queda en PENDING_REVIEW hasta que un admin lo aprueba.
// Para café verde (TYPE_A) basta con el DNI.
import { doc, getDoc, serverTimestamp, updateDoc, type Firestore } from 'firebase/firestore'
import { enlaceArchivo, subirArchivoPrivado } from './archivosPrivados'
import { errorFormatoRuc, guardarConDocumentos } from './documentos'
import type { HabilitacionTostado, TostadoValidationStatus } from './types'

export const PREFIJOS_RUC_TOSTADO = ['10', '20'] as const
export const TAMANO_MAX_CERTIFICADO = 5 * 1024 * 1024   // 5 MB después de comprimir
const LADO_MAX_IMAGEN = 1600
const CALIDAD_JPEG = 0.72

/** Error de RUC para la habilitación, o null si es válido. RUC 10: dígitos 3 a 10 = DNI (TRIB-04). */
export function errorRucTostado(ruc: string, dni?: string | null): string | null {
  const formato = errorFormatoRuc(ruc, PREFIJOS_RUC_TOSTADO)
  if (formato) return formato
  if (ruc.startsWith('10') && dni && /^\d{8}$/.test(dni) && ruc.slice(2, 10) !== dni) {
    return 'Tu RUC 10 debe corresponder a tu DNI (los dígitos 3 al 10 son tu DNI).'
  }
  return null
}

export function errorRegistroDigesa(codigo: string): string | null {
  const limpio = codigo.trim()
  if (limpio.length < 5) return 'Escribe el código completo del Registro Sanitario.'
  if (!/^[A-Za-z0-9][A-Za-z0-9\-./ ]{3,39}$/.test(limpio)) return 'El código solo puede tener letras, números, guiones y puntos.'
  return null
}

export interface ConsultaSunat { razonSocial: string; estado?: string; condicion?: string; direccion?: string }

export type ResultadoRuc =
  | { tipo: 'ok'; datos: ConsultaSunat & { activo: boolean; habido: boolean } }
  | { tipo: 'no_existe' }
  | { tipo: 'sin_servicio' }

/**
 * Consulta el RUC en la Lambda sunat-ruc, que lee el padrón reducido de SUNAT (descarga diaria oficial).
 * 'sin_servicio' cuando la Lambda no está configurada o no responde: la persona escribe la razón social
 * a mano y la validación nocturna (o el admin) la compara con SUNAT antes de aprobar.
 */
export async function consultarRuc(ruc: string): Promise<ResultadoRuc> {
  const base = (import.meta.env.VITE_LAMBDA_SUNAT_URL as string | undefined)?.replace(/\/+$/, '')
  if (!base) return { tipo: 'sin_servicio' }
  try {
    const r = await fetch(`${base}/sunat/ruc?numero=${encodeURIComponent(ruc)}`, { signal: AbortSignal.timeout(12_000) })
    if (r.status === 404) return { tipo: 'no_existe' }
    if (!r.ok) return { tipo: 'sin_servicio' }
    const d = await r.json() as { razonSocial?: string; estado?: string; condicion?: string; direccion?: string; activo?: boolean; habido?: boolean }
    if (!d.razonSocial) return { tipo: 'sin_servicio' }
    return {
      tipo: 'ok',
      datos: {
        razonSocial: d.razonSocial, estado: d.estado, condicion: d.condicion, direccion: d.direccion,
        activo: d.activo ?? (d.estado ?? '').toUpperCase() === 'ACTIVO',
        habido: d.habido ?? (d.condicion ?? '').toUpperCase() === 'HABIDO',
      },
    }
  } catch {
    return { tipo: 'sin_servicio' }
  }
}

/** Igual que consultarRuc, pero null si no hay respuesta de SUNAT (el caficultor escribe la razón social). */
export async function consultarRucSunat(ruc: string): Promise<ConsultaSunat | null> {
  const r = await consultarRuc(ruc)
  return r.tipo === 'ok' ? r.datos : null
}

/** true si SUNAT dijo que el contribuyente no está Activo o no está Habido. */
export function sunatNoHabilitado(c: ConsultaSunat | null): boolean {
  if (!c) return false
  const estado = (c.estado ?? '').toUpperCase()
  const condicion = (c.condicion ?? '').toUpperCase()
  return (!!estado && estado !== 'ACTIVO') || (!!condicion && condicion !== 'HABIDO')
}

/** Comprime una foto antes de subirla (lado mayor 1600 px, JPEG). Los PDF se suben tal cual. */
export async function comprimirCertificado(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) return file
  try {
    const bitmap = await createImageBitmap(file)
    const escala = Math.min(1, LADO_MAX_IMAGEN / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bitmap.width * escala)
    canvas.height = Math.round(bitmap.height * escala)
    canvas.getContext('2d')?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    bitmap.close()
    const blob = await new Promise<Blob | null>(res => canvas.toBlob(res, 'image/jpeg', CALIDAD_JPEG))
    return blob && blob.size < file.size ? blob : file
  } catch {
    return file
  }
}

export function errorArchivoCertificado(file: File): string | null {
  const ok = file.type === 'application/pdf' || ['image/jpeg', 'image/png', 'image/webp', 'image/heic'].includes(file.type)
  if (!ok) return 'Sube una foto (JPG, PNG) o un PDF del certificado.'
  if (file.type === 'application/pdf' && file.size > TAMANO_MAX_CERTIFICADO) return 'El PDF pesa más de 5 MB.'
  return null
}

export interface DatosHabilitacion {
  ruc: string
  razonSocial: string
  registroSanitarioDigesa: string
  sunat?: ConsultaSunat | null
}

/**
 * Sube el certificado como archivo privado y deja la habilitación en PENDING_REVIEW.
 * Las reglas solo permiten al dueño escribir PENDING_REVIEW; aprobar es tarea del admin.
 */
export async function enviarHabilitacionTostado(
  db: Firestore, uid: string, datos: DatosHabilitacion, certificado: File,
): Promise<HabilitacionTostado> {
  // Las reglas no aceptan otro envío mientras uno está en revisión o aprobado: no es un RUC repetido.
  const estado = (await getDoc(doc(db, 'one_usuarios', uid))).data()?.caficultor?.tostadoValidationStatus
  if (estado === 'PENDING_REVIEW' || estado === 'APPROVED') throw new Error('Tu solicitud ya fue enviada.')
  const blob = await comprimirCertificado(certificado)
  if (blob.size > TAMANO_MAX_CERTIFICADO) throw new Error('El certificado pesa más de 5 MB.')
  const tipo = blob.type || certificado.type
  // Las reglas de Firestore esperan la ruta sin el prefijo: privado/digesa/{uid}/…
  const certificadoPath = (await subirArchivoPrivado(blob, 'digesa', uid)).replace('priv://', '')

  const habilitacion: HabilitacionTostado = {
    ruc: datos.ruc,
    razonSocial: datos.razonSocial.trim(),
    registroSanitarioDigesa: datos.registroSanitarioDigesa.trim().toUpperCase(),
    certificadoPath,
    certificadoTipo: tipo,
    ...(datos.sunat?.estado ? { sunatEstado: datos.sunat.estado } : {}),
    ...(datos.sunat?.condicion ? { sunatCondicion: datos.sunat.condicion } : {}),
  }
  await guardarConDocumentos(uid, { ruc: datos.ruc }, {
    'caficultor.tostadoValidationStatus': 'PENDING_REVIEW' satisfies TostadoValidationStatus,
    'caficultor.habilitacionTostado': { ...habilitacion, enviadoAt: serverTimestamp() },
    updatedAt: serverTimestamp(),
  })
  return habilitacion
}

/** Admin: enlace temporal para ver el certificado (la ruta no es pública). */
export function urlCertificado(path: string): Promise<string> {
  return enlaceArchivo(`priv://${path}`)
}

/** Admin: aprueba o rechaza la habilitación. Rechazar exige un motivo que el caficultor verá. */
export async function decidirHabilitacionTostado(db: Firestore, args: {
  uid: string
  habilitacion: HabilitacionTostado
  resultado: 'APPROVED' | 'REJECTED'
  motivo?: string
  adminEmail: string
}): Promise<void> {
  const motivo = args.motivo?.trim() ?? ''
  if (args.resultado === 'REJECTED' && motivo.length < 10) throw new Error('Escribe el motivo del rechazo (mínimo 10 caracteres).')
  const { motivoRechazo: _m, ...resto } = args.habilitacion
  await updateDoc(doc(db, 'one_usuarios', args.uid), {
    'caficultor.tostadoValidationStatus': args.resultado,
    'caficultor.habilitacionTostado': {
      ...resto,
      ...(args.resultado === 'REJECTED' ? { motivoRechazo: motivo } : {}),
      revisadoPor: args.adminEmail,
      revisadoAt: serverTimestamp(),
    },
    updatedAt: serverTimestamp(),
  })
}

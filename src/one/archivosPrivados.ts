// Archivos privados en Cloudinary (SEC-04): DNI, selfies, comprobantes, documentos y fotos de reclamos.
// En Firestore se guarda su ruta, priv://…, que por sí sola no abre nada. La Lambda archivos-privados da el
// permiso para subir y un enlace que vence para verlo, solo a su dueño y al admin (lambda/archivos-privados/rutas.js).
// Las rutas gs:// son de antes, cuando estos archivos iban a Firebase Storage.
import { useEffect, useState } from 'react'
import { auth } from '../shared/firebase'

export type CarpetaPrivada = 'vouchers' | 'empresa' | 'constancias' | 'evidencias' | 'kyc' | 'digesa'

const PREFIJO = 'priv://'
const MAX_BYTES = 10 * 1024 * 1024

/** Valida tipo y tamaño antes de subir. Cloudinary revisa el formato otra vez. */
export function problemaArchivoPrivado(file: Blob): string | null {
  const tipoOk = file.type.startsWith('image/') || file.type === 'application/pdf'
  if (!tipoOk) return 'Sube una imagen o un PDF.'
  if (file.size >= MAX_BYTES) return 'El archivo pesa más de 10 MB.'
  return null
}

async function pedir<T>(accion: 'firma' | 'enlace', datos: Record<string, unknown>): Promise<T> {
  const base = (import.meta.env.VITE_LAMBDA_ARCHIVOS_URL as string | undefined)?.replace(/\/$/, '')
  if (!base) throw new Error('Falta configurar la subida de archivos privados')
  if (!auth.currentUser) throw new Error('Inicia sesión para continuar')
  const res = await fetch(`${base}/archivos/${accion}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${await auth.currentUser.getIdToken()}` },
    body: JSON.stringify(datos),
  })
  if (!res.ok) throw new Error(res.status === 403 ? 'No tienes permiso para este archivo' : 'No se pudo preparar el archivo')
  return res.json()
}

async function subir(file: Blob, carpeta: CarpetaPrivada | 'pedidos', ids: string[]): Promise<string> {
  const problema = problemaArchivoPrivado(file)
  if (problema) throw new Error(problema)
  const { url, campos, ruta } = await pedir<{ url: string; campos: Record<string, string>; ruta: string }>('firma', { carpeta, ids })
  const fd = new FormData()
  for (const [k, v] of Object.entries(campos)) fd.append(k, v)
  fd.append('file', file)
  const res = await fetch(url, { method: 'POST', body: fd })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data?.format) throw new Error(data?.error?.message ?? 'No se pudo subir el archivo')
  return `${PREFIJO}${ruta}.${data.format}`
}

/**
 * Sube un archivo privado y devuelve su ruta priv://.
 * dueño = uid de quien sube o, en constancias, del caficultor que debe verlo (las sube el admin).
 */
export function subirArchivoPrivado(file: Blob, carpeta: CarpetaPrivada, duenoId: string): Promise<string> {
  return subir(file, carpeta, [duenoId])
}

/** Foto de un pedido que ven el comprador, el caficultor y el admin (reclamo, guía, embalaje). */
export async function subirArchivoPedido(file: Blob, compradorId: string, caficultorId: string): Promise<string> {
  if (!compradorId || !caficultorId) throw new Error('Falta el comprador o el caficultor del pedido')
  return subir(file, 'pedidos', [compradorId, caficultorId])
}

export function esArchivoPrivado(url: string | undefined | null): boolean {
  return !!url && (url.startsWith(PREFIJO) || url.startsWith('gs://'))
}

/** Enlace para abrir el archivo: dura una hora. Las URL públicas antiguas pasan tal cual. */
export async function enlaceArchivo(url: string): Promise<string> {
  if (url.startsWith(PREFIJO)) return (await pedir<{ enlace: string }>('enlace', { ruta: url.slice(PREFIJO.length) })).enlace
  if (url.startsWith('gs://')) {
    const [{ ref, getDownloadURL }, { storage }] = await Promise.all([import('firebase/storage'), import('../shared/firebase')])
    return getDownloadURL(ref(storage, url))
  }
  return url
}

/** Hook para pintar el enlace o la miniatura de un archivo que puede ser privado. */
export function useEnlaceArchivo(url: string | undefined | null): { enlace: string; cargando: boolean; error: boolean } {
  const [enlace, setEnlace] = useState(url && !esArchivoPrivado(url) ? url : '')
  const [cargando, setCargando] = useState(esArchivoPrivado(url))
  const [error, setError] = useState(false)
  useEffect(() => {
    let vivo = true
    if (!url) { setEnlace(''); setCargando(false); setError(false); return }
    if (!esArchivoPrivado(url)) { setEnlace(url); setCargando(false); setError(false); return }
    setCargando(true); setError(false)
    enlaceArchivo(url)
      .then(u => { if (vivo) setEnlace(u) })
      .catch(() => { if (vivo) setError(true) })
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [url])
  return { enlace, cargando, error }
}

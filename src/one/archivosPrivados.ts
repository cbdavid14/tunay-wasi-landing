// Archivos privados en Firebase Storage (SEC-04).
// Se guarda en Firestore la ruta gs:// y se convierte en enlace solo al mostrarlo, con la sesión de quien mira.
// Las reglas de storage.rules dejan leer cada ruta solo al dueño y al admin.
import { useEffect, useState } from 'react'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import { storage } from '../shared/firebase'

export type CarpetaPrivada = 'vouchers' | 'empresa' | 'constancias' | 'evidencias'

const MAX_BYTES = 10 * 1024 * 1024

function nombreSeguro(nombre: string): string {
  const limpio = nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9._-]/g, '_')
  return limpio.slice(-60) || 'archivo'
}

/** Valida tipo y tamaño antes de subir; las reglas de Storage hacen la misma revisión. */
export function problemaArchivoPrivado(file: File): string | null {
  const tipoOk = file.type.startsWith('image/') || file.type === 'application/pdf'
  if (!tipoOk) return 'Sube una imagen o un PDF.'
  if (file.size >= MAX_BYTES) return 'El archivo pesa más de 10 MB.'
  return null
}

/**
 * Sube un archivo a privado/{carpeta}/{dueño}/… y devuelve su ruta gs://.
 * dueño = uid de quien sube (vouchers, empresa) o del caficultor que debe verlo (constancias, lo sube el admin).
 */
export async function subirArchivoPrivado(file: File, carpeta: CarpetaPrivada, duenoId: string): Promise<string> {
  const problema = problemaArchivoPrivado(file)
  if (problema) throw new Error(problema)
  const ruta = `privado/${carpeta}/${duenoId}/${Date.now()}_${nombreSeguro(file.name)}`
  const snap = await uploadBytes(storageRef(storage, ruta), file, { contentType: file.type })
  return snap.ref.toString()
}

/**
 * Foto de un pedido que deben ver el comprador, el caficultor y el admin (reclamo, guía, embalaje).
 * Va a privado/pedidos/{comprador}/{caficultor}/… y devuelve su ruta gs://.
 */
export async function subirArchivoPedido(file: File, compradorId: string, caficultorId: string): Promise<string> {
  const problema = problemaArchivoPrivado(file)
  if (problema) throw new Error(problema)
  if (!compradorId || !caficultorId) throw new Error('Falta el comprador o el caficultor del pedido')
  const ruta = `privado/pedidos/${compradorId}/${caficultorId}/${Date.now()}_${nombreSeguro(file.name)}`
  const snap = await uploadBytes(storageRef(storage, ruta), file, { contentType: file.type })
  return snap.ref.toString()
}

export function esRutaStorage(url: string | undefined | null): boolean {
  return !!url && url.startsWith('gs://')
}

/** Devuelve un enlace para abrir el archivo: las URLs viejas (Cloudinary) pasan tal cual. */
export async function enlaceArchivo(url: string): Promise<string> {
  if (!esRutaStorage(url)) return url
  return getDownloadURL(storageRef(storage, url))
}

/** Hook para pintar el enlace o la miniatura de un archivo que puede ser privado. */
export function useEnlaceArchivo(url: string | undefined | null): { enlace: string; cargando: boolean; error: boolean } {
  const [enlace, setEnlace] = useState(url && !esRutaStorage(url) ? url : '')
  const [cargando, setCargando] = useState(esRutaStorage(url))
  const [error, setError] = useState(false)
  useEffect(() => {
    let vivo = true
    if (!url) { setEnlace(''); setCargando(false); setError(false); return }
    if (!esRutaStorage(url)) { setEnlace(url); setCargando(false); setError(false); return }
    setCargando(true); setError(false)
    enlaceArchivo(url)
      .then(u => { if (vivo) setEnlace(u) })
      .catch(() => { if (vivo) setError(true) })
      .finally(() => { if (vivo) setCargando(false) })
    return () => { vivo = false }
  }, [url])
  return { enlace, cargando, error }
}

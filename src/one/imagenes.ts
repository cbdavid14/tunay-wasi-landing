/**
 * Miniaturas livianas para tarjetas pequeñas.
 * Cloudinary: inserta la transformación (ancho ×2 para pantallas densas, recorte, formato y calidad automáticos).
 * Unsplash: ajusta el parámetro w. Otras URLs se devuelven igual.
 */
export function miniatura(url: string | undefined | null, ancho: number): string | undefined {
  if (!url) return undefined
  const w = Math.round(ancho * 2)
  if (url.includes('res.cloudinary.com') && url.includes('/upload/')) {
    return url.replace('/upload/', `/upload/w_${w},c_fill,f_auto,q_auto/`)
  }
  if (url.includes('images.unsplash.com')) {
    const u = new URL(url)
    u.searchParams.set('w', String(w))
    u.searchParams.set('auto', 'format')
    u.searchParams.set('q', '70')
    return u.toString()
  }
  return url
}

/**
 * Carpeta de Cloudinary para lo público, separada por ambiente: publico-prod/… solo en el proyecto
 * de producción; QA y el emulador usan publico-qa/…. Igual que CarpetaPublica.kt en Android.
 */
export function carpetaPublica(projectId: string | undefined, carpeta: string): string {
  return `${projectId === 'tunay-wasi' ? 'publico-prod' : 'publico-qa'}/${carpeta}`
}

/** Sube una foto que cualquiera puede ver (perfil, lotes, chat) a Cloudinary. Las privadas van por archivosPrivados.ts. */
export async function subirFotoPublica(file: File, carpeta = 'one_caficultor'): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
  if (!cloudName || !uploadPreset) throw new Error('Subida de archivos no configurada')
  const fd = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', uploadPreset)
  fd.append('folder', carpetaPublica(import.meta.env.VITE_FIREBASE_PROJECT_ID, carpeta))
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: fd })
  const data = await res.json()
  if (!res.ok || !data.secure_url) throw new Error(data.error?.message ?? 'No se pudo subir la foto')
  return data.secure_url
}

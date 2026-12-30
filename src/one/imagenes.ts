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

/** Sube una foto que cualquiera puede ver (perfil, lotes) a Cloudinary. Las privadas van por archivosPrivados.ts. */
export async function subirFotoPublica(file: File, carpeta = 'one_caficultor'): Promise<string> {
  const fd = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET)
  fd.append('folder', carpeta)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${import.meta.env.VITE_CLOUDINARY_CLOUD_NAME}/image/upload`, { method: 'POST', body: fd })
  const data = await res.json()
  if (!data.secure_url) throw new Error(data.error?.message ?? 'No se pudo subir la foto')
  return data.secure_url
}

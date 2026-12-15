// Descarga de la Ficha RUC (Cloudinary propio) y lectura de su texto con AWS Rekognition.
// Una Ficha RUC en PDF se pide a Cloudinary como imagen de su primera página.
import { RekognitionClient, DetectTextCommand } from '@aws-sdk/client-rekognition'

const MAX_BYTES = 5 * 1024 * 1024   // límite de Rekognition para imágenes en bytes

export class FichaInvalida extends Error {
  constructor(motivo) { super(motivo); this.motivo = motivo }
}

/** La URL la escribe el usuario: solo se aceptan archivos del Cloudinary propio. */
export function urlPermitida(url, cloudName) {
  try {
    const u = new URL(url)
    return !!cloudName && u.protocol === 'https:' && u.hostname === 'res.cloudinary.com' && !u.port &&
      !u.username && u.pathname.startsWith(`/${cloudName}/image/upload/`)
  } catch { return false }
}

/** PDF → primera página en JPG, con la transformación de Cloudinary. */
export function urlComoImagen(url) {
  const u = new URL(url)
  if (!/\.pdf$/i.test(u.pathname)) return url
  u.pathname = u.pathname.replace('/image/upload/', '/image/upload/pg_1,f_jpg/').replace(/\.pdf$/i, '.jpg')
  return u.toString()
}

async function descargar(url, cloudName) {
  if (!urlPermitida(url, cloudName)) throw new FichaInvalida('FICHA_ORIGEN_NO_PERMITIDO')
  const res = await fetch(urlComoImagen(url), { redirect: 'error', signal: AbortSignal.timeout(20_000) })
  if (!res.ok) throw new FichaInvalida('FICHA_NO_DISPONIBLE')
  const trozos = []
  let total = 0
  for await (const t of res.body) {
    total += t.length
    if (total > MAX_BYTES) throw new FichaInvalida('FICHA_DEMASIADO_GRANDE')
    trozos.push(t)
  }
  const b = Buffer.concat(trozos)
  const jpeg = b[0] === 0xff && b[1] === 0xd8
  const png = b.subarray(0, 4).toString('hex') === '89504e47'
  if (!jpeg && !png) throw new FichaInvalida('FICHA_FORMATO_NO_SOPORTADO')
  return b
}

export function crearLectorDeFichas({ region, cloudName }) {
  const cliente = new RekognitionClient({ region })
  return async function leer(empresa) {
    const imagen = await descargar(empresa.fichaRucUrl, cloudName)
    const texto = await cliente.send(new DetectTextCommand({ Image: { Bytes: imagen } }))
    return (texto.TextDetections ?? []).filter(t => t.Type === 'LINE').map(t => t.DetectedText)
  }
}

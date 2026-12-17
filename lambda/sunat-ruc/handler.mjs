// GET /sunat/ruc?numero=20XXXXXXXXX → razón social, estado y condición del contribuyente,
// leídos del índice del padrón reducido de SUNAT que arma el workflow padron-sunat (S3).
// No llama a SUNAT en cada consulta: SUNAT publica el padrón como descarga diaria, no como API.
import { gunzipSync } from 'node:zlib'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { claveFragmento, esRucValido, buscarEnFragmento } from './indice.mjs'

const BUCKET = process.env.PADRON_BUCKET || ''
const PREFIJO = (process.env.PADRON_PREFIJO || 'padron').replace(/\/+$/, '')
const DIRECTORIO = process.env.PADRON_DIR || ''          // solo para pruebas locales
const ORIGENES = (process.env.ALLOWED_ORIGIN || '').split(',').map(s => s.trim()).filter(Boolean)

const MAX_EN_MEMORIA = 40
const cache = new Map()   // clave → texto del fragmento (los más recientes)
let s3

async function leerObjeto(ruta) {
  if (DIRECTORIO) return readFile(join(DIRECTORIO, ruta)).catch(e => (e.code === 'ENOENT' ? null : Promise.reject(e)))
  if (!BUCKET) throw new Error('sin índice configurado')
  const { S3Client, GetObjectCommand } = await import('@aws-sdk/client-s3')
  s3 ??= new S3Client({})
  try {
    const r = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: `${PREFIJO}/${ruta}` }))
    return Buffer.from(await r.Body.transformToByteArray())
  } catch (e) {
    if (e.name === 'NoSuchKey') return null
    throw e
  }
}

async function fragmento(clave) {
  if (cache.has(clave)) {
    const t = cache.get(clave)
    cache.delete(clave); cache.set(clave, t)
    return t
  }
  const gz = await leerObjeto(`${clave}.txt.gz`)
  const texto = gz ? gunzipSync(gz).toString('utf8') : ''
  cache.set(clave, texto)
  if (cache.size > MAX_EN_MEMORIA) cache.delete(cache.keys().next().value)
  return texto
}

let manifiesto
async function fechaIndice() {
  if (manifiesto !== undefined) return manifiesto?.fecha ?? null
  try { manifiesto = JSON.parse((await leerObjeto('manifiesto.json'))?.toString('utf8') ?? 'null') } catch { manifiesto = null }
  return manifiesto?.fecha ?? null
}

function cabeceras(event) {
  const origen = event?.headers?.origin ?? event?.headers?.Origin ?? ''
  const permitido = ORIGENES.includes(origen) ? origen : (ORIGENES[0] ?? '')
  return {
    'Content-Type': 'application/json',
    'Access-Control-Allow-Origin': permitido,
    'Access-Control-Allow-Methods': 'GET,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    Vary: 'Origin',
  }
}

const responder = (event, statusCode, cuerpo, extra = {}) =>
  ({ statusCode, headers: { ...cabeceras(event), ...extra }, body: JSON.stringify(cuerpo) })

export async function consultarRuc(event) {
  const metodo = event?.requestContext?.http?.method ?? event?.httpMethod ?? 'GET'
  if (metodo === 'OPTIONS') return { statusCode: 204, headers: cabeceras(event), body: '' }
  const ruc = String(event?.queryStringParameters?.numero ?? '').replace(/\D/g, '')
  if (!esRucValido(ruc)) return responder(event, 400, { error: 'RUC_INVALIDO' })
  try {
    const fila = buscarEnFragmento(await fragmento(claveFragmento(ruc)), ruc)
    if (!fila) return responder(event, 404, { error: 'NO_EXISTE', ruc })
    return responder(event, 200, { ...fila, actualizado: await fechaIndice() }, { 'Cache-Control': 'public, max-age=3600' })
  } catch (e) {
    console.error('consultarRuc', e.message)
    return responder(event, 503, { error: 'SIN_INDICE' })
  }
}

/** Solo para pruebas. */
export function _limpiarCache() { cache.clear(); manifiesto = undefined }

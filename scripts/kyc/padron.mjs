// Padrón reducido de RUC (SUNAT): descarga oficial y gratuita, ~400 MB comprimidos.
// La velocidad varía mucho y la conexión puede cortarse: se descarga a un archivo temporal que se
// reanuda, y se borra al terminar. En memoria solo se conservan los RUC pedidos.
// Solo usa Node (fetch y zlib), sin curl ni funzip: así corre igual en GitHub Actions y en AWS Lambda.
import { createInterface } from 'node:readline'
import { createReadStream, createWriteStream } from 'node:fs'
import { mkdtemp, rm, stat, open } from 'node:fs/promises'
import { createInflateRaw } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const URL_PADRON = 'https://www2.sunat.gob.pe/padron_reducido_ruc.zip'

const VELOCIDAD_MINIMA = 10_000   // bytes/s
const VENTANA_LENTA_MS = 60_000   // corta si pasa este tiempo por debajo de VELOCIDAD_MINIMA

const tamano = async ruta => (await stat(ruta).catch(() => null))?.size ?? 0

/** Un intento: pide desde el byte que ya hay y agrega al archivo. Lanza si la conexión se corta. */
async function intentar(url, destino, limiteMs) {
  const desde = await tamano(destino)
  const control = new AbortController()
  const reloj = setTimeout(() => control.abort(new Error('tiempo agotado')), Math.max(1, limiteMs - Date.now()))
  try {
    const res = await fetch(url, {
      headers: desde ? { Range: `bytes=${desde}-` } : {},
      signal: control.signal,
      redirect: 'follow',
    })
    if (res.status === 416) return               // ya estaba completo
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    // 200 a un pedido con Range: el servidor no permite reanudar, se empieza de nuevo
    const reanuda = desde > 0 && res.status === 206
    const archivo = createWriteStream(destino, { flags: reanuda ? 'a' : 'w' })
    const escrito = new Promise((ok, mal) => { archivo.on('finish', ok); archivo.on('error', mal) })
    let enVentana = 0
    let inicioVentana = Date.now()
    try {
      for await (const trozo of res.body) {
        if (!archivo.write(trozo)) await new Promise(ok => archivo.once('drain', ok))
        enVentana += trozo.length
        const ahora = Date.now()
        if (ahora - inicioVentana >= VENTANA_LENTA_MS) {
          if (enVentana / ((ahora - inicioVentana) / 1000) < VELOCIDAD_MINIMA) throw new Error('descarga demasiado lenta')
          enVentana = 0
          inicioVentana = ahora
        }
      }
    } finally {
      archivo.end()
      await escrito
    }
  } finally {
    clearTimeout(reloj)
  }
}

export async function descargar(url, destino, { intentos, minutos }) {
  const limite = Date.now() + minutos * 60_000
  let ultimo
  for (let i = 1; i <= intentos; i++) {
    if (Date.now() >= limite) break
    try {
      await intentar(url, destino, limite)
      return
    } catch (e) {
      ultimo = e
      console.error(`Descarga del padrón interrumpida (${e.message}), intento ${i} de ${intentos}`)
    }
  }
  throw new Error(`No se pudo descargar el padrón (${ultimo?.message ?? 'sin intentos'})`)
}

/** Flujo del primer archivo del zip (como funzip): cabecera local + datos deflate o sin comprimir. */
async function primerArchivo(zip) {
  const fh = await open(zip, 'r')
  let metodo, inicio
  try {
    const cab = Buffer.alloc(30)
    await fh.read(cab, 0, 30, 0)
    if (cab.readUInt32LE(0) !== 0x04034b50) throw new Error('Formato de padrón inesperado')
    metodo = cab.readUInt16LE(8)
    inicio = 30 + cab.readUInt16LE(26) + cab.readUInt16LE(28)
  } finally {
    await fh.close()
  }
  const datos = createReadStream(zip, { start: inicio })
  if (metodo === 0) return datos
  if (metodo !== 8) throw new Error(`Compresión del padrón no soportada (${metodo})`)
  const inflar = createInflateRaw()
  datos.on('error', e => inflar.destroy(e))
  return datos.pipe(inflar)
}

/** Filas del padrón (sin la cabecera), como texto separado por '|'. Lanza si el archivo no es el esperado. */
export async function* lineasPadron(zip) {
  const flujo = await primerArchivo(zip)
  flujo.setEncoding('latin1')
  let cabecera = false
  try {
    for await (const linea of createInterface({ input: flujo, crlfDelay: Infinity })) {
      if (!cabecera) {
        if (!linea.startsWith('RUC|')) throw new Error('Formato de padrón inesperado')
        cabecera = true
        continue
      }
      yield linea
    }
    if (!cabecera) throw new Error('Padrón incompleto')
  } catch (e) {
    throw new Error(`Padrón incompleto (${e.message})`)
  } finally {
    flujo.destroy()
  }
}

async function buscar(zip, rucs) {
  const pendientes = new Set(rucs)
  const hallados = new Map()
  for await (const linea of lineasPadron(zip)) {
    const ruc = linea.slice(0, linea.indexOf('|'))
    if (!pendientes.delete(ruc)) continue
    const [, nombre, estado, condicion] = linea.split('|')
    hallados.set(ruc, { nombre, estado, condicion })
    if (pendientes.size === 0) break
  }
  return hallados
}

/** @returns Map ruc → { nombre, estado, condicion }. Lanza si no pudo obtener el padrón. */
export async function consultarPadron(rucs, url = process.env.SUNAT_PADRON_URL || URL_PADRON, { intentos = 5, minutos = 20 } = {}) {
  const carpeta = await mkdtemp(join(tmpdir(), 'padron-'))
  try {
    const zip = join(carpeta, 'padron.zip')
    await descargar(url, zip, { intentos, minutos })
    return await buscar(zip, rucs)
  } finally {
    await rm(carpeta, { recursive: true, force: true })
  }
}

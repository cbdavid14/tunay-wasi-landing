// Arma el índice del padrón reducido de SUNAT para la Lambda sunat-ruc.
// Descarga el padrón oficial (o usa un .zip local), lo parte en fragmentos por RUC
// (ver lambda/sunat-ruc/indice.mjs) y escribe en una carpeta:
//   <salida>/<tipo>/<nnn>.txt.gz   una fila por RUC: ruc|razón social|estado|condición|ubigeo|dirección
//   <salida>/manifiesto.json       fecha, filas y fragmentos
// El workflow padron-sunat.yml sube esa carpeta al bucket de la Lambda.
//
// Uso:
//   node scripts/padron-indice/construir.mjs --salida /tmp/indice            (descarga de SUNAT)
//   node scripts/padron-indice/construir.mjs --zip padron.zip --salida /tmp/indice
import { mkdtemp, mkdir, rm, appendFile, readdir, readFile, writeFile } from 'node:fs/promises'
import { gzipSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { descargar, lineasPadron, URL_PADRON } from '../kyc/padron.mjs'
import { claveFragmento, filaCorta } from '../../lambda/sunat-ruc/indice.mjs'

const MAX_EN_MEMORIA = 400_000   // filas antes de vaciar a disco

function argumento(nombre) {
  const i = process.argv.indexOf(`--${nombre}`)
  return i >= 0 ? process.argv[i + 1] : undefined
}

export async function construirIndice({ zip, salida }) {
  const temporal = await mkdtemp(join(tmpdir(), 'padron-indice-'))
  try {
    let origen = zip
    if (!origen) {
      origen = join(temporal, 'padron.zip')
      await descargar(process.env.SUNAT_PADRON_URL || URL_PADRON, origen, { intentos: 8, minutos: 60 })
    }
    const crudos = join(temporal, 'crudos')
    await mkdir(crudos, { recursive: true })
    let buffer = new Map()
    let enMemoria = 0
    let filas = 0
    const vaciar = async () => {
      for (const [clave, lineas] of buffer) {
        const ruta = join(crudos, `${clave.replace('/', '_')}.txt`)
        await appendFile(ruta, lineas.join('\n') + '\n', 'utf8')
      }
      buffer = new Map()
      enMemoria = 0
    }
    for await (const linea of lineasPadron(origen)) {
      const corta = filaCorta(linea)
      if (!corta) continue
      const clave = claveFragmento(corta.slice(0, 11))
      if (!buffer.has(clave)) buffer.set(clave, [])
      buffer.get(clave).push(corta)
      filas++
      if (++enMemoria >= MAX_EN_MEMORIA) await vaciar()
    }
    await vaciar()
    if (filas < 1) throw new Error('El padrón no trajo filas')

    await rm(salida, { recursive: true, force: true })
    const archivos = await readdir(crudos)
    for (const nombre of archivos) {
      const clave = nombre.replace('.txt', '').replace('_', '/')
      const destino = join(salida, `${clave}.txt.gz`)
      await mkdir(dirname(destino), { recursive: true })
      await writeFile(destino, gzipSync(await readFile(join(crudos, nombre)), { level: 9 }))
    }
    const manifiesto = { fecha: new Date().toISOString(), filas, fragmentos: archivos.length }
    await writeFile(join(salida, 'manifiesto.json'), JSON.stringify(manifiesto, null, 2))
    return manifiesto
  } finally {
    await rm(temporal, { recursive: true, force: true })
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const salida = argumento('salida')
  if (!salida) { console.error('Falta --salida <carpeta>'); process.exit(1) }
  construirIndice({ zip: argumento('zip'), salida })
    .then(m => console.log(`Índice listo: ${m.filas} RUC en ${m.fragmentos} fragmentos`))
    .catch(e => { console.error(e.message); process.exit(1) })
}

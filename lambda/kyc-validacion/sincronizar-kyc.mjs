// Copia los módulos del job KYC (scripts/kyc) dentro de esta Lambda antes de empaquetarla.
// Serverless solo sube esta carpeta, así que no puede importar ../../scripts/kyc.
import { mkdirSync, copyFileSync } from 'node:fs'

const origen = new URL('../../scripts/kyc/', import.meta.url)
const destino = new URL('./kyc/', import.meta.url)
mkdirSync(destino, { recursive: true })
for (const archivo of ['job.mjs', 'padron.mjs', 'fotos.mjs', 'reglas.mjs']) {
  copyFileSync(new URL(archivo, origen), new URL(archivo, destino))
}
console.log('Módulos KYC copiados a lambda/kyc-validacion/kyc/')

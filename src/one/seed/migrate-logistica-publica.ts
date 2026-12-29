/**
 * migrate-logistica-publica.ts
 *
 * Copia caficultor.logistica de cada caficultor (one_usuarios, rol 'seller') a la copia pública
 * one_logistica/{uid}, con solo los campos de envío. La necesitan el carrito, el detalle del producto
 * y el checkout: el comprador no puede leer el perfil de un caficultor con KYC o habilitación de
 * tostado. Los caficultores que guarden su envío después de este cambio ya la escriben solos.
 *
 * Uso:
 *   # Dry run (solo muestra qué copiaría, NO escribe):
 *   FIREBASE_PROJECT=tunay-wasi SERVICE_ACCOUNT_PATH="..." npx tsx src/one/seed/migrate-logistica-publica.ts
 *
 *   # Ejecutar de verdad:
 *   FIREBASE_PROJECT=tunay-wasi DRY_RUN=false SERVICE_ACCOUNT_PATH="..." npx tsx src/one/seed/migrate-logistica-publica.ts
 */

import { initializeApp, getApps, cert } from 'firebase-admin/app'
import { getFirestore, FieldValue } from 'firebase-admin/firestore'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'

const __dirname = dirname(fileURLToPath(import.meta.url))

const PROJECT = process.env.FIREBASE_PROJECT ?? 'tunay-wasi'
const DRY_RUN = process.env.DRY_RUN !== 'false'

if (DRY_RUN) {
  console.log('🔍 DRY RUN activado — no se escribirá nada en Firestore.')
  console.log('   Para ejecutar de verdad: DRY_RUN=false npx tsx ...\n')
} else {
  console.log(`⚠️  MODO REAL — escribiendo en proyecto: ${PROJECT}\n`)
}

if (!getApps().length) {
  const serviceAccountPath = process.env.SERVICE_ACCOUNT_PATH
    ?? resolve(__dirname, `../../../../service-account-${PROJECT}.json`)
  if (existsSync(serviceAccountPath)) {
    const { createRequire } = await import('module')
    const require = createRequire(import.meta.url)
    const serviceAccount = require(serviceAccountPath)
    initializeApp({
      credential: cert(serviceAccount),
      projectId: PROJECT,
      databaseURL: `https://${PROJECT}-default-rtdb.firebaseio.com`,
    })
    console.log(`🔑 Usando service account: ${serviceAccountPath}`)
  } else {
    initializeApp({ projectId: PROJECT })
    console.log('🔑 Usando credenciales de entorno (GOOGLE_APPLICATION_CREDENTIALS)')
  }
}

const db = getFirestore('default')
db.settings({ ignoreUndefinedProperties: true })

const CAMPOS_PUBLICOS = [
  'ubigeo', 'departamento', 'provincia', 'distrito', 'origenTexto',
  'agencias', 'agenciasMap', 'agenciasActivas', 'agenciasPermiteDomicilio', 'agenciasDetalle',
  'gratisTostadoActivo', 'gratisTostadoKg', 'gratisVerdeActivo', 'gratisVerdeKg', 
  'gratisAgenciaActivo', 'gratisAgenciaKg', 'gratisDomicilioActivo', 'gratisDomicilioKg',
  'tarifaFijaAgenciaSoles', 'tarifaFijaDomicilioSoles',
]

async function migrate() {
  const snap = await db.collection('one_usuarios').where('rol', '==', 'seller').get()
  console.log(`📋 Caficultores: ${snap.size}\n`)
  let copiados = 0
  for (const d of snap.docs) {
    const caf = (d.data().caficultor ?? {}) as Record<string, unknown>
    const log = (caf.logistica ?? caf.direccion) as Record<string, unknown> | undefined
    if (!log?.ubigeo) continue
    const pub: Record<string, unknown> = { caficultorId: d.id, updatedAt: FieldValue.serverTimestamp() }
    // Tarifas sueltas del formato viejo, si la logística no las trae (como fetchLogisticaCaficultor)
    for (const k of ['tarifaFijaAgenciaSoles', 'tarifaFijaDomicilioSoles']) if (caf[k] !== undefined) pub[k] = caf[k]
    for (const k of CAMPOS_PUBLICOS) if (log[k] !== undefined) pub[k] = log[k]
    console.log(`  ${d.id}: ${Object.keys(pub).length - 2} campos`)
    if (!DRY_RUN) await db.collection('one_logistica').doc(d.id).set(pub)
    copiados++
  }
  console.log(`\n${DRY_RUN ? '🔍 Se copiarían' : '✅ Copiados'}: ${copiados}`)
}

migrate().catch(e => { console.error(e); process.exit(1) })

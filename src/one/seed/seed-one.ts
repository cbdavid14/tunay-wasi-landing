/**
 * seed-one.ts — Carga data de prueba de TunayWasi ONE en Firestore
 *
 * Uso contra emulador (por defecto):
 *   VITE_USE_EMULATOR=true npx tsx src/one/seed/seed-one.ts
 *
 * Uso contra QA (alpaso-app):
 *   FIREBASE_PROJECT=alpaso-app npx tsx src/one/seed/seed-one.ts
 *
 * NUNCA contra producción (tunay-wasi).
 */
import { initializeApp, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getAuth } from 'firebase-admin/auth'
import { readFileSync } from 'fs'
import { resolve, dirname } from 'path'
import { fileURLToPath } from 'url'
import { cotizaciones, direccionesNegocio, lotesNegociables, pedidosDeOfertas } from './negociaciones-emulador'
import { FEATURES_ONE } from '../featuresBase'

const __dirname = dirname(fileURLToPath(import.meta.url))

// ─── Inicializar Firebase ────────────────────────────────────────────────────

const USE_EMULATOR = process.env.VITE_USE_EMULATOR === 'true' || !process.env.FIREBASE_PROJECT

if (USE_EMULATOR) {
  process.env.FIRESTORE_EMULATOR_HOST ||= 'localhost:8181'
  // Algunas versiones de firebase-tools no la pasan al script de emulators:exec
  process.env.FIREBASE_AUTH_EMULATOR_HOST ||= 'localhost:9099'
  console.log(`🔵 Usando emulador Firestore en ${process.env.FIRESTORE_EMULATOR_HOST}`)
} else {
  console.log(`🟡 Usando proyecto: ${process.env.FIREBASE_PROJECT}`)
  if (process.env.FIREBASE_PROJECT === 'tunay-wasi') {
    console.error('❌ NUNCA corras el seed contra tunay-wasi (producción).')
    process.exit(1)
  }
}

if (!getApps().length) {
  if (USE_EMULATOR) {
    const projectId = process.env.VITE_FIREBASE_PROJECT_ID || 'demo-local'
    initializeApp({ projectId })
  } else {
    // Para QA necesitas tener GOOGLE_APPLICATION_CREDENTIALS configurado
    initializeApp({ projectId: process.env.FIREBASE_PROJECT })
  }
}

const db = getFirestore()

// ─── Leer JSONs ───────────────────────────────────────────────────────────────

function leerJson<T>(filename: string): T[] {
  const ruta = resolve(__dirname, filename)
  return JSON.parse(readFileSync(ruta, 'utf-8')) as T[]
}

const caficultores = leerJson<Record<string, unknown>>('one_caficultores.json')
const productos = leerJson<Record<string, unknown>>('one_productos.json')
const usuarios = leerJson<Record<string, unknown>>('one_usuarios.json')
const pedidos = leerJson<Record<string, unknown>>('one_pedidos.json')
const kits = leerJson<Record<string, unknown>>('one_kits.json')
// Pedidos y reclamos de prueba de Nelly (caficultor-002) y María (user-caficultor-001), solo en emuladores.
const pedidosEmulador = leerJson<Record<string, unknown>>('one_pedidos_emulador.json')
const reclamosEmulador = leerJson<Record<string, unknown>>('one_reclamos_emulador.json')
// Reglas de envío de prueba (SHP-03), solo en emuladores: 001 gratis desde 2 kg, 002 gratis a agencia
// desde 5 kg y a domicilio desde 15 kg (si no S/ 25), 003 sin reglas (flete a coordinar).
const logisticaEmulador = leerJson<Record<string, unknown>>('one_logistica_emulador.json')
// Caficultores sin verificar, solo en emuladores, para probar el alta de identidad (KYC flujo 1):
// 004 sin nada enviado; 005 con los datos de la finca ya puestos. Sin estadoKyc y con caficultor.activo=false.
const kycEmulador = leerJson<Record<string, unknown>>('one_kyc_emulador.json')
// Agencias por distrito (colección ubigeos): datos de internet del 9 nov 2026, limpiados con
// scripts/logistica/limpiar-agencias.mjs y sin confirmar con cada empresa. Aquí solo se cargan en emuladores.
const ubigeosEmulador = leerJson<Record<string, unknown>>('one_ubigeos.json')

const ONE_COLLECTIONS_LOGISTICA = 'one_logistica'
const CAMPOS_PUBLICOS = [
  'ubigeo', 'departamento', 'provincia', 'distrito', 'origenTexto',
  'agencias', 'agenciasMap', 'agenciasActivas', 'agenciasPermiteDomicilio', 'agenciasDetalle',
  'gratisTostadoActivo', 'gratisTostadoKg', 'gratisVerdeActivo', 'gratisVerdeKg', 
  'gratisAgenciaActivo', 'gratisAgenciaKg', 'gratisDomicilioActivo', 'gratisDomicilioKg',
  'tarifaFijaAgenciaSoles', 'tarifaFijaDomicilioSoles',
]

/** one_logistica/{uid} desde caficultor.logistica de cada usuario de prueba que la tenga. */
function logisticaPublicaDe(usuarios: Record<string, unknown>[]): Record<string, unknown>[] {
  return usuarios.flatMap(u => {
    const log = (u.caficultor as Record<string, unknown> | undefined)?.logistica as Record<string, unknown> | undefined
    if (!log?.ubigeo || typeof u.uid !== 'string') return []
    const pub: Record<string, unknown> = { caficultorId: u.uid }
    for (const k of CAMPOS_PUBLICOS) if (log[k] !== undefined) pub[k] = log[k]
    return [pub]
  })
}

// ─── Cargar colección ────────────────────────────────────────────────────────

async function seedColeccion(
  coleccion: string,
  docs: Record<string, unknown>[],
  idField: string
) {
  const batch = db.batch()
  let count = 0

  for (const doc of docs) {
    const id = doc[idField] as string
    if (!id) { console.warn(`⚠️  Doc sin ${idField} en ${coleccion} — saltando`); continue }
    const ref = db.collection(coleccion).doc(id)
    batch.set(ref, doc, { merge: false })
    count++
  }

  await batch.commit()
  console.log(`✅  ${coleccion}: ${count} documentos cargados`)
}

// ─── Interruptores (configurations/features) ─────────────────────────────────
// Para probar todo, el seed enciende todas las funciones. En el emulador se sobrescribe; en QA solo se
// crea si no existe, para no pisar la configuración que se esté probando allí.
async function seedFeatures() {
  const todas = { ...Object.fromEntries(FEATURES_ONE.map(f => [f, true])), piloto: [], acceso: 'abierto' }
  const ref = db.collection('configurations').doc('features')
  if (USE_EMULATOR) {
    await ref.set(todas)
    console.log('✅  configurations/features: todas las funciones encendidas')
    return
  }
  try {
    await ref.create(todas)
    console.log('✅  configurations/features: creado con todas las funciones encendidas')
  } catch {
    console.log('ℹ️  configurations/features ya existe: no se modifica')
  }
}

/** Emulador: medios de pago con datos de ejemplo. En QA y producción los escribe el admin. */
async function seedPagos() {
  await db.collection('configurations').doc('pagos').set({
    yape: { b2c: true, b2b: false, numero: '987654321', titular: 'Cuenta de prueba', topeCents: 50000, qrUrl: '' },
    transferencia: { b2c: true, b2b: true, banco: 'BCP', cuenta: '191-00000000-0-00', cci: '00219100000000000000', titular: 'Cuenta de prueba' },
    culqi: { b2c: true, b2b: true, piloto: false },
  })
  console.log('✅  configurations/pagos: datos de ejemplo')
}

// ─── Main ─────────────────────────────────────────────────────────────────────

// Cuentas para probar el flujo completo en emuladores (nunca en QA ni prod): admin verifica el pago,
// caficultor despacha y ve su cobro.
const CUENTAS_EMULADOR = [
  { uid: 'user-admin-001',         email: 'tunaywasi@gmail.com',              displayName: 'Admin Tunay Wasi' },
  // Caficultores verificados (con logística + CCI)
  { uid: 'caficultor-001',         email: 'caficultor1@emulador.test',       displayName: 'Segundo Rojas Herrera' },
  { uid: 'caficultor-002',         email: 'caficultor2@emulador.test',       displayName: 'Nelly Díaz Castillo' },
  { uid: 'caficultor-003',         email: 'caficultor3@emulador.test',       displayName: 'Pedro Humberto Llatas Quiroz' },
  // Caficultores sin verificar (KYC pendiente)
  { uid: 'caficultor-004',         email: 'caficultor4@emulador.test',       displayName: 'Rosa Quispe (sin verificar)' },
  { uid: 'caficultor-005',         email: 'caficultor5@emulador.test',       displayName: 'Julio Huamán (sin verificar)' },
  // Caficultor verificado DNI → lotes verdes
  { uid: 'caficultor-006',         email: 'caficultor6@emulador.test',       displayName: 'Elena Vásquez Pérez (Verde)' },
  // Caficultor verificado DNI + RUC → lotes tostados y molidos
  { uid: 'caficultor-007',         email: 'caficultor7@emulador.test',       displayName: 'Rómulo Quispe Condori (Tostado)' },
  // B2B aprobado y pendiente (reusan UIDs de one_usuarios.json)
  { uid: 'user-emprendedor-001',   email: 'carlos@cafeelorigenmiraflores.pe', displayName: 'Carlos Mendoza (B2B aprobado)' },
  { uid: 'user-b2b-pendiente-001', email: 'sofia@cafeandino.pe',              displayName: 'Sofía Ramírez (B2B sin verificar)' },
  // Caficultor recién registrado: seller sin KYC, sin finca ni lotes (reusa UID de one_usuarios.json)
  { uid: 'user-caficultor-sin-datos-001', email: 'rosa@caficultor.test', displayName: 'Rosa Mamani (caficultor sin datos)' },
  // B2C aprobado y sin verificar
  { uid: 'b2c-aprobado-001',       email: 'b2c1@emulador.test',              displayName: 'Ana Fernández (B2C aprobada)' },
  { uid: 'b2c-pendiente-001',      email: 'b2c2@emulador.test',              displayName: 'Roberto Salas (B2C sin verificar)' },
]

async function crearCuentasEmulador() {
  const auth = getAuth()
  for (const c of CUENTAS_EMULADOR) {
    try { await auth.deleteUser(c.uid) } catch { /* no existía */ }
  }
  // Se crean como cuentas de Google del emulador: en la app, "Continuar con Google" las lista y
  // al elegir una entras con ese uid (el login de la app es solo Google o WhatsApp).
  const r = await auth.importUsers(CUENTAS_EMULADOR.map(c => ({
    ...c, emailVerified: true,
    providerData: [{ uid: `google-${c.uid}`, email: c.email, displayName: c.displayName, providerId: 'google.com' }],
  })))
  if (r.failureCount) console.warn('⚠️  Cuentas del emulador con error:', r.errors.map(e => e.error.message))
  console.log(`  ✓ ${CUENTAS_EMULADOR.length - r.failureCount} cuentas de prueba en el emulador (entra con "Continuar con Google")`)
}

async function main() {
  console.log('\n🌱 Iniciando seed TunayWasi ONE...\n')

  await seedColeccion('one_caficultores', caficultores, 'id')
  await seedColeccion('one_productos', productos, 'id')
  await seedColeccion('one_usuarios', usuarios, 'uid')
  await seedColeccion('one_pedidos', pedidos, 'id')
  await seedColeccion('one_kits', kits, 'id')
  if (USE_EMULATOR) await seedColeccion('one_pedidos', pedidosEmulador, 'id')
  if (USE_EMULATOR) await seedColeccion('one_reclamos', reclamosEmulador, 'id')
  await seedFeatures()
  if (USE_EMULATOR) await seedPagos()
  if (USE_EMULATOR) await seedColeccion('one_usuarios', logisticaEmulador, 'uid')
  // Copia pública del envío (one_logistica), la que leen los compradores
  if (USE_EMULATOR) await seedColeccion(ONE_COLLECTIONS_LOGISTICA, logisticaPublicaDe(logisticaEmulador), 'caficultorId')
  if (USE_EMULATOR) await seedColeccion('one_usuarios', kycEmulador, 'uid')
  if (USE_EMULATOR) await seedColeccion('ubigeos', ubigeosEmulador, 'id')
  if (USE_EMULATOR) {
    // Ofertas y negociaciones B2B en cada estado
    await seedColeccion('one_productos', lotesNegociables, 'id')
    await seedColeccion('one_cotizaciones', cotizaciones as unknown as Record<string, unknown>[], 'id')
    await seedColeccion('one_pedidos', pedidosDeOfertas as unknown as Record<string, unknown>[], 'id')
    await db.collection('one_usuarios').doc('user-emprendedor-001').update({ 'negocio.direcciones': direccionesNegocio })
  }
  if (USE_EMULATOR) await crearCuentasEmulador()

  console.log('\n✨ Seed completado.\n')
  console.log('Datos cargados:')
  console.log(`  • ${caficultores.length} caficultores`)
  console.log(`  • ${productos.length} productos`)
  console.log(`  • ${usuarios.length} usuarios (${usuarios.filter(u => u.rol === 'buyer_b2b').length} b2b, ${usuarios.filter(u => u.rol === 'buyer_b2c').length} b2c, ${usuarios.filter(u => u.rol === 'seller').length} sellers, ${usuarios.filter(u => u.rol === 'admin').length} admin)`)
  console.log(`  • ${pedidos.length} pedidos`)
  console.log(`  • ${kits.length} kits`)
  if (USE_EMULATOR) {
    console.log('\nCuentas emulador (Continuar con Google):')
    console.log('  Admin:              tunaywasi@gmail.com')
    console.log('  B2B aprobado:       carlos@cafeelorigenmiraflores.pe')
    console.log('  B2B sin verificar:  sofia@cafeandino.pe')
    console.log('  B2C aprobada:       b2c1@emulador.test')
    console.log('  B2C sin verificar:  b2c2@emulador.test')
    console.log('  Caficultor 1-3:     caficultor1-3@emulador.test  (verificados, con logística)')
    console.log('  Caficultor 4-5:     caficultor4-5@emulador.test  (sin verificar / KYC pendiente)')
    console.log('  Caficultor 6:       caficultor6@emulador.test    (DNI verificado, lotes verdes)')
    console.log('  Caficultor 7:       caficultor7@emulador.test    (DNI + RUC, tostado/molido)')
  }
  console.log()
}

main().catch((e) => {
  console.error('❌ Error en seed:', e)
  process.exit(1)
})

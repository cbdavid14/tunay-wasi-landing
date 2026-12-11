/**
 * Actualiza caficultores (sellers) en Firestore QA con datos de relleno.
 * Usa Firebase Admin SDK — requiere service account.
 *
 * Uso: node src/one/seed/update-caficultores-admin.mjs
 */

import { initializeApp, cert } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { createRequire } from 'module'
import { resolve } from 'path'

const require = createRequire(import.meta.url)

// Usar la service account más reciente
const SA_PATH = resolve('/Users/i568975/Downloads/alpaso-app-firebase-adminsdk-fbsvc-d98d5e8ff1.json')
const serviceAccount = require(SA_PATH)

initializeApp({ credential: cert(serviceAccount) })
const db = getFirestore()

const FOTOS = {
  hombre: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
  mujer:  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
}

const DATOS_POR_NOMBRE = {
  'danny santa cruz rojas': {
    foto: FOTOS.hombre,
    region: 'Cajamarca',
    distrito: 'San Ignacio',
    altitudMsnm: 1850,
    historia: 'Cultivo café en las laderas de San Ignacio con más de quince años de experiencia. Trabajo con mis hijos en tres hectáreas de Bourbon y Caturra, aplicando proceso lavado que resalta la acidez limpia y el cuerpo equilibrado de nuestra zona.',
    scoreConfianza: 4.7,
    totalCalificaciones: 5,
  },
  'maría huamán díaz': {
    foto: FOTOS.mujer,
    region: 'Junín',
    distrito: 'Satipo',
    altitudMsnm: 1620,
    historia: 'Soy productora en la Selva Central desde hace doce años. Manejo mi propio beneficio húmedo y proceso cada lote por separado para conservar el perfil único de mis parcelas en Satipo.',
    scoreConfianza: 4.5,
    totalCalificaciones: 3,
  },
  'maria huaman diaz': {
    foto: FOTOS.mujer,
    region: 'Junín',
    distrito: 'Satipo',
    altitudMsnm: 1620,
    historia: 'Soy productora en la Selva Central desde hace doce años. Manejo mi propio beneficio húmedo y proceso cada lote por separado para conservar el perfil único de mis parcelas en Satipo.',
    scoreConfianza: 4.5,
    totalCalificaciones: 3,
  },
}

function normalizar(nombre) {
  return nombre?.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim() ?? ''
}

async function run() {
  console.log('🔍 Leyendo one_usuarios con rol=seller...')
  const snap = await db.collection('one_usuarios').where('rol', '==', 'seller').get()
  console.log(`   ${snap.size} sellers encontrados\n`)

  // También buscar sin filtro por si acaso el rol está como array o distinto
  if (snap.size === 0) {
    console.log('   ⚠️  Ningún seller encontrado con rol==seller. Buscando todos los usuarios...')
    const all = await db.collection('one_usuarios').get()
    console.log(`   ${all.size} usuarios en total:`)
    all.docs.forEach(d => console.log(`     - ${d.data().nombre} | rol: ${d.data().rol}`))
    process.exit(0)
  }

  let actualizados = 0
  for (const docSnap of snap.docs) {
    const data = docSnap.data()
    const key = normalizar(data.nombre)
    const relleno = DATOS_POR_NOMBRE[key]

    if (!relleno) {
      console.log(`   ⏭  ${data.nombre} (key: "${key}") — sin datos configurados`)
      continue
    }

    const c = data.caficultor ?? {}
    const cafPatch = {}
    if (!c.foto || c.foto === '')               cafPatch.foto = relleno.foto
    if (!c.region || c.region === '')           cafPatch.region = relleno.region
    if (!c.distrito || c.distrito === '')       cafPatch.distrito = relleno.distrito
    if (!c.altitudMsnm)                         cafPatch.altitudMsnm = relleno.altitudMsnm
    if (!c.historia || c.historia === '')       cafPatch.historia = relleno.historia
    if (c.scoreConfianza == null)               cafPatch.scoreConfianza = relleno.scoreConfianza
    if (c.totalCalificaciones == null)          cafPatch.totalCalificaciones = relleno.totalCalificaciones
    cafPatch.activo = true

    if (Object.keys(cafPatch).length === 1) { // solo activo
      console.log(`   ✅ ${data.nombre} — ya tiene todos los datos`)
      continue
    }

    const cafActualizado = { ...(c ?? {}), ...cafPatch }
    console.log(`   ✏️  ${data.nombre} (${docSnap.id})`)
    console.log(`      → ${Object.keys(cafPatch).join(', ')}`)
    await db.collection('one_usuarios').doc(docSnap.id).update({ caficultor: cafActualizado })
    actualizados++
  }

  console.log(`\n✅ ${actualizados} caficultor(es) actualizados en Firestore.`)
  process.exit(0)
}

run().catch(err => { console.error('❌', err.message); process.exit(1) })

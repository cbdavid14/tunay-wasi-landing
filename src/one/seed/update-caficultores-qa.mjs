/**
 * Actualiza los caficultores en Firestore QA (alpaso-app) que tienen datos vacíos.
 * Solo modifica campos faltantes: foto, region, distrito, altitudMsnm, historia, scoreConfianza, totalCalificaciones.
 * No sobreescribe si ya tiene valor.
 *
 * Uso: node src/one/seed/update-caficultores-qa.mjs
 */

import { initializeApp } from 'firebase/app'
import { getFirestore, collection, getDocs, doc, updateDoc, query, where } from 'firebase/firestore'

const firebaseConfig = {
  apiKey: 'AIzaSyC3badtXGC73Gyx_MWIDbCeLAq5Jg9Daq0',
  authDomain: 'alpaso-app.firebaseapp.com',
  projectId: 'alpaso-app',
  storageBucket: 'alpaso-app.firebasestorage.app',
  messagingSenderId: '695322169139',
  appId: '1:695322169139:web:cdb3b855e01a14d443f846',
}

// Fotos de placeholder de hombres y mujeres (Unsplash — sin autenticación)
const FOTOS = {
  hombre: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=800&q=80',
  mujer:  'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&w=800&q=80',
}

// Datos de relleno por nombre — se aplican solo si el campo está vacío en Firestore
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
    historia: 'Soy productora en la Selva Central desde hace doce años. Manejo mi propio beneficio húmedo y proceso cada lote por separado para conservar el perfil único de mis parcelas en Satipo. Me especializo en café natural de baja acidez y cuerpo cremoso.',
    scoreConfianza: 4.5,
    totalCalificaciones: 3,
  },
}

function matchNombre(nombre) {
  return nombre?.toLowerCase().trim()
}

const app = initializeApp(firebaseConfig)
const db = getFirestore(app)

async function run() {
  console.log('🔍 Leyendo one_usuarios con rol=seller en alpaso-app...')
  const snap = await getDocs(
    query(collection(db, 'one_usuarios'), where('rol', '==', 'seller'))
  )
  console.log(`   ${snap.size} sellers encontrados\n`)

  let actualizados = 0
  for (const docSnap of snap.docs) {
    const data = docSnap.data()
    const key = matchNombre(data.nombre)
    const relleno = DATOS_POR_NOMBRE[key]

    if (!relleno) {
      console.log(`   ⏭  ${data.nombre} — sin datos de relleno configurados`)
      continue
    }

    const c = data.caficultor ?? {}

    // Solo actualizar campos vacíos dentro del subcampo caficultor
    const cafPatch = {}
    if (!c.foto || c.foto === '')               cafPatch.foto = relleno.foto
    if (!c.region || c.region === '')           cafPatch.region = relleno.region
    if (!c.distrito || c.distrito === '')       cafPatch.distrito = relleno.distrito
    if (!c.altitudMsnm)                         cafPatch.altitudMsnm = relleno.altitudMsnm
    if (!c.historia || c.historia === '')       cafPatch.historia = relleno.historia
    if (c.scoreConfianza == null)               cafPatch.scoreConfianza = relleno.scoreConfianza
    if (c.totalCalificaciones == null)          cafPatch.totalCalificaciones = relleno.totalCalificaciones

    if (Object.keys(cafPatch).length === 0) {
      console.log(`   ✅ ${data.nombre} — ya tiene todos los datos`)
      continue
    }

    // Merge con el subcampo caficultor existente
    const cafActualizado = { ...(c ?? {}), ...cafPatch, activo: true }

    console.log(`   ✏️  ${data.nombre} (${docSnap.id})`)
    console.log(`      Actualizando caficultor: ${Object.keys(cafPatch).join(', ')}`)
    await updateDoc(doc(db, 'one_usuarios', docSnap.id), { caficultor: cafActualizado })
    actualizados++
  }

  console.log(`\n✅ ${actualizados} caficultor(es) actualizados.`)
  process.exit(0)
}

run().catch(err => { console.error('❌', err); process.exit(1) })

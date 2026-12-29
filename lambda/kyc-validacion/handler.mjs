/**
 * Lambda: kyc-validacion
 *
 * Corre el mismo job que scripts/kyc/ (GitHub Actions), pensado para producción (tunay-wasi).
 * Los módulos de scripts/kyc se copian a ./kyc antes de desplegar (npm run sincronizar),
 * porque Serverless solo empaqueta esta carpeta: no hay lógica duplicada.
 *
 * Variables de entorno (serverless.yml):
 *   FIREBASE_SERVICE_ACCOUNT  — cuenta de servicio JSON en una línea
 *   FIRESTORE_DATABASE        — '(default)' en QA, 'default' en prod (tunay-wasi)
 *   CLOUDINARY_CLOUD_NAME     , CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_CARPETA_RAIZ — fotos privadas de la web
 *   KYC_APLICAR               — 'true' para escribir decisiones (si no, simulación)
 *   KYC_OMITIR_ROSTRO         — 'true' solo en QA o emuladores
 *   KYC_FOTOS_EN_SIMULACION   — 'true' para analizar fotos también en simulación
 *   KYC_MAXIMO                — máximo de cuentas por ejecución (50)
 *   KYC_SIMILITUD_MINIMA      — porcentaje mínimo de parecido entre DNI y selfie
 * Rekognition usa el rol de la propia Lambda (permisos en serverless.yml): no hacen falta llaves de AWS.
 */

import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { getStorage } from 'firebase-admin/storage'
import { ejecutar } from './kyc/job.mjs'
import { consultarPadron } from './kyc/padron.mjs'
import { crearAnalizadorDeFotos } from './kyc/fotos.mjs'
import { permiteOmitirRostro } from './kyc/reglas.mjs'

// La Lambda corta a los 15 min: el padrón tiene que bajar antes, con margen para revisar fotos.
const MINUTOS_PADRON = 10

function cuentaDeServicio() {
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!sa) throw new Error('Falta FIREBASE_SERVICE_ACCOUNT')
  // El error de JSON.parse cita parte del texto: no debe llegar a CloudWatch
  try { return JSON.parse(sa) } catch { throw new Error('FIREBASE_SERVICE_ACCOUNT no es una cuenta de servicio válida') }
}

function iniciarFirebase(sa) {
  if (getApps().length) return getApps()[0]
  return initializeApp({ credential: cert(sa) })
}

const siEsVerdad = (valor, env) => (valor === undefined ? env === 'true' : valor === true)
const numero = (valor, env, porDefecto) => {
  const n = Number(valor ?? env)
  return Number.isFinite(n) && n > 0 ? n : porDefecto
}

export const validarCaficultores = async (event = {}) => {
  // Parámetros: de variables de entorno (ejecución programada) o del evento (invocación manual)
  const aplicar      = siEsVerdad(event.aplicar, process.env.KYC_APLICAR)
  const omitirRostro = siEsVerdad(event.omitirRostro, process.env.KYC_OMITIR_ROSTRO)
  const fotosEnSim   = siEsVerdad(event.fotosEnSimulacion, process.env.KYC_FOTOS_EN_SIMULACION)
  const maximo       = numero(event.maximo, process.env.KYC_MAXIMO, 50)
  const similitudMin = numero(event.similitudMinima, process.env.KYC_SIMILITUD_MINIMA, undefined)
  const dbNombre     = process.env.FIRESTORE_DATABASE || '(default)'
  const region       = process.env.AWS_REGION || 'us-east-1'

  const sa = cuentaDeServicio()
  // El proyecto sale de la credencial con la que se va a escribir, no de una variable aparte
  if (omitirRostro && !permiteOmitirRostro(sa.project_id)) {
    throw new Error('KYC_OMITIR_ROSTRO solo está permitido en QA y emuladores')
  }

  const app = iniciarFirebase(sa)
  const db  = getFirestore(app, dbNombre)

  // Rekognition se paga por imagen y la simulación no guarda nada: allí solo se usa si se pide
  const analizar = !omitirRostro && (aplicar || fotosEnSim)
  if (omitirRostro) console.warn('PRUEBA: se aprueba SIN verificar el rostro ni el documento.')
  else if (!analizar) console.warn('Simulación sin análisis de fotos: quienes lleguen a ese paso salen como pendientes.')

  const resumen = await ejecutar({
    db,
    analizarFotos: analizar
      ? crearAnalizadorDeFotos({
          region,
          cuenta: {
            cloudName: process.env.CLOUDINARY_CLOUD_NAME, clave: process.env.CLOUDINARY_API_KEY,
            secreto: process.env.CLOUDINARY_API_SECRET, raiz: process.env.CLOUDINARY_CARPETA_RAIZ,
          },
          // Fotos de antes, en Firebase Storage (kyc/<uid>/), se leen con la cuenta de servicio
          leerDeStorage: async (bucket, ruta) => (await getStorage(app).bucket(bucket).file(ruta).download())[0],
        })
      : null,
    consultarPadron: rucs => consultarPadron(rucs, undefined, { minutos: MINUTOS_PADRON }),
    aplicar,
    omitirRostro,
    maximo,
    similitudMinima: similitudMin,
  })

  // Solo totales y códigos de motivo, sin datos personales
  console.log(JSON.stringify(resumen, null, 2))

  if (resumen.errores) {
    throw new Error(`KYC terminó con ${resumen.errores} error(es): revisar CloudWatch`)
  }
  return resumen
}

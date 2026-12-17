/**
 * Lambda: kyc-validacion
 *
 * Entry point AWS Lambda. Reutiliza la lógica de scripts/kyc/ sin duplicarla.
 * Trigger: EventBridge cron 0 7 * * * (02:00 Lima) + invocación manual.
 *
 * Variables de entorno requeridas (AWS Secrets Manager / serverless.yml):
 *   FIREBASE_SERVICE_ACCOUNT  — service account JSON en una línea
 *   FIRESTORE_DATABASE        — nombre de la DB (default: '(default)')
 *   AWS_KYC_ACCESS_KEY_ID     — IAM con AmazonRekognitionReadOnlyAccess
 *   AWS_KYC_SECRET_ACCESS_KEY — ídem
 *   CLOUDINARY_CLOUD_NAME     — para aceptar solo fotos propias
 *   KYC_APLICAR               — 'true' para escribir decisiones (default: simulación)
 *   KYC_OMITIR_ROSTRO         — 'true' solo en QA (el job lo valida internamente)
 *   KYC_MAXIMO                — máximo de cuentas por ejecución (default: 50)
 */

import { initializeApp, cert, getApps } from 'firebase-admin/app'
import { getFirestore } from 'firebase-admin/firestore'
import { ejecutar } from '../../scripts/kyc/job.mjs'
import { consultarPadron } from '../../scripts/kyc/padron.mjs'
import { crearAnalizadorDeFotos } from '../../scripts/kyc/fotos.mjs'
import { permiteOmitirRostro } from '../../scripts/kyc/reglas.mjs'

function initFirebase() {
  if (getApps().length) return getApps()[0]
  const sa = process.env.FIREBASE_SERVICE_ACCOUNT
  if (!sa) throw new Error('Falta FIREBASE_SERVICE_ACCOUNT')
  try {
    return initializeApp({ credential: cert(JSON.parse(sa)) })
  } catch {
    throw new Error('FIREBASE_SERVICE_ACCOUNT no es una cuenta de servicio válida')
  }
}

export const validarCaficultores = async (event = {}) => {
  // Parámetros: desde env vars (ejecución nocturna) o desde el evento (invocación manual)
  const aplicar        = event.aplicar        ?? process.env.KYC_APLICAR === 'true'
  const omitirRostro   = event.omitirRostro   ?? process.env.KYC_OMITIR_ROSTRO === 'true'
  const fotosEnSim     = event.fotosEnSimulacion ?? process.env.KYC_FOTOS_EN_SIMULACION === 'true'
  const maximo         = event.maximo         ?? Number(process.env.KYC_MAXIMO) || 50
  const similitudMin   = event.similitudMinima ?? Number(process.env.KYC_SIMILITUD_MINIMA) || undefined
  const dbNombre       = process.env.FIRESTORE_DATABASE || '(default)'
  const region         = process.env.AWS_REGION || 'us-east-1'

  if (omitirRostro) {
    const app = initFirebase()
    const proyectoId = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT).project_id
    if (!permiteOmitirRostro(proyectoId)) {
      throw new Error('KYC_OMITIR_ROSTRO solo está permitido en QA y emuladores')
    }
  }

  const app = initFirebase()
  const db  = getFirestore(app, dbNombre)

  const hayRostro = !!(
    process.env.AWS_KYC_ACCESS_KEY_ID &&
    process.env.AWS_KYC_SECRET_ACCESS_KEY &&
    process.env.CLOUDINARY_CLOUD_NAME
  )
  // Reutilizar las mismas credenciales KYC dedicadas (separadas de las de la Lambda en sí)
  const envConRostro = {
    ...process.env,
    AWS_ACCESS_KEY_ID:     process.env.AWS_KYC_ACCESS_KEY_ID,
    AWS_SECRET_ACCESS_KEY: process.env.AWS_KYC_SECRET_ACCESS_KEY,
  }
  const analizar = !omitirRostro && hayRostro && (aplicar || fotosEnSim)

  if (omitirRostro)  console.warn('PRUEBA: se aprueba SIN verificar el rostro ni el documento.')
  else if (!hayRostro) console.warn('Sin credenciales AWS_KYC o sin CLOUDINARY_CLOUD_NAME: no se aprobará a nadie.')
  else if (!analizar)  console.warn('Simulación sin análisis de fotos: quienes lleguen a ese paso salen como pendientes.')

  const resumen = await ejecutar({
    db,
    analizarFotos: analizar
      ? crearAnalizadorDeFotos({ region, cloudName: process.env.CLOUDINARY_CLOUD_NAME, env: envConRostro })
      : null,
    consultarPadron,
    aplicar,
    omitirRostro,
    maximo,
    similitudMinima: similitudMin,
  })

  console.log(JSON.stringify(resumen, null, 2))

  if (resumen.errores) {
    throw new Error(`KYC finalizó con ${resumen.errores} error(es) — revisar logs CloudWatch`)
  }

  return resumen
}

// Orquestación: revisa a los caficultores, y solo con `aplicar` cambia su estado. Cada revisión se
// añade a `one_kyc_revisiones` (historial que solo ven los admins). La salida no incluye datos personales.
import { createHash } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import {
  VERSION, VERSION_HABILITACION, normalizarCci, rucAConsultar, motivosDeDatos, motivosDePadron, motivosDeFotos,
  motivosDeHabilitacion, decidirHabilitacion, datosHabilitacion,
  esTransitorio, provocaRechazo, decidir, armarPasos, datosValidados, permiteOmitirRostro, PASOS_INFORMATIVOS,
} from './reglas.mjs'

const USUARIOS = 'one_usuarios'
const REVISIONES = 'one_kyc_revisiones'
const ESTADO = { APROBADO: 'ACTIVO', RECHAZADO: 'RECHAZADO', PENDIENTE: 'PENDING_REVIEW' }

const huella = perfil => createHash('sha256').update(datosValidados(perfil)).digest('hex')
const huellaHabilitacion = perfil => createHash('sha256').update(datosHabilitacion(perfil)).digest('hex')

function contar(lista) {
  const m = new Map()
  for (const v of lista) if (v) m.set(v, (m.get(v) ?? 0) + 1)
  return v => m.get(v) ?? 0
}

/** Última revisión de cada caficultor. */
async function ultimasRevisiones(db) {
  const ultimas = new Map()
  for (const d of (await db.collection(REVISIONES).orderBy('fecha').get()).docs) ultimas.set(d.data().uid, d.data())
  return ultimas
}

/** En revisión: si hay algo nuevo. Rechazado por el job: solo si corrigió sus datos. */
function porRevisar(perfil, previa) {
  const igual = previa && previa.huella === huella(perfil) && previa.version === VERSION
  if (perfil.estadoKyc === 'PENDING_REVIEW') return !igual || previa.reintentar === true || previa.origen !== 'JOB'
  return previa?.origen === 'JOB' && previa.huella !== huella(perfil)
}

export async function ejecutar({ db, analizarFotos, consultarPadron, aplicar = false, maximo = 50, similitudMinima, omitirRostro = false }) {
  if (omitirRostro && !permiteOmitirRostro(db.projectId)) {
    throw new Error(`No se puede omitir la verificación facial en el proyecto "${db.projectId}"`)
  }
  const sellers = (await db.collection(USUARIOS).where('rol', '==', 'seller').get()).docs
  const datos = sellers.map(d => d.data())
  const vecesDni = contar(datos.map(p => p.caficultor?.dni))
  const vecesCci = contar(datos.map(p => normalizarCci(p.caficultor?.cci)))
  const vecesFoto = contar(datos.flatMap(p => [p.fotoDniUrl, p.fotoSelfieUrl]))
  const revisiones = await ultimasRevisiones(db)

  const resumen = {
    modo: aplicar ? 'APLICAR' : 'SIMULACIÓN',
    verificacionFacial: omitirRostro ? 'OMITIDA (solo pruebas)' : 'ACTIVA',
    caficultores: sellers.length,
    porRevisar: 0, evaluados: 0, sinCambios: 0, aplazados: 0,
    aprobados: 0, rechazados: 0, pendientes: 0, errores: 0,
    // Flujo 2: habilitaciones de tostado (el job revisa el RUC; el admin aprueba DIGESA)
    habilitaciones: { porRevisar: 0, rucOk: 0, rechazadas: 0, enEspera: 0 },
    // Cuentas que este job no puede evaluar o que conviene mirar
    sinEstadoDeRevision: datos.filter(p => !p.estadoKyc).length,
    activosSinRegistro: sellers.filter(d => d.data().estadoKyc === 'ACTIVO' && revisiones.get(d.id)?.resultado !== 'APROBADO').length,
    motivos: {},
  }

  const candidatos = []
  for (const d of sellers) {
    const perfil = d.data()
    if (!['PENDING_REVIEW', 'RECHAZADO'].includes(perfil.estadoKyc)) continue
    if (!porRevisar(perfil, revisiones.get(d.id))) {
      if (perfil.estadoKyc === 'PENDING_REVIEW') resumen.sinCambios++
      continue
    }
    resumen.porRevisar++
    if (candidatos.length < maximo) candidatos.push(d)
    else resumen.aplazados++
  }

  // Habilitaciones de tostado en revisión que el job aún no revisó con estos mismos datos
  const habilitaciones = sellers.filter(d => {
    const c = d.data().caficultor ?? {}
    if (c.tostadoValidationStatus !== 'PENDING_REVIEW') return false
    const previa = c.habilitacionTostado?.revisionRuc
    return !(previa && previa.huella === huellaHabilitacion(d.data()) && previa.version === VERSION_HABILITACION)
  })
  resumen.habilitaciones.porRevisar = habilitaciones.length
  const vecesRucHab = contar(sellers.filter(d => d.data().caficultor?.tostadoValidationStatus !== 'REJECTED')
    .map(d => d.data().caficultor?.habilitacionTostado?.ruc))

  const rucs = [...new Set(habilitaciones.map(d => rucAConsultar(d.data())).filter(Boolean))]
  let padron = null
  if (rucs.length) {
    try { padron = await consultarPadron(rucs) } catch (e) {
      console.error(`Padrón SUNAT no disponible: ${e.message}`)
      resumen.errores++   // la ejecución debe verse fallida, aunque el resto se haya evaluado
    }
  }

  for (const d of candidatos) {
    const uid = d.id
    const perfil = d.data()
    try {
      const c = perfil.caficultor ?? {}
      const dueno = async clave => (await db.collection('one_documentos').doc(clave).get()).data()?.uid
      const contexto = {
        duenoDni: /^\d{8}$/.test(c.dni ?? '') ? await dueno(`DNI_SELLER_${c.dni}`) : undefined,
        dniRepetido: vecesDni(c.dni) > 1,
        fotoRepetida: vecesFoto(perfil.fotoDniUrl) > 1 || vecesFoto(perfil.fotoSelfieUrl) > 1,
      }
      // Flujo 1 (alta): solo DNI, datos y fotos. El RUC no se mira aquí.
      const motivos = motivosDeDatos(uid, perfil, contexto)
      let similitud = null
      let identidadEvaluada = false
      // Las fotos (de pago) no se analizan si la cuenta ya incumple otro criterio
      if (!omitirRostro && !motivos.some(provocaRechazo)) {
        if (!analizarFotos) motivos.push('SIN_VERIFICACION_FACIAL')
        else {
          try {
            const fotos = await analizarFotos(perfil)
            identidadEvaluada = true
            similitud = fotos.similitud
            motivos.push(...motivosDeFotos(perfil, fotos, similitudMinima))
          } catch (e) {
            // InvalidParameterException: Rekognition no encontró una cara en la imagen
            if (e.motivo) {
              motivos.push(e.motivo)
              if (e.motivo === 'FOTO_ORIGEN_NO_PERMITIDO') {
                console.error('Foto fuera de la cuenta de Cloudinary configurada: revisa CLOUDINARY_CLOUD_NAME')
                resumen.errores++
              }
            }
            else if (e.name === 'InvalidParameterException') motivos.push('ROSTRO_NO_DETECTADO')
            else { console.error(`Análisis de fotos falló: ${e.name}`); motivos.push('ERROR_ANALISIS_FOTOS'); resumen.errores++ }
          }
        }
      }

      const resultado = decidir(motivos)
      const contador = { APROBADO: 'aprobados', RECHAZADO: 'rechazados', PENDIENTE: 'pendientes' }[resultado]
      for (const m of motivos) resumen.motivos[m] = (resumen.motivos[m] ?? 0) + 1
      if (!aplicar) { resumen.evaluados++; resumen[contador]++; continue }

      const cciRepetido = vecesCci(normalizarCci(c.cci)) > 1
      const pasos = armarPasos(perfil, motivos, { identidadEvaluada, identidadOmitida: omitirRostro, cciRepetido })
      const refRevision = db.collection(REVISIONES).doc()
      const lote = db.batch()
      // La precondición evita decidir sobre un perfil que cambió mientras se revisaba
      lote.update(d.ref, {
        estadoKyc: ESTADO[resultado], 'caficultor.activo': resultado === 'APROBADO',
        kycRevisionId: refRevision.id, updatedAt: FieldValue.serverTimestamp(),
      }, { lastUpdateTime: d.updateTime })
      lote.create(refRevision, {
        uid, nombre: perfil.nombre ?? '', origen: 'JOB', resultado, pasos,
        criteriosPendientes: pasos.filter(p => !PASOS_INFORMATIVOS.has(p.id) && !['CUMPLE', 'NO_APLICA', 'OMITIDO'].includes(p.estado)).map(p => p.id),
        rostroOmitido: omitirRostro,
        similitud, version: VERSION, huella: huella(perfil),
        reintentar: resultado === 'PENDIENTE' && motivos.some(esTransitorio),
        fecha: FieldValue.serverTimestamp(),
      })
      // Sin aprobación no hay ficha pública (al aprobar la publica la web o la app cuando entra el caficultor)
      if (resultado !== 'APROBADO') lote.delete(db.collection('one_caficultores').doc(uid))
      await lote.commit()
      resumen.evaluados++
      resumen[contador]++
    } catch (e) {
      resumen.errores++
      console.error(`Error al revisar un perfil: ${e.name} ${e.code ?? ''}`)
    }
  }

  // ── Flujo 2: habilitación de tostado o molido. Nunca aprueba: rechaza por el RUC o la deja al admin.
  for (const previo of habilitaciones) {
    const uid = previo.id
    try {
      // Se relee: el flujo 1 pudo cambiar el perfil en esta misma ejecución
      const d = await previo.ref.get()
      const perfil = d.data()
      if (perfil?.caficultor?.tostadoValidationStatus !== 'PENDING_REVIEW') continue
      const ruc = perfil.caficultor?.habilitacionTostado?.ruc
      const duenoRuc = /^\d{11}$/.test(ruc ?? '')
        ? (await db.collection('one_documentos').doc(`RUC_${ruc}`).get()).data()?.uid : undefined
      const motivos = motivosDeHabilitacion(uid, perfil, { duenoRuc, rucRepetido: vecesRucHab(ruc) > 1 })
      if (!motivos.includes('RUC_INVALIDO')) motivos.push(...motivosDePadron(perfil, padron))
      const { resultado, motivoRechazo } = decidirHabilitacion(motivos)
      for (const m of motivos) resumen.motivos[m] = (resumen.motivos[m] ?? 0) + 1
      resumen.habilitaciones[{ RUC_OK: 'rucOk', RECHAZADA: 'rechazadas', ESPERA: 'enEspera' }[resultado]]++
      // En espera no se guarda nada: se reintenta la noche siguiente
      if (!aplicar || resultado === 'ESPERA') continue

      const revisionRuc = {
        resultado, motivos, version: VERSION_HABILITACION, huella: huellaHabilitacion(perfil),
        fecha: FieldValue.serverTimestamp(),
      }
      const cambios = resultado === 'RECHAZADA'
        ? {
            'caficultor.tostadoValidationStatus': 'REJECTED',
            'caficultor.habilitacionTostado.motivoRechazo': motivoRechazo,
            'caficultor.habilitacionTostado.revisadoPor': 'job-kyc',
            'caficultor.habilitacionTostado.revisadoAt': FieldValue.serverTimestamp(),
            'caficultor.habilitacionTostado.revisionRuc': revisionRuc,
          }
        : { 'caficultor.habilitacionTostado.revisionRuc': revisionRuc }
      await d.ref.update({ ...cambios, updatedAt: FieldValue.serverTimestamp() }, { lastUpdateTime: d.updateTime })
    } catch (e) {
      resumen.errores++
      console.error(`Error al revisar una habilitación: ${e.name} ${e.code ?? ''}`)
    }
  }
  return resumen
}

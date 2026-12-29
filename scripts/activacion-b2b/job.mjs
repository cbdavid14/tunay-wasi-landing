// Orquestación del job nocturno B2B (B2B-06): revisa las empresas cuyo primer pedido quedó en
// validación, y solo con `aplicar` cambia su estado. Cada revisión se añade a `one_b2b_revisiones`
// (historial que solo ven los admins). La salida no incluye datos personales.
import { createHash } from 'node:crypto'
import { FieldValue } from 'firebase-admin/firestore'
import {
  VERSION, rucEmpresaValido, motivosDeDatos, motivosDePadron, motivosDeFicha,
  esTransitorio, provocaRechazo, decidir, datosValidados, b2bActivo,
} from './reglas.mjs'

const USUARIOS = 'one_usuarios'
const PEDIDOS = 'one_pedidos'
const REVISIONES = 'one_b2b_revisiones'
const ESTADO = { APROBADO: 'APPROVED', RECHAZADO: 'REJECTED', PENDIENTE: 'PENDING_APPROVAL' }
const EN_VALIDACION = 'PENDIENTE_VALIDACION'
const HORAS_PARA_PAGAR = 48   // tras aprobar, el pedido en validación tiene 48 h para pagarse (ORD-02, B2B)

const huella = empresa => createHash('sha256').update(datosValidados(empresa)).digest('hex')

async function ultimasRevisiones(db) {
  const ultimas = new Map()
  for (const d of (await db.collection(REVISIONES).orderBy('fecha').get()).docs) ultimas.set(d.data().uid, d.data())
  return ultimas
}

/** Pendiente: si hay algo nuevo. Rechazada por el job: solo si envió datos distintos. */
function porRevisar(empresa, previa) {
  const igual = previa && previa.huella === huella(empresa) && previa.version === VERSION
  if (empresa.estadoAprobacion === 'PENDING_APPROVAL') return !igual || previa.reintentar === true || previa.origen !== 'JOB'
  return empresa.estadoAprobacion === 'REJECTED' && previa?.origen === 'JOB' && previa.huella !== huella(empresa)
}

export async function ejecutar({ db, leerFicha, consultarPadron, aplicar = false, maximo = 50, uid: soloUid }) {
  // Interruptor configurations/features.b2b: apagado (false explícito) → no se revisa ni cambia nada.
  const features = (await db.collection('configurations').doc('features').get()).data()
  if (!b2bActivo(features)) {
    console.log('Interruptor b2b apagado en configurations/features: no se revisa ninguna empresa.')
    return { modo: 'APAGADO', empresas: 0, errores: 0, motivos: {} }
  }

  const compradores = (await db.collection(USUARIOS).where('rol', '==', 'buyer_b2b').get()).docs
    .filter(d => !soloUid || d.id === soloUid)
  const revisiones = await ultimasRevisiones(db)

  const resumen = {
    modo: aplicar ? 'APLICAR' : 'SIMULACIÓN',
    lecturaDeFicha: leerFicha ? 'ACTIVA' : 'SIN CREDENCIALES',
    empresas: compradores.length,
    sinPrimerPedido: 0, porRevisar: 0, evaluadas: 0, sinCambios: 0, aplazadas: 0,
    aprobadas: 0, rechazadas: 0, pendientes: 0, errores: 0,
    motivos: {},
  }

  const candidatos = []
  for (const d of compradores) {
    const empresa = d.data().empresa ?? {}
    if (!['PENDING_APPROVAL', 'REJECTED'].includes(empresa.estadoAprobacion)) continue
    if (!empresa.fichaRucUrl) { if (empresa.estadoAprobacion === 'PENDING_APPROVAL') resumen.sinPrimerPedido++; continue }
    if (!porRevisar(empresa, revisiones.get(d.id))) {
      if (empresa.estadoAprobacion === 'PENDING_APPROVAL') resumen.sinCambios++
      continue
    }
    resumen.porRevisar++
    if (candidatos.length < maximo) candidatos.push(d)
    else resumen.aplazadas++
  }

  const rucs = [...new Set(candidatos.map(d => d.data().empresa.ruc).filter(rucEmpresaValido))]
  let padron = null
  if (rucs.length) {
    try { padron = await consultarPadron(rucs) } catch (e) {
      console.error(`Padrón SUNAT no disponible: ${e.message}`)
      resumen.errores++   // la ejecución debe verse fallida, aunque el resto se haya evaluado
    }
  }

  for (const d of candidatos) {
    const uid = d.id
    const empresa = d.data().empresa
    try {
      const pedidos = (await db.collection(PEDIDOS).where('negocioId', '==', uid).where('validacionB2b', '==', EN_VALIDACION).get()).docs
      const contexto = {
        duenoRuc: rucEmpresaValido(empresa.ruc) ? (await db.collection('one_documentos').doc(`RUC_${empresa.ruc}`).get()).data()?.uid : undefined,
        compraSusLotes: pedidos.some(p => (p.data().caficultorIds ?? []).includes(uid)),
      }
      const motivos = [...motivosDeDatos(uid, empresa, contexto), ...motivosDePadron(empresa, padron)]
      // La lectura de la Ficha RUC (de pago) no se hace si ya hay un motivo de rechazo
      if (!motivos.some(provocaRechazo) && !motivos.includes('FICHA_RUC_AUSENTE')) {
        if (!leerFicha) motivos.push('SIN_LECTURA_DE_FICHA')
        else {
          try { motivos.push(...motivosDeFicha(empresa, await leerFicha(empresa))) } catch (e) {
            if (e.motivo) {
              motivos.push(e.motivo)
              if (e.motivo === 'FICHA_ORIGEN_NO_PERMITIDO') {
                console.error('Ficha RUC fuera de la cuenta de Cloudinary configurada: revisa CLOUDINARY_CLOUD_NAME')
                resumen.errores++
              }
            } else { console.error(`Lectura de la Ficha RUC falló: ${e.name}`); motivos.push('ERROR_LECTURA_FICHA'); resumen.errores++ }
          }
        }
      }

      const resultado = decidir(motivos)
      const contador = { APROBADO: 'aprobadas', RECHAZADO: 'rechazadas', PENDIENTE: 'pendientes' }[resultado]
      for (const m of motivos) resumen.motivos[m] = (resumen.motivos[m] ?? 0) + 1
      if (!aplicar) { resumen.evaluadas++; resumen[contador]++; continue }

      const refRevision = db.collection(REVISIONES).doc()
      const ahora = new Date().toISOString()
      const lote = db.batch()
      // La precondición evita decidir sobre una cuenta que cambió mientras se revisaba
      lote.update(d.ref, {
        'empresa.estadoAprobacion': ESTADO[resultado],
        'empresa.revisionId': refRevision.id,
        ...(resultado !== 'PENDIENTE' && { 'empresa.aprobadoPor': 'auto', 'empresa.aprobadoAt': ahora }),
        ...(resultado === 'RECHAZADO' && { 'empresa.motivoRechazo': motivos.filter(provocaRechazo).join(', ') }),
        ...(resultado === 'APROBADO' && { 'empresa.motivoRechazo': FieldValue.delete() }),
      }, { lastUpdateTime: d.updateTime })
      if (resultado !== 'PENDIENTE') {
        for (const p of pedidos) {
          lote.update(p.ref, resultado === 'APROBADO'
            ? { validacionB2b: 'APROBADA', expiresAt: new Date(Date.now() + HORAS_PARA_PAGAR * 3600_000).toISOString(), updatedAt: FieldValue.serverTimestamp() }
            : { validacionB2b: 'RECHAZADA', updatedAt: FieldValue.serverTimestamp() })
        }
      }
      lote.create(refRevision, {
        uid, origen: 'JOB', resultado, motivos, pedidos: pedidos.map(p => p.id),
        version: VERSION, huella: huella(empresa),
        reintentar: resultado === 'PENDIENTE' && motivos.some(esTransitorio),
        // TODO: avisar al comprador por WhatsApp cuando se aprueba (WHATSAPP_NOTIFY_TOKEN)
        avisoPendiente: resultado === 'APROBADO',
        fecha: FieldValue.serverTimestamp(),
      })
      await lote.commit()
      resumen.evaluadas++
      resumen[contador]++
    } catch (e) {
      resumen.errores++
      console.error(`Error al revisar una empresa: ${e.name} ${e.code ?? ''}`)
    }
  }
  return resumen
}

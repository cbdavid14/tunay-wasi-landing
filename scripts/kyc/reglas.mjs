// Criterios de validación automática de caficultores (F-03).
// Funciones puras: sin red ni base de datos. Ningún motivo contiene datos personales.
//
// Se aprueba solo si TODO pasa. Se rechaza si algún criterio no se cumple. Queda pendiente si lo
// único que falta es una revisión humana o el job no pudo comprobar algo.

export const VERSION = 4   // 4: dos flujos. El alta solo pide DNI y fotos; el RUC se valida en la habilitación de tostado
export const VERSION_HABILITACION = 1
export const SIMILITUD_MINIMA = 95

const MODALIDADES = ['SOLO_DNI', 'RUC_PROPIO', 'COOPERATIVA']

export function normalizarTexto(t) {
  return String(t ?? '').normalize('NFD').replace(/\p{M}/gu, '').toUpperCase().replace(/[^A-Z0-9]+/g, ' ').trim()
}

/** Celular peruano de 9 dígitos, o null. */
export function normalizarCelular(t) {
  let d = String(t ?? '').replace(/\D/g, '')
  if (d.length === 11 && d.startsWith('51')) d = d.slice(2)
  return /^9\d{8}$/.test(d) ? d : null
}

export const normalizarCci = t => String(t ?? '').replace(/[\s-]/g, '')

export function esRucValido(ruc) {
  if (!/^(10|15|17|20)\d{9}$/.test(ruc ?? '')) return false
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2]
  let dv = 11 - (pesos.reduce((s, p, i) => s + p * Number(ruc[i]), 0) % 11)
  if (dv >= 10) dv -= 10
  return dv === Number(ruc[10])
}

/** Al menos dos palabras del nombre del perfil aparecen en el texto de referencia. */
export function nombreCoincide(nombre, referencia) {
  const palabras = [...new Set(normalizarTexto(nombre).split(' ').filter(p => p.length >= 3))]
  const ref = new Set(normalizarTexto(referencia).split(' '))
  return palabras.filter(p => ref.has(p)).length >= 2
}

export function dniEnTexto(dni, lineas) {
  return lineas.some(l => (String(l).match(/(?<!\d)\d{8}(?!\d)/g) ?? []).includes(dni))
}

/**
 * RUC de la habilitación de tostado que espera revisión (flujo 2, opcional), o null.
 * El alta (flujo 1) no consulta SUNAT: con DNI se vende café verde (TRIB-01).
 */
export function rucAConsultar(perfil) {
  const c = perfil.caficultor ?? {}
  if (c.tostadoValidationStatus !== 'PENDING_REVIEW') return null
  const ruc = c.habilitacionTostado?.ruc
  return esRucValido(ruc) ? ruc : null
}

/** Motivos que dependen solo de los datos guardados (no cuestan llamadas externas). */
export function motivosDeDatos(uid, perfil, contexto) {
  const m = []
  const c = perfil.caficultor ?? {}
  const dni = c.dni
  // Sin modalidad guardada vende café verde con su DNI (TRIB-01). El RUC no decide el alta.
  const modalidad = c.tipoRegistroCaficultor ?? 'SOLO_DNI'

  if (!String(perfil.nombre ?? '').trim() || !c.region || !c.distrito) m.push('DATOS_INCOMPLETOS')

  if (!/^\d{8}$/.test(dni ?? '')) m.push('DNI_INVALIDO')
  else {
    if (contexto.duenoDni !== uid) m.push('DNI_SIN_RESERVA')
    if (contexto.dniRepetido) m.push('DNI_REPETIDO')
  }

  if (!MODALIDADES.includes(modalidad)) m.push('MODALIDAD_AUSENTE')

  // Cooperativa (fase 2, oculta): solo cuentas que ya la tenían guardada
  if (modalidad === 'COOPERATIVA' && (!esRucValido(c.rucCooperativa) || !c.rucCooperativa.startsWith('20'))) m.push('RUC_INVALIDO')

  // ESC-06: el CCI se exige para cobrar, no para el alta (ver estadoDeCobro).
  // No hay forma de comprobar que es socio de la cooperativa
  if (modalidad === 'COOPERATIVA') m.push('COOPERATIVA_REVISION_MANUAL')

  if (!perfil.fotoDniUrl || !perfil.fotoSelfieUrl) m.push('FOTOS_AUSENTES')
  else if (contexto.fotoRepetida) m.push('FOTO_USADA_EN_OTRA_CUENTA')

  return m
}

export function motivosDePadron(perfil, padron) {
  const ruc = rucAConsultar(perfil)
  if (!ruc) return []
  if (!padron) return ['SIN_PADRON_SUNAT']
  const fila = padron.get(ruc)
  if (!fila) return ['RUC_NO_FIGURA_EN_SUNAT']
  const m = []
  if (fila.estado !== 'ACTIVO') m.push('RUC_NO_ACTIVO')
  if (fila.condicion !== 'HABIDO') m.push('RUC_NO_HABIDO')
  if (ruc.startsWith('10') && !nombreCoincide(perfil.nombre, fila.nombre)) m.push('NOMBRE_NO_COINCIDE_CON_SUNAT')
  return m
}

// ─── Flujo 2 (opcional): habilitación para vender tostado o molido (TRIB-01) ───────────────────
// El job revisa el RUC: formato, que el RUC 10 contenga el DNI, que no lo use otra cuenta y el padrón
// de SUNAT. Si falla, rechaza con un motivo que el caficultor ve. Si pasa, la deja para el admin, que
// revisa el Registro Sanitario DIGESA y el certificado: el job nunca aprueba una habilitación.

/** Motivos de la habilitación que dependen de los datos guardados. */
export function motivosDeHabilitacion(uid, perfil, contexto) {
  const c = perfil.caficultor ?? {}
  const ruc = c.habilitacionTostado?.ruc
  const m = []
  if (!/^(10|20)\d{9}$/.test(ruc ?? '') || !esRucValido(ruc)) return ['RUC_INVALIDO']
  if (ruc.startsWith('10') && ruc.slice(2, 10) !== c.dni) m.push('RUC_NO_CORRESPONDE_AL_DNI')
  if ((contexto.duenoRuc && contexto.duenoRuc !== uid) || contexto.rucRepetido) m.push('RUC_EN_OTRA_CUENTA')
  if (perfil.estadoKyc !== 'ACTIVO') m.push('IDENTIDAD_SIN_APROBAR')
  return m
}

/** Lo que el caficultor lee si el job rechaza su habilitación (sin datos personales). */
export const MENSAJES_HABILITACION = {
  RUC_INVALIDO: 'El RUC no es válido. Revisa los 11 dígitos.',
  RUC_NO_CORRESPONDE_AL_DNI: 'Tu RUC 10 debe contener tu DNI (dígitos 3 al 10).',
  RUC_EN_OTRA_CUENTA: 'Ese RUC ya está registrado en otra cuenta.',
  RUC_NO_FIGURA_EN_SUNAT: 'El RUC no figura en el padrón de SUNAT.',
  RUC_NO_ACTIVO: 'SUNAT indica que el RUC no está activo.',
  RUC_NO_HABIDO: 'SUNAT indica que el RUC no está habido.',
  NOMBRE_NO_COINCIDE_CON_SUNAT: 'El titular del RUC en SUNAT no coincide con tu nombre.',
}

/** Esperan sin rechazar: el padrón no respondió o la identidad aún no está aprobada. */
const HABILITACION_ESPERA = new Set(['SIN_PADRON_SUNAT', 'IDENTIDAD_SIN_APROBAR'])

/** RECHAZADA (con motivo para el caficultor), ESPERA (se reintenta) o RUC_OK (pasa al admin). */
export function decidirHabilitacion(motivos) {
  const rechazo = motivos.filter(m => !HABILITACION_ESPERA.has(m))
  if (rechazo.length) return { resultado: 'RECHAZADA', motivoRechazo: rechazo.map(m => MENSAJES_HABILITACION[m] ?? m).join(' ') }
  if (motivos.length) return { resultado: 'ESPERA' }
  return { resultado: 'RUC_OK' }
}

/** Cambia cuando el caficultor reenvía la habilitación. */
export function datosHabilitacion(perfil) {
  const h = perfil.caficultor?.habilitacionTostado ?? {}
  const enviado = h.enviadoAt?.toMillis?.() ?? h.enviadoAt?._seconds ?? String(h.enviadoAt ?? '')
  return JSON.stringify([perfil.caficultor?.dni, h.ruc, h.razonSocial, enviado])
}

/** @param fotos resultado de analizar las imágenes: { mismaImagen, similitud, rostrosEnSelfie, lineasDni } */
export function motivosDeFotos(perfil, fotos, similitudMinima = SIMILITUD_MINIMA) {
  const m = []
  if (fotos.mismaImagen) m.push('SELFIE_IGUAL_A_FOTO_DNI')
  if (!(fotos.similitud >= similitudMinima)) m.push('ROSTRO_NO_COINCIDE')
  // "Selfie sosteniendo el DNI": la cara de la persona y la del documento
  if (!(fotos.rostrosEnSelfie >= 2)) m.push('SELFIE_SIN_DNI')
  const dni = perfil.caficultor?.dni
  if (!dniEnTexto(dni, fotos.lineasDni)) m.push('DNI_NO_COINCIDE_CON_FOTO')
  if (!nombreCoincide(perfil.nombre, fotos.lineasDni.join(' '))) m.push('NOMBRE_NO_COINCIDE_CON_DNI')
  return m
}

/** Motivos por fallos del propio job: se reintenta la noche siguiente aunque el perfil no cambie. */
// FOTO_ORIGEN_NO_PERMITIDO suele ser una CLOUDINARY_CLOUD_NAME mal escrita: nunca rechaza y se reintenta.
const TRANSITORIOS = new Set(['SIN_VERIFICACION_FACIAL', 'SIN_PADRON_SUNAT', 'ERROR_ANALISIS_FOTOS',
  'FOTO_NO_DISPONIBLE', 'FOTO_ORIGEN_NO_PERMITIDO'])
export const esTransitorio = motivo => TRANSITORIOS.has(motivo)

/** Motivos que no prueban un incumplimiento: nunca provocan rechazo. */
const DECIDE_EL_ADMIN = new Set(['COOPERATIVA_REVISION_MANUAL', 'FOTO_FORMATO_NO_SOPORTADO', 'FOTO_DEMASIADO_GRANDE'])
export const provocaRechazo = motivo => !esTransitorio(motivo) && !DECIDE_EL_ADMIN.has(motivo)

export const decidir = motivos =>
  motivos.length === 0 ? 'APROBADO' : motivos.some(provocaRechazo) ? 'RECHAZADO' : 'PENDIENTE'

/** Pasos de la validación, en el orden en que los ve el admin. */
export const PASOS = {
  DATOS: ['DATOS_INCOMPLETOS', 'MODALIDAD_AUSENTE'],
  DNI: ['DNI_INVALIDO', 'DNI_SIN_RESERVA', 'DNI_REPETIDO'],
  // Solo cooperativas antiguas: el RUC propio se revisa en la habilitación de tostado
  RUC: ['RUC_INVALIDO'],
  COOPERATIVA: ['COOPERATIVA_REVISION_MANUAL'],
  FOTOS: ['FOTOS_AUSENTES', 'FOTO_USADA_EN_OTRA_CUENTA', 'FOTO_ORIGEN_NO_PERMITIDO', 'FOTO_NO_DISPONIBLE',
    'FOTO_DEMASIADO_GRANDE', 'FOTO_FORMATO_NO_SOPORTADO', 'SELFIE_IGUAL_A_FOTO_DNI'],
  IDENTIDAD: ['ROSTRO_NO_COINCIDE', 'ROSTRO_NO_DETECTADO', 'SELFIE_SIN_DNI', 'DNI_NO_COINCIDE_CON_FOTO',
    'NOMBRE_NO_COINCIDE_CON_DNI', 'SIN_VERIFICACION_FACIAL', 'ERROR_ANALISIS_FOTOS'],
}

/**
 * Aprobar sin verificación facial sirve para probar el flujo. Es una lista de permitidos: solo QA
 * y proyectos de emulador (`demo-`). Producción y cualquier proyecto desconocido quedan fuera.
 */
const PROYECTOS_DE_PRUEBA = new Set(['alpaso-app'])
export const esAmbienteDePruebas = proyecto =>
  PROYECTOS_DE_PRUEBA.has(proyecto) || String(proyecto ?? '').startsWith('demo-')
export const permiteOmitirRostro = esAmbienteDePruebas

/** Informativo: se muestra al admin, pero no aprueba ni rechaza (el CCI se exige al pagar). */
export function estadoDeCobro(perfil, cciRepetido = false) {
  const cci = normalizarCci(perfil.caficultor?.cci)
  if (!cci) return { id: 'COBRO', estado: 'SIN_REGISTRAR', motivos: [] }
  if (!/^\d{20}$/.test(cci)) return { id: 'COBRO', estado: 'REVISAR', motivos: ['CCI_INVALIDO'] }
  if (cciRepetido) return { id: 'COBRO', estado: 'REVISAR', motivos: ['CCI_REPETIDO'] }
  return { id: 'COBRO', estado: 'CUMPLE', motivos: [] }
}
export const PASOS_INFORMATIVOS = new Set(['COBRO'])

export function armarPasos(perfil, motivos, { identidadEvaluada, identidadOmitida = false, cciRepetido = false }) {
  const modalidad = perfil.caficultor?.tipoRegistroCaficultor ?? 'SOLO_DNI'
  return [...Object.entries(PASOS).map(([id, codigos]) => {
    const propios = motivos.filter(m => codigos.includes(m))
    let estado = 'CUMPLE'
    if (propios.length) estado = propios.some(provocaRechazo) ? 'NO_CUMPLE' : 'PENDIENTE'
    else if (id === 'RUC' && modalidad !== 'COOPERATIVA') estado = 'NO_APLICA'
    else if (id === 'COOPERATIVA' && modalidad !== 'COOPERATIVA') estado = 'NO_APLICA'
    else if (id === 'IDENTIDAD' && identidadOmitida) estado = 'OMITIDO'
    else if ((id === 'RUC' && !modalidad) || (id === 'IDENTIDAD' && !identidadEvaluada)) estado = 'NO_EVALUADO'
    return { id, estado, motivos: propios }
  }), estadoDeCobro(perfil, cciRepetido)]
}

/** Cambia cuando el caficultor modifica algo de lo que se valida. */
export function datosValidados(perfil) {
  const c = perfil.caficultor ?? {}
  return JSON.stringify([perfil.nombre, c.region, c.distrito, c.dni, c.tipoRegistroCaficultor,
    c.rucCooperativa, perfil.fotoDniUrl, perfil.fotoSelfieUrl])
}

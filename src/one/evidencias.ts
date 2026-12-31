// Evidencias de un lote, por pasos: Sin verificar (N1) → Verificado (N2) → Verificado+ (N3). Sin Firebase, para poder probarlo.
// Los códigos son los mismos que en Android (EvidenciaLote.kt).
import type { NivelEvidencia } from './types'

export const NOMBRE_NIVEL: Record<NivelEvidencia, string> = { N1: 'Sin verificar', N2: 'Verificado', N3: 'Verificado+' }

export type DatoVerificado = 'humedad' | 'criba' | 'rendimiento' | 'puntaje'
export const DATOS: Record<DatoVerificado, { nombre: string; corto: string; unidad: string; max: number }> = {
  puntaje: { nombre: 'Puntaje de catación', corto: 'Puntaje', unidad: ' pts', max: 100 },
  humedad: { nombre: 'Humedad', corto: 'Humedad', unidad: ' %', max: 100 },
  rendimiento: { nombre: 'Rendimiento', corto: 'Rendimiento', unidad: ' %', max: 100 },
  criba: { nombre: 'Malla', corto: 'Malla', unidad: '', max: 30 },
}

/** Explicación para el caficultor, en palabras simples. */
export interface Ayuda { que: string; quien: string; debe: string }
interface Tipo { nombre: string; nivel: NivelEvidencia; datos: DatoVerificado[]; ayuda?: Ayuda; /** Cuenta como este otro tipo */ como?: string }
/** Los que tienen ayuda son los que se ofrecen; el resto solo se acepta (llegan de versiones anteriores o de Android). */
export const TIPOS: Record<string, Tipo> = {
  PHYSICAL_ANALYSIS: {
    nombre: 'Análisis del grano', nivel: 'N2', datos: ['humedad', 'criba', 'rendimiento'],
    ayuda: {
      que: 'Un papel que dice cómo está tu café: su humedad y, si lo midieron, la malla y el rendimiento.',
      quien: 'Un laboratorio de café, tu cooperativa o el centro de acopio donde lo midan. Si solo midieron la humedad, también sirve.',
      debe: 'Tu nombre o el del lote, la fecha, los resultados y quién lo midió.',
    },
  },
  TRACEABILITY_DOCUMENT: {
    nombre: 'Constancia de origen', nivel: 'N2', datos: [],
    ayuda: {
      que: 'Un papel que dice de dónde viene tu café. No habla de su calidad.',
      quien: 'Tu cooperativa, asociación o centro de acopio. Puede ser una constancia o una nota de acopio. No sirve una escrita por ti.',
      debe: 'Tu nombre, la finca o zona, los kilos, la fecha y la firma o el sello de quien la da.',
    },
  },
  CUPPING_REPORT: {
    nombre: 'Informe de catación', nivel: 'N3', datos: ['puntaje', 'humedad'],
    ayuda: {
      que: 'El resultado de probar tu café en taza: describe su sabor y le da un puntaje de 0 a 100.',
      quien: 'Un catador profesional (Q-Grader) o un laboratorio de catación.',
      debe: 'Tu nombre o el del lote, el puntaje, la fecha y el nombre y la firma del catador.',
    },
  },
  CERTIFICATION: {
    nombre: 'Certificación', nivel: 'N3', datos: [],
    ayuda: {
      que: 'Un certificado de que tu café o tu finca cumple una norma, por ejemplo orgánico o comercio justo.',
      quien: 'Una empresa certificadora. Si el certificado es de tu cooperativa, pídele una copia donde se vea que eres parte.',
      debe: 'La norma, el número, a nombre de quién está y hasta cuándo vale.',
    },
  },
  MOISTURE_REPORT: { nombre: 'Análisis del grano (humedad)', nivel: 'N2', datos: ['humedad'], como: 'PHYSICAL_ANALYSIS' },
  OTHER: { nombre: 'Otro documento', nivel: 'N2', datos: [] },
  PHOTO: { nombre: 'Foto del lote', nivel: 'N1', datos: [] },
  PRODUCER_DECLARATION: { nombre: 'Declaración del productor', nivel: 'N1', datos: [] },
}
export const tiposDelNivel = (n: NivelEvidencia, todos = false) =>
  Object.entries(TIPOS).filter(([, t]) => t.nivel === n && (todos || t.ayuda)).map(([codigo, t]) => ({ codigo, ...t }))

/** Nivel según los documentos aprobados. Va por pasos: sin uno de N2, un N3 no cuenta. */
export function nivelDe(documentos: { tipo: string }[]): NivelEvidencia {
  const tiene = (n: NivelEvidencia) => documentos.some(d => TIPOS[d.tipo]?.nivel === n)
  return !tiene('N2') ? 'N1' : tiene('N3') ? 'N3' : 'N2'
}

/** Nivel que ya aprobó TunayWasi. Estos campos del lote solo los escribe el admin. */
export const nivelDelLote = (p: { evidenciaNivel?: string; evidenciaStatus?: string }): NivelEvidencia =>
  p.evidenciaStatus === 'APPROVED' && (p.evidenciaNivel === 'N2' || p.evidenciaNivel === 'N3') ? p.evidenciaNivel : 'N1'

const clase = (tipo?: string) => TIPOS[tipo ?? '']?.como ?? tipo
type EstadoDocumento = 'falta' | 'revision' | 'aprobado' | 'rechazado'
/**
 * Documentos de un paso, uno por tipo. Basta 1 aprobado para subir de nivel; los demás se pueden agregar
 * cuando se quiera, sin esperar. Verificado+ se abre cuando el lote ya es Verificado.
 * `evidencias` va de la más nueva a la más antigua.
 */
export function documentosDelPaso<E extends { estado: string; tipoDocumento?: string }>(
  p: { status: string; evidenciaNivel?: string; evidenciaStatus?: string }, nivel: 'N2' | 'N3', evidencias: E[],
): { codigo: string; nombre: string; ayuda: Ayuda; estado: EstadoDocumento; evidencia?: E; puede: boolean }[] {
  const abierto = ['activo', 'pausado', 'agotado'].includes(p.status) && (nivel === 'N2' || nivelDelLote(p) !== 'N1')
  return tiposDelNivel(nivel).map(({ codigo, nombre, ayuda }) => {
    const suyas = evidencias.filter(e => clase(e.tipoDocumento) === codigo)
    const evidencia = suyas.find(e => e.estado === 'APPROVED') ?? suyas[0]
    const estado: EstadoDocumento = !evidencia ? 'falta' : evidencia.estado === 'APPROVED' ? 'aprobado' : evidencia.estado === 'REJECTED' ? 'rechazado' : 'revision'
    return { codigo, nombre, ayuda: ayuda!, estado, evidencia, puede: abierto && (estado === 'falta' || estado === 'rechazado') }
  })
}

/** Datos que confirma el documento. Vacío = el documento no lo dice; null si alguno no es válido. */
export function leerDatos(tipo: string, texto: Partial<Record<DatoVerificado, string>>): Partial<Record<DatoVerificado, number>> | null {
  const r: Partial<Record<DatoVerificado, number>> = {}
  for (const k of TIPOS[tipo]?.datos ?? []) {
    const t = (texto[k] ?? '').trim().replace(',', '.')
    if (!t) continue
    const n = Number(t)
    if (!(n > 0 && n <= DATOS[k].max)) return null
    r[k] = n
  }
  return r
}

/** "2026-12-10" → "10/12/2026" */
export const fechaCorta = (f?: string) => f ? f.slice(0, 10).split('-').reverse().join('/') : ''
/** Hoy en Perú, para no aceptar documentos con fecha futura. */
export const hoyLima = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
export const fechaValida = (f: string, hoy = hoyLima()) => /^\d{4}-\d{2}-\d{2}$/.test(f) && f >= '2000-01-01' && f <= hoy

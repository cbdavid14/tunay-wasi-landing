// Evidencias de un lote, por pasos: Sin verificar (N1) → Verificado (N2) → Verificado+ (N3). Sin Firebase, para poder probarlo.
// Los códigos son los mismos que en Android (EvidenciaLote.kt).
import type { NivelEvidencia } from './types'

export const NOMBRE_NIVEL: Record<NivelEvidencia, string> = { N1: 'Sin verificar', N2: 'Verificado', N3: 'Verificado+' }

export type DatoVerificado = 'humedad' | 'criba' | 'rendimiento' | 'puntaje'
export const DATOS: Record<DatoVerificado, { nombre: string; unidad: string; max: number }> = {
  puntaje: { nombre: 'Puntaje de catación', unidad: ' pts', max: 100 },
  humedad: { nombre: 'Humedad', unidad: ' %', max: 100 },
  rendimiento: { nombre: 'Rendimiento', unidad: ' %', max: 100 },
  criba: { nombre: 'Malla', unidad: '', max: 30 },
}

interface Tipo { nombre: string; nivel: NivelEvidencia; datos: DatoVerificado[]; oculto?: boolean }
export const TIPOS: Record<string, Tipo> = {
  MOISTURE_REPORT: { nombre: 'Informe de humedad', nivel: 'N2', datos: ['humedad'] },
  PHYSICAL_ANALYSIS: { nombre: 'Análisis físico', nivel: 'N2', datos: ['humedad', 'criba', 'rendimiento'] },
  TRACEABILITY_DOCUMENT: { nombre: 'Documento de trazabilidad', nivel: 'N2', datos: [] },
  OTHER: { nombre: 'Otro documento', nivel: 'N2', datos: [], oculto: true },
  CUPPING_REPORT: { nombre: 'Informe de catación', nivel: 'N3', datos: ['puntaje', 'humedad'] },
  CERTIFICATION: { nombre: 'Certificación', nivel: 'N3', datos: [] },
  PHOTO: { nombre: 'Foto del lote', nivel: 'N1', datos: [], oculto: true },
  PRODUCER_DECLARATION: { nombre: 'Declaración del productor', nivel: 'N1', datos: [], oculto: true },
}
export const tiposDelNivel = (n: NivelEvidencia, todos = false) =>
  Object.entries(TIPOS).filter(([, t]) => t.nivel === n && (todos || !t.oculto)).map(([codigo, t]) => ({ codigo, ...t }))

/** Nivel según los documentos aprobados. Va por pasos: sin uno de N2, un N3 no cuenta. */
export function nivelDe(documentos: { tipo: string }[]): NivelEvidencia {
  const tiene = (n: NivelEvidencia) => documentos.some(d => TIPOS[d.tipo]?.nivel === n)
  return !tiene('N2') ? 'N1' : tiene('N3') ? 'N3' : 'N2'
}

/** Nivel que ya aprobó TunayWasi. Estos campos del lote solo los escribe el admin. */
export const nivelDelLote = (p: { evidenciaNivel?: string; evidenciaStatus?: string }): NivelEvidencia =>
  p.evidenciaStatus === 'APPROVED' && (p.evidenciaNivel === 'N2' || p.evidenciaNivel === 'N3') ? p.evidenciaNivel : 'N1'

export const siguienteNivel = (n: NivelEvidencia): NivelEvidencia | null => n === 'N1' ? 'N2' : n === 'N2' ? 'N3' : null

/** Qué puede hacer el caficultor ahora: subir para un nivel, esperar o nada. */
export function pasoActual(p: { status: string; evidenciaNivel?: string; evidenciaStatus?: string }, evidencias: { estado: string }[]):
  { sube: NivelEvidencia } | { espera: 'documento' | 'lote' } | { completo: true } {
  if (evidencias.some(e => e.estado === 'PENDING_REVIEW' || e.estado === 'DISPUTED')) return { espera: 'documento' }
  const sube = siguienteNivel(nivelDelLote(p))
  if (!sube) return { completo: true }
  return ['activo', 'pausado', 'agotado'].includes(p.status) ? { sube } : { espera: 'lote' }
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

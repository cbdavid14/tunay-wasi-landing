// Comisión de TunayWasi leída de Firestore (configurations/comision), igual que la app Android.
// Decisión del 2026-12-14: la comisión es configurable y nunca fija en el código.
// Sin documento, sin red o con un valor inválido se usa ONE_CONFIG.COMISION_PORCENTAJE (0% en beta).
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../shared/firebase'
import { ONE_CONFIG } from './config'

const VIGENCIA_MS = 5 * 60 * 1000
let cache: { pct: number; leidoEn: number } | null = null

/** Valida el porcentaje leído: número entre 0 y 100; cualquier otra cosa usa el valor por defecto. */
export function porcentajeValido(valor: unknown): number {
  return typeof valor === 'number' && Number.isFinite(valor) && valor >= 0 && valor <= 100
    ? valor
    : ONE_CONFIG.COMISION_PORCENTAJE
}

/** Porcentaje vigente de comisión. Se guarda 5 minutos para no leer Firestore en cada cálculo. */
export async function obtenerComisionPct(): Promise<number> {
  if (cache && Date.now() - cache.leidoEn < VIGENCIA_MS) return cache.pct
  let pct: number = ONE_CONFIG.COMISION_PORCENTAJE
  try {
    const snap = await getDoc(doc(db, 'configurations', 'comision'))
    if (snap.exists()) pct = porcentajeValido(snap.data()?.porcentaje)
  } catch {
    // Sin red o sin permiso: queda el valor por defecto.
  }
  cache = { pct, leidoEn: Date.now() }
  return pct
}

/** Solo para pruebas. */
export function _limpiarCacheComision(): void { cache = null }

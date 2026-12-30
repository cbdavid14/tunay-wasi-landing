// Comisión y reparto leídos de Firestore (configurations/comisiones). Las cuentas están en reparto.ts.
// Decisión del 2026-12-14: la comisión es configurable y nunca fija en el código.
// Sin documento, sin red o con un valor inválido se usa ONE_CONFIG.COMISION_PORCENTAJE (0% en beta).
import { doc, getDoc } from 'firebase/firestore'
import { db } from '../shared/firebase'
import { ONE_CONFIG } from './config'
import { comisionCobradaPct, leerReparto, type Reparto } from './reparto'

const VIGENCIA_MS = 5 * 60 * 1000
let cache: { datos: unknown; leidoEn: number } | null = null

/** Se guarda 5 minutos para no leer Firestore en cada cálculo. */
async function leerComisiones(): Promise<unknown> {
  if (cache && Date.now() - cache.leidoEn < VIGENCIA_MS) return cache.datos
  let datos: unknown = null
  try {
    datos = (await getDoc(doc(db, 'configurations', 'comisiones'))).data() ?? null
  } catch {
    // Sin red o sin permiso: queda el valor por defecto.
  }
  cache = { datos, leidoEn: Date.now() }
  return datos
}

/** Porcentaje que se descuenta en cada cobro (incluye el IGV de la comisión). */
export async function obtenerComisionPct(): Promise<number> {
  return comisionCobradaPct(await leerComisiones()) ?? ONE_CONFIG.COMISION_PORCENTAJE
}

export async function obtenerReparto(): Promise<Reparto> {
  return leerReparto(await leerComisiones())
}

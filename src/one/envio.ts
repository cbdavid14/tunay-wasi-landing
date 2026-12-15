/**
 * Costo de envío por caficultor según sus reglas (SHP-03, business-rules §10).
 * - Agencia: gratis si activó envío gratis a agencia y el pedido llega a sus kg; si no, su tarifa
 *   fija de agencia (si la configuró).
 * - Domicilio: gratis si activó envío gratis a domicilio y el pedido llega a sus kg; si no, su
 *   tarifa fija de domicilio.
 * - Sin regla aplicable: "Costo de flete a coordinar con el caficultor" (no se cobra en el checkout).
 * Lo usan el checkout (para mostrar y cobrar) y el admin (revisarMontosPedido) para comprobarlo.
 */
import type { LogisticaCaficultorONE } from './types'

export type ModoEnvio = 'agencia' | 'domicilio'

export interface EnvioCalculado {
  estado: 'gratis' | 'tarifa' | 'coordinar'
  costoCents: number
  /** kg desde los que el envío es gratis con esta modalidad, si el caficultor lo activó */
  gratisDesdeKg?: number
}

const KG_POR_PRESENTACION: Record<string, number> = {
  '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60,
}

export function kgDePresentacion(presentacion: string, qty: number): number {
  return (KG_POR_PRESENTACION[presentacion] ?? 1) * qty
}

const aCents = (soles: number | undefined) =>
  typeof soles === 'number' && Number.isFinite(soles) && soles > 0 ? Math.round(soles * 100) : 0

export function calcularEnvio(log: LogisticaCaficultorONE | null | undefined, modo: ModoEnvio, kg: number): EnvioCalculado {
  if (!log) return { estado: 'coordinar', costoCents: 0 }
  const gratisActivo = modo === 'agencia' ? log.gratisAgenciaActivo : log.gratisDomicilioActivo
  const gratisKg = modo === 'agencia' ? log.gratisAgenciaKg : log.gratisDomicilioKg
  const tarifaCents = aCents(modo === 'agencia' ? log.tarifaFijaAgenciaSoles : log.tarifaFijaDomicilioSoles)
  const gratisDesdeKg = gratisActivo && typeof gratisKg === 'number' && gratisKg >= 0 ? gratisKg : undefined
  // Pequeño margen por sumar fracciones de kg (0.25 × 8 = 2)
  if (gratisDesdeKg !== undefined && kg + 1e-9 >= gratisDesdeKg) return { estado: 'gratis', costoCents: 0, gratisDesdeKg }
  if (tarifaCents > 0) return { estado: 'tarifa', costoCents: tarifaCents, gratisDesdeKg }
  return { estado: 'coordinar', costoCents: 0, gratisDesdeKg }
}

/** Soles sin ".00" cuando es entero (S/ 25, S/ 12.50). */
export function solesEnvio(cents: number): string {
  return `S/ ${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`
}

/** Texto corto del costo para el resumen del checkout. */
export function textoEnvio(e: EnvioCalculado): string {
  if (e.estado === 'gratis') return 'Gratis ✓'
  if (e.estado === 'tarifa') return solesEnvio(e.costoCents)
  return 'A coordinar con el productor'
}

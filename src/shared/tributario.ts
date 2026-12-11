/**
 * Utilidad tributaria TunayWasi — TRIB-02, TRIB-03, TRIB-05
 *
 * Reglas SUNAT aplicables en Fase 1 (sin integración XML/UBL):
 *   TRIB-02  Detracción SPOT 10% sobre café verde (TYPE_A) cuando total > S/700
 *   TRIB-05  Café verde (TYPE_A) está exento de IGV (0%); tostado/molido lleva 18% incluido
 *
 * "TYPE_A" = tipoCafe en {'verde', 'verde_grano', 'cafe_verde'}
 * "TYPE_B/C" = cualquier otro valor (tostado, tostado_grano, tostado_molido, molido)
 */

import type { TipoCafeONE } from '@/one/types'

/** TRIB-05: umbral de IGV — solo TYPE_B/C tienen 18% incluido */
export const IGV_RATE = 0.18

/** TRIB-02: umbral para activar detracción SPOT (S/700 = 70 000 centavos) */
export const DETRACCION_UMBRAL_CENTS = 70_000

/** TRIB-02: tasa de detracción SPOT para café verde */
export const DETRACCION_TASA = 0.10

/** Tipos de café que se consideran TYPE_A (café verde sin tostar) */
const TIPOS_CAFE_VERDE = new Set<TipoCafeONE>(['verde', 'verde_grano', 'cafe_verde'])

export function esCafeVerde(tipoCafe: TipoCafeONE | undefined): boolean {
  return tipoCafe !== undefined && TIPOS_CAFE_VERDE.has(tipoCafe)
}

export interface ItemTributario {
  subtotalCents: number
  tipoCafe?: TipoCafeONE
}

export interface ResultadoTributario {
  /** TRIB-05: IGV contenido en items TYPE_B/C (18% incluido sobre esos subtotales) */
  igvIncluidoCents: number
  /** TRIB-05: subtotal de items TYPE_A (café verde, 0% IGV) */
  subtotalVereCents: number
  /** TRIB-05: subtotal de items TYPE_B/C (con IGV incluido) */
  subtotalTostadoCents: number
  /** TRIB-02: si aplica detracción (hay items TYPE_A y totalCents > umbral) */
  aplicaDetraccion: boolean
  /** TRIB-02: monto de detracción a depositar (10% sobre subtotal verde), 0 si no aplica */
  detraccionCents: number
}

/**
 * Calcula los valores tributarios para un conjunto de ítems de pedido.
 * @param items  — lista de ítems con subtotalCents y tipoCafe
 * @param totalCents — total del pedido (subtotal + delivery) para evaluar umbral TRIB-02
 */
export function calcularTributario(
  items: ItemTributario[],
  totalCents: number,
): ResultadoTributario {
  let subtotalVereCents = 0
  let subtotalTostadoCents = 0

  for (const item of items) {
    if (esCafeVerde(item.tipoCafe)) {
      subtotalVereCents += item.subtotalCents
    } else {
      subtotalTostadoCents += item.subtotalCents
    }
  }

  // TRIB-05: IGV está incluido en el precio de TYPE_B/C → extraer el componente
  const igvIncluidoCents = Math.round(
    subtotalTostadoCents - subtotalTostadoCents / (1 + IGV_RATE),
  )

  // TRIB-02: aplica si hay café verde Y el total del pedido supera S/700
  const aplicaDetraccion =
    subtotalVereCents > 0 && totalCents > DETRACCION_UMBRAL_CENTS
  const detraccionCents = aplicaDetraccion
    ? Math.round(subtotalVereCents * DETRACCION_TASA)
    : 0

  return {
    igvIncluidoCents,
    subtotalVereCents,
    subtotalTostadoCents,
    aplicaDetraccion,
    detraccionCents,
  }
}

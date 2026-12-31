import { estaAbierta } from '../../../negociacion'
import { debePagar } from '../../../muestras'
import { pesosVerde } from '../../../pesos'
import type { CotizacionONE, Muestra, PedidoONE, ProductoONE } from '../../../types'

/**
 * Resumen del dashboard B2B: compras y negociaciones van separadas.
 * Una oferta aceptada pasa a ser un pedido por pagar; solo lo pagado suma en "Compras confirmadas".
 */
export interface ResumenNegocio {
  compradoCents: number
  pagados: number
  porPagar: number
  porPagarCents: number
  porDespachar: number
  enCamino: number
  entregados: number
  negociaciones: CotizacionONE[]
  enTratoCents: number
  muestrasEnCamino: number
  muestrasPorPagar: number
}

/** Se puede pagar ya: ni pagado, ni en verificación, ni a la espera de que se valide la empresa (B2B-06). */
export function puedePagar(p: PedidoONE): boolean {
  return p.pagoStatus === 'pendiente' && !p.cancelado
    && p.validacionB2b !== 'PENDIENTE_VALIDACION' && p.validacionB2b !== 'RECHAZADA'
}

export function esNegociacionActiva(c: CotizacionONE): boolean {
  return estaAbierta(c)
}

/** Valor de la última ronda. */
export function totalNegociacionCents(c: CotizacionONE): number {
  const ronda = c.rondas[c.rondas.length - 1]
  return ronda ? Math.round(ronda.precioOfertadoCents * ronda.kgSolicitados) : 0
}

const sumar = (pedidos: PedidoONE[]) => pedidos.reduce((t, p) => t + (p.totalCents ?? 0), 0)

export function resumirNegocio(pedidos: PedidoONE[], cotizaciones: CotizacionONE[], muestras: Muestra[]): ResumenNegocio {
  const pagados = pedidos.filter(p => !p.cancelado && p.pagoStatus === 'verificado')
  const porPagar = pedidos.filter(puedePagar)
  const negociaciones = cotizaciones.filter(esNegociacionActiva)
  return {
    compradoCents: sumar(pagados),
    pagados: pagados.length,
    porPagar: porPagar.length,
    porPagarCents: sumar(porPagar),
    porDespachar: pagados.filter(p => p.logisticaStatus === 'preparando').length,
    enCamino: pagados.filter(p => p.logisticaStatus === 'en_agencia').length,
    entregados: pagados.filter(p => p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok').length,
    negociaciones,
    enTratoCents: negociaciones.reduce((t, c) => t + totalNegociacionCents(c), 0),
    muestrasEnCamino: muestras.filter(m => m.estado === 'despachada').length,
    muestrasPorPagar: muestras.filter(debePagar).length,
  }
}

export function estadoPedido(p: PedidoONE): { label: string; color: string } {
  if (p.cancelado) return { label: '✕ Cancelado', color: '#c95a4b' }
  if (p.logisticaStatus === 'en_disputa') return { label: '⚠️ En disputa', color: '#c95a4b' }
  if (p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok') return { label: '✅ Entregado', color: '#25a855' }
  if (p.logisticaStatus === 'en_agencia') return { label: '🚚 En tránsito', color: '#7090c0' }
  if (p.pagoStatus === 'verificado') return { label: '⏳ Por despachar', color: '#c9a060' }
  if (p.pagoStatus === 'voucher_subido') return { label: '🔎 Verificando pago', color: '#c9a060' }
  if (p.pagoStatus === 'rechazado') return { label: '✕ Pago rechazado', color: '#c95a4b' }
  if (p.validacionB2b === 'PENDIENTE_VALIDACION') return { label: '🏢 Validando empresa', color: '#c9a060' }
  if (p.validacionB2b === 'RECHAZADA') return { label: '✕ Empresa no validada', color: '#c95a4b' }
  return { label: '💳 Por pagar', color: 'var(--tw-terra)' }
}

export function kgLibres(p: ProductoONE): number {
  return (p.kgDisponibles ?? 0) - (p.kgReservados ?? 0)
}

/** Cómo guardan "café verde" la web (cafe_verde) y la app Android (verde, verde_grano). */
const TIPOS_VERDE: string[] = ['verde', 'verde_grano', 'cafe_verde']
export const esVerde = (p: ProductoONE) => TIPOS_VERDE.includes(p.tipoCafe ?? '')

/** Volumen mínimo del café verde (PR-05); si el lote no lo define, el menor de los pesos en que se vende. */
export function kgMinimo(p: ProductoONE): number | null {
  return esVerde(p) ? p.kgMinPedido || p.pedidoMin || pesosVerde(p)[0] : null
}

/** Lote por el que se puede ofertar ahora. PR-04: solo se negocia café verde. */
export const esNegociable = (p: ProductoONE) =>
  p.pricingMode === 'NEGOTIABLE' && esVerde(p) && p.status === 'activo' && kgLibres(p) >= (kgMinimo(p) ?? 1)

/** Umbrales de los motivos de BUS-04. */
const STOCK_LIMITADO_KG = 500
const NUEVO_DIAS = 14
const NUEVO_CREADO_DIAS = 30

export type MotivoDestacado = 'stock_limitado' | 'nuevo'
export interface LoteDestacado { lote: ProductoONE; motivo: MotivoDestacado | null }

function dentroDe(iso: string | undefined, dias: number, ahora: number): boolean {
  const t = new Date(iso ?? '').getTime()
  return !isNaN(t) && t <= ahora && ahora - t <= dias * 86_400_000
}

const pesoMayorista = (p: ProductoONE) => (p.pricingMode === 'NEGOTIABLE' ? 2 : 0) + (esVerde(p) ? 1 : 0)

/** Motivos en orden de prioridad. Pendientes de datos en el servidor: calidad-precio y más vendido. */
const MOTIVOS: { id: MotivoDestacado; cumple: (p: ProductoONE, ahora: number) => boolean; orden: (a: ProductoONE, b: ProductoONE) => number }[] = [
  { id: 'stock_limitado', cumple: p => kgLibres(p) <= STOCK_LIMITADO_KG, orden: (a, b) => kgLibres(a) - kgLibres(b) },
  {
    id: 'nuevo',
    // Una re-revisión renueva revisadoAt: sin mirar createdAt, un lote antiguo editado volvería a salir como nuevo.
    cumple: (p, ahora) => dentroDe(p.revisadoAt, NUEVO_DIAS, ahora) && dentroDe(p.createdAt, NUEVO_CREADO_DIAS, ahora),
    orden: (a, b) => (b.revisadoAt ?? '').localeCompare(a.revisadoAt ?? ''),
  },
]

/** BUS-04: hasta 2 lotes aptos para compra mayorista, con motivos distintos cuando se puede. */
export function lotesDestacados(productos: ProductoONE[], ahora = Date.now()): LoteDestacado[] {
  const aptos = productos.filter(p =>
    p.status === 'activo' && kgLibres(p) > 0 && kgLibres(p) >= (kgMinimo(p) ?? 0) && !p.id.startsWith('kit-'))
  const elegidos: LoteDestacado[] = []
  const elegir = (motivo: MotivoDestacado | null, candidatos: ProductoONE[], orden: (a: ProductoONE, b: ProductoONE) => number) => {
    const lote = candidatos
      .filter(p => !elegidos.some(e => e.lote.id === p.id))
      .sort((a, b) => pesoMayorista(b) - pesoMayorista(a) || orden(a, b))[0]
    if (lote && elegidos.length < 2) elegidos.push({ lote, motivo })
  }
  // Primera vuelta: un lote por motivo. Segunda: repite motivo si falta. Al final, sin motivo y por mayor stock.
  for (let vuelta = 0; vuelta < 2; vuelta++) {
    for (const m of MOTIVOS) elegir(m.id, aptos.filter(p => m.cumple(p, ahora)), m.orden)
  }
  for (let i = 0; i < 2; i++) elegir(null, aptos, (a, b) => kgLibres(b) - kgLibres(a))
  return elegidos
}

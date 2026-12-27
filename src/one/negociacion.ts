/**
 * Negociación B2B: cálculos y textos de una oferta (business-rules §10d, OFR-01 a OFR-06).
 * Una ronda lleva todas las condiciones del trato: cantidad, precio, entrega y su costo, despacho y pago.
 * Mockup: tunay-wasi-docs/static/mockups/screens/negocio-ofertas.html (_negociaciones.js)
 */
import { calcularSeguroCarga } from './config'
import { calcularEnvio, type EnvioCalculado, type ModoEnvio } from './envio'
import type { CotizacionONE, EnvioRonda, LogisticaCaficultorONE, MetodoPagoTrato, RondaCotizacion } from './types'

export const MAX_RONDAS = 3          // OFR-01
export const HORAS_RESPUESTA = 48    // OFR-02
export const HORAS_URGENTE = 6       // OFR-03
export const HORAS_PAGO = 72         // ORD-03

/** Lo que se negocia en una ronda, sin quién la hizo ni cuándo. */
export type Condiciones = Omit<RondaCotizacion, 'ronda' | 'autorRol' | 'createdAt'>

const HORA_MS = 3_600_000

export const soles = (cents: number) =>
  `S/ ${(cents / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

export const PLAZOS_DESPACHO = [3, 5, 7, 10].map(d => `Hasta ${d} días hábiles tras el pago`)

export const ultimaRonda = (c: CotizacionONE): RondaCotizacion => c.rondas[c.rondas.length - 1]

/** Horas que faltan (redondeadas hacia arriba); 0 si ya pasó, null si no hay plazo. */
export function horasRestantes(iso: string | null | undefined, ahora = Date.now()): number | null {
  const t = iso ? new Date(iso).getTime() : NaN
  return Number.isNaN(t) ? null : Math.max(0, Math.ceil((t - ahora) / HORA_MS))
}

const EN_CURSO: CotizacionONE['estado'][] = ['ENVIADA', 'RESPONDIDA', 'CONTRAOFERTA']

/** OFR-02: el plazo venció sin respuesta, aunque el documento aún no lo diga. */
export function estaVencida(c: CotizacionONE, ahora = Date.now()): boolean {
  return c.estado === 'EXPIRADA' || (EN_CURSO.includes(c.estado) && horasRestantes(c.expiraAt, ahora) === 0)
}
export const estaAbierta = (c: CotizacionONE) => EN_CURSO.includes(c.estado) && !estaVencida(c)
/** Le toca responder al negocio. */
export const meToca = (c: CotizacionONE) => estaAbierta(c) && ultimaRonda(c)?.autorRol === 'seller'

// ─── Montos ──────────────────────────────────────────────────────────────────
type Montos = Pick<Condiciones, 'kgSolicitados' | 'precioOfertadoCents' | 'envio'>
export const cafeCents = (r: Montos) => Math.round(r.precioOfertadoCents * r.kgSolicitados)
export const seguroCents = (r: Montos) => calcularSeguroCarga(cafeCents(r), true)
export const envioCents = (r: Montos) => r.envio?.costoCents ?? 0
export const totalCents = (r: Montos) => cafeCents(r) + seguroCents(r) + envioCents(r)

// ─── Envío ───────────────────────────────────────────────────────────────────
/** El envío gratis por kg aplica solo a precio de lista: con descuento se cobra la tarifa del caficultor. */
export function envioTrato(log: LogisticaCaficultorONE | null | undefined, modo: ModoEnvio, kg: number, conDescuento: boolean): EnvioCalculado {
  return calcularEnvio(log && conDescuento ? { ...log, gratisAgenciaActivo: false, gratisDomicilioActivo: false } : log, modo, kg)
}

export type Entrega = Pick<EnvioRonda, 'modo' | 'agenciaId' | 'agenciaNombre' | 'direccion'>

export function mismaEntrega(a: Entrega, b: Entrega): boolean {
  return a.modo === b.modo && (a.modo === 'agencia' ? a.agenciaId === b.agenciaId : a.direccion === b.direccion)
}

/** Pone el costo que le toca a la entrega. El ajuste del caficultor se conserva si no cambian la entrega ni los kg. */
export function ponerEnvio(
  entrega: Entrega, log: LogisticaCaficultorONE | null | undefined,
  kg: number, precioCents: number, listaCents: number, previa?: RondaCotizacion,
): EnvioRonda {
  if (previa?.envio?.ajustado && previa.kgSolicitados === kg && mismaEntrega(previa.envio, entrega)) return previa.envio
  const e = envioTrato(log, entrega.modo, kg, precioCents < listaCents)
  return {
    modo: entrega.modo,
    ...(entrega.modo === 'agencia'
      ? { agenciaId: entrega.agenciaId ?? '', agenciaNombre: entrega.agenciaNombre ?? '' }
      : { direccion: entrega.direccion ?? '' }),
    costoCents: e.costoCents,
    estado: e.estado,
  }
}

export function agenciasDe(log: LogisticaCaficultorONE | null | undefined): { id: string; nombre: string }[] {
  return Object.entries(log?.agenciasActivas ?? {})
    .filter(([, activa]) => activa)
    .map(([id]) => ({ id, nombre: log?.agenciasMap?.[id] ?? id }))
}

// ─── Textos ──────────────────────────────────────────────────────────────────
const METODO: Record<MetodoPagoTrato, string> = {
  transferencia: 'Transferencia bancaria', culqi: 'Tarjeta / Yape / Billeteras', yape: 'Yape',
}
export const metodoTxt = (m: MetodoPagoTrato | undefined) => METODO[m ?? 'transferencia']

export function costoTxt(e: { estado: EnvioCalculado['estado']; costoCents: number }): string {
  return e.estado === 'gratis' ? 'Gratis' : e.estado === 'tarifa' ? soles(e.costoCents) : 'A coordinar'
}
export function envioTxt(e: EnvioRonda | undefined): string {
  if (!e) return 'A coordinar'
  if (e.ajustado) return e.costoCents === 0 ? 'Gratis, lo incluye el caficultor' : `${soles(e.costoCents)}, ajustado por el caficultor`
  return costoTxt(e)
}
export function entregaTxt(e: Entrega | undefined): string {
  if (!e) return 'Por coordinar con el caficultor'
  return e.modo === 'agencia' ? `Retiro en agencia ${e.agenciaNombre || e.agenciaId || ''}`.trim() : `Entrega en ${e.direccion || 'domicilio'}`
}

const FILAS: [string, (r: Condiciones) => string][] = [
  ['Precio por kg', r => soles(r.precioOfertadoCents)],
  ['Cantidad', r => `${r.kgSolicitados} kg`],
  ['Entrega', r => entregaTxt(r.envio)],
  ['Costo de envío', r => envioTxt(r.envio)],
  ['Despacho', r => r.plazoEntrega || 'Por coordinar'],
  ['Método de pago', r => metodoTxt(r.metodoPago)],
]
export interface FilaTrato { label: string; valor: string; antes?: string }

/** Todas las condiciones; `antes` viene solo en las que cambiaron frente a la ronda previa. */
export function filasTrato(r: Condiciones, previa?: Condiciones): FilaTrato[] {
  return FILAS.map(([label, f]) => {
    const valor = f(r)
    const antes = previa && f(previa)
    return { label, valor, ...(antes !== undefined && antes !== valor ? { antes } : {}) }
  })
}
export const cambiosTrato = (r: Condiciones, previa?: Condiciones) => filasTrato(r, previa).filter(f => f.antes !== undefined)

export function contraListaTxt(precioCents: number, listaCents: number): string {
  if (!listaCents) return ''
  const d = precioCents - listaCents
  if (d === 0) return 'Igual al precio de lista'
  return `${soles(Math.abs(d))} ${d < 0 ? 'menos' : 'más'} por kg que la lista (${d < 0 ? '−' : '+'}${Math.abs(d / listaCents * 100).toFixed(1)} %)`
}

/** Motivo por el que la oferta no se puede enviar, o '' si es válida. */
export function errorOferta(
  o: Condiciones, limites: { listaCents: number; disponibleKg: number | null; minimoKg: number }, previa?: RondaCotizacion,
): string {
  const { listaCents, disponibleKg, minimoKg } = limites
  if (disponibleKg !== null && disponibleKg < minimoKg) return 'Este lote ya no tiene stock suficiente.'
  if (!(o.kgSolicitados >= minimoKg)) return `La cantidad mínima es ${minimoKg} kg.`
  if (disponibleKg !== null && o.kgSolicitados > disponibleKg) return `Solo hay ${disponibleKg} kg disponibles.`
  if (!(o.precioOfertadoCents > 0)) return 'Escribe el precio por kg.'
  if (listaCents && o.precioOfertadoCents > listaCents) return `El precio supera el de lista (${soles(listaCents)}).`
  if (o.envio?.modo === 'agencia' && !o.envio.agenciaId) return 'Elige la agencia de retiro.'
  if (o.envio?.modo === 'domicilio' && !o.envio.direccion?.trim()) return 'Elige la dirección de entrega.'
  if (previa && !cambiosTrato(o, previa).length) return 'Cambia al menos una condición para contraofertar.'
  return ''
}

/** Código corto para mostrar; el id real es el del documento. */
export const codigoOferta = (id: string) => `OF-${id.slice(-6).toUpperCase()}`

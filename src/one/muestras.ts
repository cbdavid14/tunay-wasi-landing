/**
 * Muestras B2B: estados, reglas y textos (business-rules §10c, MUE-01 a MUE-09).
 * Recorrido: pendiente → por_pagar → preparando → despachada → recibida → catada → ofertada.
 * Finales: ofertada, descartada, declinada (caficultor) y cancelada (negocio).
 * Mockup: tunay-wasi-docs/static/mockups/screens/_muestras.js
 */
import type { Entrega } from './negociacion'
import { calcularEnvio, kgVerde, sinGratis, type CotizacionFlete, type EnvioCalculado, type ModoEnvio } from './envio'
import type { CotizacionONE, EstadoMuestra, LogisticaCaficultorONE, Muestra, ProductoONE } from './types'

export const MAX_ACTIVAS = 2             // MUE-02
export const HORAS_RESPUESTA_MUESTRA = 48
export const DIAS_CATA = 15              // MUE-05
export const MAX_SABORES = 6
export const COURIERS = ['Olva Courier', 'Shalom', 'Cruz del Sur Cargo', 'Entrega directa']
export const MOTIVOS_DECLINAR = ['Ya comprometí ese café', 'No puedo enviar a ese destino', 'No tengo muestras listas']
export const AVISO_MAX = 'Ya tienes 2 muestras activas. Espera a catar o descartar una antes de solicitar otra.'
export const FALTA_CATA = 'Cata tu muestra de este lote antes de hacer una oferta.'

const DIA_MS = 86_400_000
const FIN: EstadoMuestra[] = ['ofertada', 'descartada', 'declinada', 'cancelada']

// ─── Lectura ─────────────────────────────────────────────────────────────────
/** Nombres anteriores de los estados (iter.26). Los documentos viejos se leen, no se migran. */
const ANTERIORES: Record<string, EstadoMuestra> = {
  solicitada: 'pendiente', enviada: 'despachada', en_camino: 'despachada', entregada: 'recibida',
  evaluada: 'catada', rechazada: 'declinada', expirada: 'declinada',
}
const ESTADOS: EstadoMuestra[] = ['pendiente', 'por_pagar', 'preparando', 'despachada', 'recibida', 'catada', ...FIN]

export function normalizarEstado(estado: unknown, ofertaId?: string): EstadoMuestra {
  const e = String(estado ?? '').toLowerCase()
  if (e === 'evaluada' && ofertaId) return 'ofertada'
  return ANTERIORES[e] ?? (ESTADOS.includes(e as EstadoMuestra) ? e as EstadoMuestra : 'pendiente')
}

/** Fecha guardada como ISO (web) o en milisegundos (versiones anteriores de Android). */
function iso(v: unknown): string | undefined {
  if (typeof v === 'string' && v) return v
  return typeof v === 'number' && v > 0 ? new Date(v).toISOString() : undefined
}

export function leerMuestra(id: string, d: Record<string, unknown>): Muestra {
  const m = d as unknown as Muestra & { tamanioGramos?: number; empresaId?: string; guiaEnvio?: { agencia?: string; tracking?: string }; fechaEnviada?: unknown; fechaEvaluada?: unknown; fechaExpirada?: unknown }
  const estado = normalizarEstado(m.estado, m.ofertaId)
  const solicitud = iso(m.fechaSolicitud) ?? iso(m.createdAt) ?? ''
  return {
    ...m,
    id,
    estado,
    buyerId: m.buyerId || m.empresaId || '',
    pesoGramos: m.pesoGramos ?? m.tamanioGramos ?? 200,
    costoMuestraCents: m.costoMuestraCents ?? 0,
    totalCents: m.totalCents ?? 0,
    agenciaEnvio: m.agenciaEnvio || m.guiaEnvio?.agencia,
    codigoTracking: m.codigoTracking || m.guiaEnvio?.tracking,
    fechaSolicitud: solicitud,
    fechaPreparando: iso(m.fechaPreparando),
    fechaDespachada: iso(m.fechaDespachada) ?? iso(m.fechaEnviada),
    fechaRecibida: iso(m.fechaRecibida),
    fechaCatada: iso(m.fechaCatada) ?? iso(m.fechaEvaluada),
    fechaCierre: iso(m.fechaCierre) ?? iso(m.fechaExpirada) ?? (FIN.includes(estado) ? iso(m.updatedAt) : undefined),
    createdAt: iso(m.createdAt) ?? solicitud,
    updatedAt: iso(m.updatedAt) ?? solicitud,
  }
}

// ─── Reglas ──────────────────────────────────────────────────────────────────
export const estaActiva = (m: Muestra) => !FIN.includes(m.estado)
export const cuposUsados = (ms: Muestra[]) => ms.filter(estaActiva).length
export const activaDelLote = (ms: Muestra[], loteId: string) => ms.find(m => m.loteId === loteId && estaActiva(m))

/** MUE-08: muestra activa del lote que aún no se cata; con ella no se puede ofertar. */
export function faltaCata(ms: Muestra[], loteId: string): Muestra | undefined {
  const m = activaDelLote(ms, loteId)
  return m && m.estado !== 'catada' ? m : undefined
}

/** Muestra de la que nace una oferta nueva por el lote: la catada o, si ya se ofertó por ella, esa misma. */
export function muestraParaOfertar(ms: Muestra[], loteId: string): Muestra | undefined {
  const de = (e: EstadoMuestra) => ms.filter(m => m.loteId === loteId && m.estado === e)
    .sort((a, b) => (b.fechaCatada ?? '').localeCompare(a.fechaCatada ?? ''))[0]
  return de('catada') ?? de('ofertada')
}

export const ofertasDe = (m: Muestra, cs: CotizacionONE[]) => cs.filter(c => c.muestraId === m.id || c.id === m.ofertaId)

/** Comprobante o cargo ya enviado: el pago está en revisión y la muestra ya no se puede cancelar. */
export const pagoEnRevision = (m: Muestra) => m.estado === 'por_pagar' && m.pagoStatus === 'voucher_subido'
/** Le toca pagar al negocio. */
export const debePagar = (m: Muestra) => m.estado === 'por_pagar' && !pagoEnRevision(m)
export const puedeCancelar = (m: Muestra) => m.estado === 'pendiente' || debePagar(m)

/** MUE-05: último día para catar o descartar. */
export const limiteCata = (m: Muestra) => new Date(new Date(m.fechaRecibida || m.updatedAt).getTime() + DIAS_CATA * DIA_MS)
export const diasParaCatar = (m: Muestra, ahora = Date.now()) => Math.max(0, Math.ceil((limiteCata(m).getTime() - ahora) / DIA_MS))
export const diasTxt = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

// ─── Lote ────────────────────────────────────────────────────────────────────
export interface ConfigMuestra { pesoGramos: number; costoCents: number; stock: number }

/** MUE-03: lo que el caficultor configuró en su lote, o null si no ofrece muestras. */
export function configMuestra(p: ProductoONE | undefined | null): ConfigMuestra | null {
  const m = p?.muestras
  if (!m?.on || p?.status !== 'activo') return null
  const pesoGramos = parseInt(String(m.peso ?? ''), 10)
  if (![200, 300, 500].includes(pesoGramos)) return null
  const precio = Number(m.precio)
  return {
    pesoGramos,
    costoCents: m.costo === 'pagada' && precio > 0 ? Math.round(precio * 100) : 0,
    stock: Math.max(0, Math.floor(Number(m.stock) || 0)),
  }
}

/** Motivo por el que no se puede pedir la muestra, o ''. */
export function errorSolicitud(p: ProductoONE | undefined, ms: Muestra[], usuarioId: string): string {
  const c = configMuestra(p)
  if (!p || !c) return 'El caficultor no ofrece muestras de este lote.'
  if (p.caficultorId === usuarioId) return 'Este lote es tuyo.'
  if (activaDelLote(ms, p.id)) return 'Ya tienes una muestra activa de este lote.'
  if (c.stock <= 0) return 'No quedan muestras de este lote.'
  if (cuposUsados(ms) >= MAX_ACTIVAS) return AVISO_MAX
  return ''
}

/**
 * MUE-04: la muestra paga el envío como cualquier pedido pequeño: el precio real de la agencia, o al recoger si esa
 * agencia no lo tiene en línea. No aplica el envío gratis ni una tarifa fija de antes (lo comprueban las reglas de Firestore).
 */
export function envioMuestra(log: LogisticaCaficultorONE | null | undefined, modo: ModoEnvio, gramos: number, cot: CotizacionFlete | null | undefined, agenciaId?: string): EnvioCalculado {
  const limpio = sinGratis(log)
  return calcularEnvio(limpio && { ...limpio, tarifaFijaAgenciaSoles: 0, tarifaFijaDomicilioSoles: 0, agenciasPermiteDomicilio: {} }, modo, kgVerde(gramos / 1000), cot, agenciaId)
}
export const entregaCompleta = (e: Entrega) => e.modo === 'agencia' ? !!e.agenciaId : !!e.direccion?.trim()

// ─── Textos ──────────────────────────────────────────────────────────────────
export type RolMuestra = 'neg' | 'caf'
export type ClaseMuestra = 'espera' | 'toca' | 'pagar' | 'ok' | 'mal' | 'fin'

const ETIQUETAS: Record<EstadoMuestra, Record<RolMuestra, [string, ClaseMuestra]>> = {
  pendiente: { neg: ['Esperando al caficultor', 'espera'], caf: ['Por responder', 'toca'] },
  por_pagar: { neg: ['Por pagar', 'pagar'], caf: ['Esperando el pago', 'espera'] },
  preparando: { neg: ['En preparación', 'espera'], caf: ['Pagada, por enviar', 'toca'] },
  despachada: { neg: ['En camino', 'espera'], caf: ['En camino', 'espera'] },
  recibida: { neg: ['Recibida, por catar', 'toca'], caf: ['Recibida por el negocio', 'espera'] },
  catada: { neg: ['Catada', 'toca'], caf: ['Catada por el negocio', 'espera'] },
  ofertada: { neg: ['Oferta enviada', 'ok'], caf: ['Te hicieron una oferta', 'ok'] },
  descartada: { neg: ['Descartada', 'fin'], caf: ['Cerrada sin oferta', 'fin'] },
  declinada: { neg: ['Declinada por el caficultor', 'mal'], caf: ['La declinaste', 'mal'] },
  cancelada: { neg: ['Cancelada', 'fin'], caf: ['Cancelada por el negocio', 'fin'] },
}
export function etiquetaMuestra(m: Muestra, rol: RolMuestra): { label: string; clase: ClaseMuestra } {
  if (m.motivoDeclinacion === SIN_RESPUESTA && m.estado === 'declinada') return { label: 'Venció sin respuesta', clase: 'mal' }
  if (rol === 'neg' && pagoEnRevision(m)) return { label: 'Verificando tu pago', clase: 'espera' }
  const [label, clase] = ETIQUETAS[m.estado][rol]
  return { label, clase }
}
/** Motivo que escribe el job cuando el caficultor no responde en 48 h (jobs/pedidos). */
export const SIN_RESPUESTA = 'Sin respuesta en 48 h'

export type FiltroMuestra = { id: string; label: string; estados?: EstadoMuestra[] }
export const FILTROS: Record<RolMuestra, FiltroMuestra[]> = {
  neg: [
    { id: 'todas', label: 'Todas' }, { id: 'esperando', label: 'Esperando al caficultor', estados: ['pendiente'] },
    { id: 'pagar', label: 'Por pagar', estados: ['por_pagar'] }, { id: 'preparacion', label: 'En preparación', estados: ['preparando'] },
    { id: 'camino', label: 'En camino', estados: ['despachada'] }, { id: 'catar', label: 'Por catar', estados: ['recibida'] },
    { id: 'catadas', label: 'Catadas', estados: ['catada'] }, { id: 'oferta', label: 'Con oferta', estados: ['ofertada'] },
    { id: 'cerradas', label: 'Cerradas', estados: ['descartada', 'declinada', 'cancelada'] },
  ],
  caf: [
    { id: 'todas', label: 'Todas' }, { id: 'nuevas', label: 'Por responder', estados: ['pendiente'] },
    { id: 'pago', label: 'Esperando el pago', estados: ['por_pagar'] }, { id: 'enviar', label: 'Por enviar', estados: ['preparando'] },
    { id: 'camino', label: 'En camino', estados: ['despachada'] }, { id: 'recibidas', label: 'Recibidas', estados: ['recibida'] },
    { id: 'catadas', label: 'Catadas', estados: ['catada'] }, { id: 'oferta', label: 'Con oferta', estados: ['ofertada'] },
    { id: 'cerradas', label: 'Cerradas', estados: ['descartada', 'declinada', 'cancelada'] },
  ],
}
export const pasaFiltroMuestra = (m: Muestra, f: FiltroMuestra) => !f.estados || f.estados.includes(m.estado)

const PASOS: Record<EstadoMuestra, Record<RolMuestra, string>> = {
  pendiente: { neg: 'Solicitada', caf: 'Solicitud recibida' },
  por_pagar: { neg: 'Aceptada', caf: 'La aceptaste' },
  preparando: { neg: 'En preparación', caf: 'Pagada' },
  despachada: { neg: 'En camino', caf: 'La enviaste' },
  recibida: { neg: 'Recibida', caf: 'Recibida' },
  catada: { neg: 'Catada', caf: 'Catada' },
  ofertada: { neg: 'Oferta enviada', caf: 'Te hizo una oferta' },
  descartada: { neg: 'Descartada', caf: 'Cerrada sin oferta' },
  declinada: { neg: 'Declinada por el caficultor', caf: 'La declinaste' },
  cancelada: { neg: 'Cancelada', caf: 'Cancelada por el negocio' },
}
const CAMINO: EstadoMuestra[] = ['pendiente', 'por_pagar', 'preparando', 'despachada', 'recibida', 'catada', 'ofertada']

function fechaDe(m: Muestra, e: EstadoMuestra): string | undefined {
  switch (e) {
    case 'pendiente': return m.fechaSolicitud
    case 'por_pagar': return m.fechaAceptada
    case 'preparando': return m.fechaPreparando
    case 'despachada': return m.fechaDespachada
    case 'recibida': return m.fechaRecibida
    case 'catada': return m.fechaCatada
    default: return m.estado === e ? m.fechaCierre : undefined
  }
}
export interface PasoMuestra { label: string; fecha?: string; clase: '' | 'ok' | 'on' | 'fin' }

/** Seguimiento: lo que ya ocurrió y, si sigue abierta, lo que falta. */
export function pasosMuestra(m: Muestra, rol: RolMuestra): PasoMuestra[] {
  const actual = CAMINO.indexOf(m.estado)
  const cerrada = actual < 0
  const pasos = CAMINO.filter((e, i) => cerrada ? !!fechaDe(m, e) : e !== 'por_pagar' || m.totalCents > 0 || i === actual)
  return [...pasos, ...(cerrada ? [m.estado] : [])].map(e => {
    const i = CAMINO.indexOf(e)
    const hecho = cerrada || i <= actual
    return {
      label: e === 'declinada' && m.motivoDeclinacion === SIN_RESPUESTA ? 'Venció sin respuesta' : PASOS[e][rol],
      fecha: hecho ? fechaDe(m, e) : undefined,
      clase: e === m.estado ? (cerrada ? 'fin' : e === 'ofertada' ? 'ok' : 'on') : hecho ? 'ok' : '',
    }
  })
}

export const codigoMuestra = (id: string) => `M-${id.slice(-6).toUpperCase()}`
export const pesoTxt = (g: number) => `${g} g`

// ─── Rueda de sabores ────────────────────────────────────────────────────────
export interface FamiliaSabor { nombre: string; color: string; sabores: string[] }
export const SABORES: FamiliaSabor[] = [
  { nombre: 'Floral', color: '#e6a3bf', sabores: ['Jazmín', 'Azahar', 'Rosa'] },
  { nombre: 'Frutal', color: '#ee8174', sabores: ['Fresa', 'Durazno', 'Manzana'] },
  { nombre: 'Cítrico', color: '#f1bf48', sabores: ['Limón', 'Naranja', 'Mandarina'] },
  { nombre: 'Dulce', color: '#dfa25a', sabores: ['Panela', 'Miel', 'Caramelo'] },
  { nombre: 'Cacao', color: '#bd8a66', sabores: ['Chocolate', 'Almendra', 'Nuez'] },
  { nombre: 'Especias', color: '#d98a6c', sabores: ['Canela', 'Clavo', 'Pimienta'] },
  { nombre: 'Tostado', color: '#bcab96', sabores: ['Cereal', 'Malta', 'Ahumado'] },
  { nombre: 'Herbal', color: '#98bd7d', sabores: ['Té verde', 'Hierba', 'Menta'] },
]

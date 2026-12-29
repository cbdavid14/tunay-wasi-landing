/**
 * Costo de envío por caficultor según sus reglas (SHP-03, business-rules §10).
 * Pedidos de hasta MAX_KG_COBRO kg por caficultor:
 * - Gratis a agencia si el pedido llega a los kg que puso para ese café (tostado o verde). Con los dos cafés va un solo
 *   envío y basta con que uno llegue a sus kg.
 * - Si no, el precio real de la agencia (lambda/cotizar-flete). Con una agencia sin precio en línea,
 *   referencial y se paga al recoger. Si no se pudo consultar, también se paga al recoger.
 * - A domicilio, por Olva y con precio real, hasta MAX_KG_DOMICILIO kg. Sin Olva o sin precio, no se ofrece.
 * - La tarifa fija, el envío gratis a domicilio y el domicilio con agencia propia ya no se configuran. Valen para quien los
 *   tenía, hasta que vuelva a guardar sus envíos.
 * Pedidos con más peso: a la agencia se paga al recoger, sin tarifa fija, salvo que lleguen a los kg
 * del envío gratis: entonces lo paga el caficultor, a domicilio o a la agencia más barata.
 * Lo usan el checkout (para mostrar y cobrar) y el admin (revisarMontosPedido) para comprobarlo.
 * En una negociación el envío lo calcula negociacion.ts (envioTrato), con el mismo límite de peso.
 */
import type { LogisticaCaficultorONE, PedidoONE, QuienRecogeONE } from './types'

/** Peso máximo por caficultor para cobrar el envío en el checkout. */
export const MAX_KG_COBRO = 5
/** Peso máximo por caficultor para la entrega a domicilio por Olva, siempre cobrada en el checkout. */
export const MAX_KG_DOMICILIO = 15

export type Cafe = 'tostado' | 'verde'
/** kg del pedido por tipo de café: cada uno tiene su propio mínimo de envío gratis. El molido cuenta como tostado. */
export type KgCafe = Record<Cafe, number>
export const kgTotal = (kg: KgCafe) => kg.tostado + kg.verde
export const kgVerde = (kg: number): KgCafe => ({ tostado: 0, verde: kg })
/** = esVerde en lambda/cotizar-flete/cotizar.js */
export const cafeDe = (p: { tipoCafe?: string; presentacion?: string } | null | undefined): Cafe =>
  (p?.tipoCafe ?? '').includes('verde') || p?.presentacion === 'verde' ? 'verde' : 'tostado'

export type ModoEnvio = 'agencia' | 'domicilio'

export interface EnvioTarifa {
  estado: 'gratis' | 'tarifa' | 'coordinar'
  costoCents: number
  /** kg desde los que el envío es gratis con esta modalidad, si el caficultor lo activó */
  gratisDesdeKg?: number
  /** kg que faltan para llegar (0 si ya llegó) */
  faltaKg?: number
  /** Café al que se refieren esos kg. Solo si el pedido lleva los dos. */
  gratisCafe?: Cafe
}

export interface EnvioCalculado extends Omit<EnvioTarifa, 'estado'> {
  /**
   * cotizado: precio real de la agencia + margen, se cobra en el checkout.
   * recoger: se paga en la agencia al recoger. no_disponible: no se ofrece para este peso o destino.
   * coordinar: aún se está consultando el precio, o el caficultor no configuró agencias.
   */
  estado: EnvioTarifa['estado'] | 'cotizado' | 'recoger' | 'no_disponible'
  /** Solo con 'recoger': precio aproximado, no se cobra. `similar`: es el de otra agencia en la misma ruta. */
  referencialCents?: number
  similar?: boolean
}

export interface SedeAgencia { nombre: string; direccion: string; ubigeo?: string }

/** Lo que devuelve lambda/cotizar-flete para un caficultor (one_cotizaciones_flete). */
export interface OpcionFlete {
  estado: 'precio' | 'similar' | 'sin_cobertura' | 'sin_precio'
  precioCents?: number
  cobrarCents?: number
  origen?: SedeAgencia
  destino?: SedeAgencia
}
export interface CotizacionFlete {
  id: string
  kg: number
  destinoUbigeo: string
  agencias: Record<string, OpcionFlete>
  domicilio: OpcionFlete | null
}

const KG_POR_PRESENTACION: Record<string, number> = {
  '250g': 0.25, '500g': 0.5, '1kg': 1, '5kg': 5, '10kg': 10, '20kg': 20, '1quintal': 46, '1saco': 60,
}

export function kgDePresentacion(presentacion: string, qty: number): number {
  return (KG_POR_PRESENTACION[presentacion] ?? 1) * qty
}

const aCents = (soles: number | undefined) =>
  typeof soles === 'number' && Number.isFinite(soles) && soles > 0 ? Math.round(soles * 100) : 0

type ReglaGratis = Pick<EnvioTarifa, 'gratisDesdeKg' | 'faltaKg' | 'gratisCafe'>
type LogGratis = Pick<LogisticaCaficultorONE, 'gratisAgenciaActivo' | 'gratisAgenciaKg' | 'gratisTostadoActivo' | 'gratisTostadoKg' | 'gratisVerdeActivo' | 'gratisVerdeKg'>

/** Interruptor y kg del envío gratis a agencia de cada café. Quien guardó antes de separarlos tiene un solo número para los dos. */
export function gratisDe(log: LogGratis, cafe: Cafe): { activo: boolean; kg?: number } {
  const separado = log.gratisTostadoActivo !== undefined || log.gratisVerdeActivo !== undefined
  if (!separado) return { activo: !!log.gratisAgenciaActivo, kg: log.gratisAgenciaKg }
  return cafe === 'verde' ? { activo: !!log.gratisVerdeActivo, kg: log.gratisVerdeKg } : { activo: !!log.gratisTostadoActivo, kg: log.gratisTostadoKg }
}

/** Sin envío gratis: para lo que no lo aplica (ofertas con descuento, muestras, una agencia más cara). */
export const sinGratis = <T extends LogisticaCaficultorONE | null | undefined>(log: T): T =>
  log && { ...log, gratisAgenciaActivo: false, gratisTostadoActivo: false, gratisVerdeActivo: false, gratisDomicilioActivo: false }

/** Envío gratis que le toca, o el más cercano, según los cafés del pedido. */
function reglaGratis(log: LogisticaCaficultorONE, modo: ModoEnvio, kg: KgCafe): ReglaGratis {
  const unaSola = (activo: boolean | undefined, desde: number | undefined): ReglaGratis =>
    activo && typeof desde === 'number' && desde >= 0 ? { gratisDesdeKg: desde, faltaKg: falta(desde, kgTotal(kg)) } : {}
  if (modo === 'domicilio') return unaSola(log.gratisDomicilioActivo, log.gratisDomicilioKg)
  if (log.gratisTostadoActivo === undefined && log.gratisVerdeActivo === undefined) return unaSola(log.gratisAgenciaActivo, log.gratisAgenciaKg)
  const lleva = (['tostado', 'verde'] as const).filter(c => kg[c] > 0)
  const reglas = lleva.flatMap(cafe => {
    const g = gratisDe(log, cafe)
    return g.activo && typeof g.kg === 'number' && g.kg >= 0
      ? [{ gratisDesdeKg: g.kg, faltaKg: falta(g.kg, kg[cafe]), ...(lleva.length > 1 ? { gratisCafe: cafe } : {}) }] : []
  })
  return reglas.length ? reglas.reduce((a, b) => (b.faltaKg < a.faltaKg ? b : a)) : {}
}
// Pequeño margen por sumar fracciones de kg (0.25 × 8 = 2)
const falta = (desde: number, kg: number) => (kg + 1e-9 >= desde ? 0 : Math.round((desde - kg) * 1000) / 1000)

/** Las reglas del caficultor tal cual, sin límite de peso. */
export function envioPorTarifa(log: LogisticaCaficultorONE | null | undefined, modo: ModoEnvio, kg: KgCafe): EnvioTarifa {
  if (!log) return { estado: 'coordinar', costoCents: 0 }
  const tarifaCents = aCents(modo === 'agencia' ? log.tarifaFijaAgenciaSoles : log.tarifaFijaDomicilioSoles)
  const regla = reglaGratis(log, modo, kg)
  if (regla.faltaKg === 0) return { estado: 'gratis', costoCents: 0, ...regla }
  return tarifaCents > 0 ? { estado: 'tarifa', costoCents: tarifaCents, ...regla } : { estado: 'coordinar', costoCents: 0, ...regla }
}

/** Lo que se muestra del envío gratis, sin el costo. */
export const soloRegla = ({ gratisDesdeKg, faltaKg, gratisCafe }: EnvioTarifa): ReglaGratis =>
  gratisDesdeKg === undefined ? {} : { gratisDesdeKg, faltaKg, ...(gratisCafe && { gratisCafe }) }
/** «desde 3 kg» o «desde 3 kg de café tostado». */
export const desdeKgTxt = (e: Pick<EnvioTarifa, 'gratisDesdeKg' | 'gratisCafe'>) => `desde ${e.gratisDesdeKg} kg${e.gratisCafe ? ` de café ${e.gratisCafe}` : ''}`

// Mismo margen que en `falta` por sumar fracciones de kg
export const superaMaxKg = (kg: number) => kg > MAX_KG_COBRO + 1e-9
export const superaDomicilio = (kg: number) => kg > MAX_KG_DOMICILIO + 1e-9

/** Precio a domicilio que escribió el caficultor para una agencia suya (no Olva). */
export const precioDomicilioCents = (log: LogisticaCaficultorONE | null | undefined, id: string) => aCents(log?.agenciasDetalle?.[id]?.precioDomicilioSoles)

/** El envío gratis a agencia va por la más barata que llega al destino. Sin precios para comparar, vale por cualquiera. */
function gratisPorAgencia(cot: CotizacionFlete | null | undefined, id: string): boolean {
  const conPrecio = Object.values(cot?.agencias ?? {}).flatMap(o => (o.estado === 'precio' && o.precioCents ? [o.precioCents] : []))
  const o = cot?.agencias[id]
  return !conPrecio.length || (o?.estado === 'precio' && o.precioCents === Math.min(...conPrecio))
}

/** `cot`: precio consultado (undefined: aún no se consulta; null: no se pudo). `agenciaId`: la que se elige para recoger. */
export function calcularEnvio(
  log: LogisticaCaficultorONE | null | undefined, modo: ModoEnvio, kgCafe: KgCafe, cot?: CotizacionFlete | null, agenciaId?: string,
): EnvioCalculado {
  const kg = kgTotal(kgCafe)
  const opcion = agenciaId ? cot?.agencias[agenciaId] : undefined
  const referencial = opcion?.precioCents ? { referencialCents: opcion.precioCents, ...(opcion.estado === 'similar' ? { similar: true } : {}) } : {}
  if (modo === 'agencia' && opcion?.estado === 'sin_cobertura') return { estado: 'no_disponible', costoCents: 0 }
  const porDomicilio = modo === 'domicilio' ? agenciaDomicilio(log, cot) : undefined
  if (modo === 'domicilio' && !porDomicilio) return { estado: 'no_disponible', costoCents: 0 }
  const regla = envioPorTarifa(log, modo, kgCafe)
  // Paga el caficultor: si el comprador prefiere una agencia más cara, la paga él
  const otraAgencia = regla.estado === 'gratis' && modo === 'agencia' && !!agenciaId && !gratisPorAgencia(cot, agenciaId)
  const e = otraAgencia && log ? envioPorTarifa(sinGratis(log), modo, kgCafe) : regla
  if (superaMaxKg(kg)) {
    // Sin agencias activas no hay dónde recoger: se coordina, para no bloquear la compra
    if (!Object.values(log?.agenciasActivas ?? {}).some(Boolean)) return { estado: 'coordinar', costoCents: 0 }
    if (e.estado === 'gratis') return e
    const desde = soloRegla(e)
    // La tarifa fija y la agencia propia son para pedidos pequeños: con más peso, a domicilio solo por Olva y a precio real
    if (porDomicilio && agenciaAutomatica(porDomicilio) && !superaDomicilio(kg)) {
      if (cot?.domicilio?.cobrarCents) return { estado: 'cotizado', costoCents: cot.domicilio.cobrarCents, ...desde }
      if (cot === undefined) return { estado: 'coordinar', costoCents: 0, ...desde }
    }
    return modo === 'domicilio' ? { estado: 'no_disponible', costoCents: 0, ...desde } : { estado: 'recoger', costoCents: 0, ...desde, ...referencial }
  }
  if (e.estado !== 'coordinar') return e
  if (modo === 'agencia') {
    if (opcion?.cobrarCents) return { ...e, estado: 'cotizado', costoCents: opcion.cobrarCents }
    // Sin precio en línea, o la agencia no respondió: no se inventa un precio, se paga al recoger
    if (agenciaId && (cot !== undefined || !agenciaAutomatica({ id: agenciaId, nombre: log?.agenciasMap?.[agenciaId] }))) return { ...e, estado: 'recoger', ...referencial }
    return e
  }
  if (porDomicilio && !agenciaAutomatica(porDomicilio)) {
    const precio = precioDomicilioCents(log, porDomicilio.id)
    return precio ? { ...e, estado: 'tarifa', costoCents: precio } : { ...e, estado: 'no_disponible' }
  }
  if (cot?.domicilio?.cobrarCents) return { ...e, estado: 'cotizado', costoCents: cot.domicilio.cobrarCents }
  return cot === undefined ? e : { ...e, estado: 'no_disponible' }
}

/** Soles sin ".00" cuando es entero (S/ 25, S/ 12.50). */
export function solesEnvio(cents: number): string {
  return `S/ ${cents % 100 === 0 ? cents / 100 : (cents / 100).toFixed(2)}`
}

/** Precio referencial, redondeado al sol hacia arriba. */
export const aprox = (cents: number) => `S/ ${Math.ceil(cents / 100)} aprox.`

/** Lo que dice el carrito de la entrega a domicilio, o '' si el caficultor no la tiene o ya le toca gratis. */
export function avisoDomicilio(log: LogisticaCaficultorONE | null | undefined, kgCafe: KgCafe): string {
  const por = agenciaDomicilio(log), kg = kgTotal(kgCafe)
  if (!por || log?.gratisDomicilioActivo) return ''
  if (!agenciaAutomatica(por)) return superaMaxKg(kg) || calcularEnvio(log, 'domicilio', kgCafe).estado === 'no_disponible' ? '' : AVISO_DOMICILIO
  return superaDomicilio(kg) ? `Con más de ${MAX_KG_DOMICILIO} kg se recoge en agencia` : AVISO_DOMICILIO
}
const AVISO_DOMICILIO = 'También a domicilio: ves el precio en el siguiente paso'

/** Texto corto del costo para el resumen del checkout. */
export function textoEnvio(e: EnvioCalculado): string {
  if (e.estado === 'gratis') return 'Gratis ✓'
  if (e.estado === 'tarifa' || e.estado === 'cotizado') return solesEnvio(e.costoCents)
  if (e.estado === 'recoger') return e.referencialCents ? `${aprox(e.referencialCents)} al recoger` : 'Se paga al recoger'
  if (e.estado === 'no_disponible') return 'No disponible'
  return 'A coordinar con el productor'
}

/** Ni Shalom ni Olva informan cuánto demoran: es un estimado propio, prudente e igual para todas (días hábiles desde el despacho). */
export const DIAS_ENTREGA = { min: 3, max: 7 }
export const PLAZO_ENTREGA = `Llega en ${DIAS_ENTREGA.min} a ${DIAS_ENTREGA.max} días hábiles aprox. desde el despacho. En zonas alejadas puede tardar más.`

/** Agencias con precio en línea. aDomicilio: también a domicilio. */
const AUTOMATICAS = { shalom: { aDomicilio: false }, olva: { aDomicilio: true } }
export function agenciaAutomatica(a: { id: string; nombre?: string }) {
  const es = (k: string) => a.id.toLowerCase().startsWith(k) || !!a.nombre?.trim().toLowerCase().startsWith(k)
  return es('shalom') ? AUTOMATICAS.shalom : es('olva') ? AUTOMATICAS.olva : undefined
}

/**
 * Agencia activa que hace la entrega a domicilio: Olva; si no la usa, no llega o no respondió, la que marcó el
 * caficultor (una sola; en perfiles antiguos con varias, primero la que tiene precio).
 */
export function agenciaDomicilio(log: LogisticaCaficultorONE | null | undefined, cot?: CotizacionFlete | null): { id: string; nombre: string } | undefined {
  const activas = Object.entries(log?.agenciasActivas ?? {}).filter(([, on]) => on).map(([id]) => ({ id, nombre: log?.agenciasMap?.[id] ?? id }))
  const olva = activas.find(a => agenciaAutomatica(a)?.aDomicilio)
  const suyas = activas.filter(a => !agenciaAutomatica(a) && log?.agenciasPermiteDomicilio?.[a.id])
  const propia = suyas.find(a => precioDomicilioCents(log, a.id)) ?? suyas[0]
  if (!olva || cot?.domicilio?.estado === 'sin_cobertura') return propia
  const sinPrecio = cot === null || cot?.domicilio?.estado === 'sin_precio'
  return sinPrecio && propia && precioDomicilioCents(log, propia.id) ? propia : olva
}

/** Primer problema de los datos de quien recoge, o '' si están completos. Mismo formato que quienRecogeValido en firestore.rules. */
export function errorQuienRecoge(q: QuienRecogeONE): string {
  if (!/\S{2,}\s+\S{2,}/.test(q.nombre.trim())) return 'Escribe su nombre y apellido.'
  if (!/^\d{8}$/.test(q.dni)) return 'El DNI tiene 8 dígitos.'
  return /^9\d{8}$/.test(q.telefono) ? '' : 'El celular tiene 9 dígitos y empieza con 9.'
}

/** Quién recoge o recibe el paquete, en una línea. */
export function quienRecogeTxt(p: PedidoONE): string | null {
  const q = p.quienRecoge
  if (q) return `${q.nombre} · DNI ${q.dni} · ${q.telefono}`
  const c = p.comprador
  return c ? [`${c.nombre} ${c.apellidos}`.trim(), `${c.tipoDocumento} ${c.documento}`, c.telefono || p.negocioTelefono].filter(Boolean).join(' · ') : null
}

/** Clave de recojo que dejó el caficultor. Sin `cafId`, la del único caficultor del pedido. */
export function claveRecojo(p: PedidoONE, cafId?: string): string | undefined {
  const envios = p.enviosCaficultor ?? {}
  return cafId ? envios[cafId]?.claveRecojo : Object.keys(envios).length === 1 ? Object.values(envios)[0].claveRecojo : undefined
}

type EnvioPedido = NonNullable<PedidoONE['envioDetalle']>[string]

/** Cómo va el envío: lo leen igual el comprador y el caficultor. */
export function modalidadPedido(e: EnvioPedido): string {
  const agencia = e.agenciaNombre ?? e.agencia
  if (e.tipo === 'domicilio') return agencia ? `A domicilio por ${agencia}` : 'A domicilio'
  return agencia ? `Recojo en ${agencia}` : 'Recojo en agencia'
}

/** Quién paga la agencia y qué recibe el caficultor. */
export function pagoEnvioCaficultor(e: EnvioPedido): string {
  if (e.gratis) return `Ofreciste envío gratis: la agencia la pagas tú${e.costoAgenciaCents ? ` (${aprox(e.costoAgenciaCents)})` : ''}.`
  if (e.pagoAlRecoger) return `No pagas el envío. En la agencia marca «Pago en destino»: el comprador lo paga al recoger${e.estimadoCents ? ` (${aprox(e.estimadoCents)})` : ''}.`
  if (e.costoCents > 0) return `El comprador ya pagó ${solesEnvio(e.costoCents)} de envío. Tú pagas la agencia${e.costoAgenciaCents ? ` (${aprox(e.costoAgenciaCents)})` : ''} y recibes los ${solesEnvio(e.costoCents)} con tu cobro.`
  return 'El costo del envío queda por coordinar con el comprador.'
}

/** Texto del envío de un pedido ya creado, cuando no se cobró en la app. */
export function textoEnvioPedido(envios: Array<{ gratis: boolean; pagoAlRecoger?: boolean; estimadoCents?: number }>): string {
  if (envios.some(e => e.pagoAlRecoger)) {
    return envios.length === 1 && envios[0].estimadoCents ? `${aprox(envios[0].estimadoCents)}, se paga al recoger` : 'Se paga al recoger'
  }
  return envios.some(e => !e.gratis) ? 'A coordinar con el productor' : 'Gratis'
}

export interface EntregaPedido { nombre: string; casa: boolean; agencia: string; lugar: string }
/** Último paso según lo que eligió: agencia, domicilio, o los dos por separado si hay de ambos. */
export function pasosEntrega(es: EntregaPedido[]): { t: string; s: string }[] {
  const unir = (l: string[]) => [...new Set(l.filter(Boolean))].join(' y ')
  const casa = es.filter(e => e.casa), ag = es.filter(e => !e.casa), ambos = casa.length > 0 && ag.length > 0
  const que = (l: EntregaPedido[]) => ambos ? `el café de ${unir(l.map(e => e.nombre))}` : 'tu café'
  const quienLleva = unir(casa.map(e => e.agencia))
  return [
    ...(ag.length ? [{ t: `Recoges ${que(ag)} en la agencia`, s: [unir(ag.map(e => e.agencia)), 'Quien recoge lleva su DNI.'].filter(Boolean).join('. ') }] : []),
    ...(casa.length ? [{ t: `Recibes ${que(casa)} en tu domicilio`, s: `${quienLleva ? `${quienLleva} lo lleva` : 'Llega'} a ${casa[0].lugar}. Quien recibe muestra su DNI.` }] : []),
  ]
}

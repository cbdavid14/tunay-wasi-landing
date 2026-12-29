/**
 * Lotes negociables, ofertas B2B en cada estado y los pedidos que salieron de ellas, solo para emuladores.
 * Va en TS y no en JSON porque los plazos (48 h para responder, 72 h para pagar) son relativos a la hora del seed.
 * Todas son de user-emprendedor-001 (Carlos, B2B aprobado).
 */
import type { CotizacionONE, EnvioRonda, PedidoONE, RondaCotizacion } from '../types'

const HORA = 3_600_000
const iso = (horas: number) => new Date(Date.now() + horas * HORA).toISOString()

const NEGOCIO = { negocioId: 'user-emprendedor-001', negocioNombre: 'Carlos Mendoza', negocioRazonSocial: 'Café El Origen S.A.C.', negocioRuc: '20601234567' }
const DIRECCION = 'Av. Larco 345, Miraflores, Lima'

export const direccionesNegocio = [
  { id: 'dir-emu-1', alias: 'Local', direccion: 'Av. Larco 345', distrito: 'Miraflores', provincia: 'Lima', esPrincipal: true },
  { id: 'dir-emu-2', alias: 'Almacén', direccion: 'Jr. Los Tostadores 120', distrito: 'Surquillo', provincia: 'Lima', esPrincipal: false },
]

const lote = (id: string, nombre: string, caf: [string, string, string], listaCents: number, extra: Record<string, unknown> = {}) => ({
  id, nombre, caficultorId: caf[0], caficultorNombre: caf[1], caficultorRegion: caf[2],
  tipoCafe: 'verde', presentacion: 'grano', pricingMode: 'NEGOTIABLE', status: 'activo',
  variedad: 'Caturra', proceso: 'lavado', altitudMsnm: 1750, cosecha: 'Julio 2026', notasSabor: ['Cacao', 'Naranja', 'Panela'],
  descripcion: 'Lote de prueba del emulador para negociar.',
  precioBaseKgCents: listaCents, kgDisponibles: 180, kgReservados: 0, kgMinPedido: 10, fotos: [], foto: '', costos: {},
  createdAt: iso(-240), updatedAt: iso(-240), ...extra,
})
const SEGUNDO: [string, string, string] = ['caficultor-001', 'Segundo Rojas Herrera', 'Cajamarca']
const NELLY: [string, string, string] = ['caficultor-002', 'Nelly Díaz Castillo', 'Cajamarca']
const PEDRO: [string, string, string] = ['caficultor-003', 'Pedro Humberto Llatas Quiroz', 'Cajamarca']
const VERIFICADO = { evidenciaNivel: 'N3', evidenciaStatus: 'APPROVED', puntajeReferencial: 86.5, humedad: 11.2, rendimiento: 81 }

export const lotesNegociables = [
  lote('lote-neg-001', 'Verde Caturra Lavado · San Ignacio', NELLY, 2800, { ...VERIFICADO, muestras: { on: true, costo: 'gratis', precio: 0, peso: '200g', stock: 5 } }),
  lote('lote-neg-002', 'Verde Bourbon Honey · La Coipa', SEGUNDO, 3200, { proceso: 'honey', variedad: 'Bourbon' }),
  lote('lote-neg-003', 'Verde Typica Natural · Jaén', PEDRO, 2600, { proceso: 'natural', variedad: 'Typica' }),
  lote('lote-neg-004', 'Verde Gesha Lavado · San Ignacio', NELLY, 5200, { ...VERIFICADO, variedad: 'Gesha', kgDisponibles: 60 }),
  lote('lote-neg-005', 'Verde Catuaí Lavado · La Coipa', SEGUNDO, 2400, { variedad: 'Catuaí' }),
  lote('lote-neg-006', 'Verde Pache Lavado · San Ignacio', NELLY, 2500, { variedad: 'Pache', kgDisponibles: 45, muestras: { on: true, costo: 'gratis', precio: 0, peso: '200g', stock: 5 } }),
]

const agencia = (costoCents: number, estado: EnvioRonda['estado'], extra: Partial<EnvioRonda> = {}): EnvioRonda =>
  ({ modo: 'agencia', agenciaId: 'shalom', agenciaNombre: 'Shalom', costoCents, estado, ...extra })
const domicilio = (costoCents: number, estado: EnvioRonda['estado'], extra: Partial<EnvioRonda> = {}): EnvioRonda =>
  ({ modo: 'domicilio', direccion: DIRECCION, costoCents, estado, ...extra })

type R = [quien: 'yo' | 'caf', kg: number, precioCents: number, envio: EnvioRonda, mensaje?: string]
function cotizacion(id: string, loteId: string, estado: CotizacionONE['estado'], venceEnHoras: number | null, rondas: R[], pedidoId?: string): CotizacionONE {
  const l = lotesNegociables.find(x => x.id === loteId)!
  return {
    id, productoId: l.id, productoNombre: l.nombre, caficultorId: l.caficultorId, caficultorNombre: l.caficultorNombre,
    ...NEGOCIO, estado, precioListaCents: l.precioBaseKgCents, rondaActual: rondas.length,
    rondas: rondas.map(([quien, kg, precio, envio, mensaje], i): RondaCotizacion => ({
      ronda: i + 1, autorRol: quien === 'yo' ? 'buyer_b2b' : 'seller', kgSolicitados: kg, precioOfertadoCents: precio,
      plazoEntrega: i === 0 ? 'Hasta 5 días hábiles tras el pago' : 'Hasta 7 días hábiles tras el pago',
      mensaje: mensaje ?? '', envio, metodoPago: 'transferencia', createdAt: iso(-72 + i * 20),
    })),
    expiraAt: venceEnHoras === null ? null : iso(venceEnHoras),
    ...(pedidoId ? { pedidoId } : {}),
    createdAt: iso(-72), updatedAt: iso(-72 + rondas.length * 20),
  } as CotizacionONE
}

export const cotizaciones: CotizacionONE[] = [
  cotizacion('cot-emu-responder', 'lote-neg-001', 'RESPONDIDA', 30, [
    ['yo', 60, 2400, domicilio(2500, 'tarifa'), 'Es para nuestro blend de la casa.'],
    ['caf', 60, 2600, domicilio(1500, 'tarifa', { ajustado: true }), 'Puedo bajar el envío, el precio no tanto.'],
  ]),
  cotizacion('cot-emu-urgente', 'lote-neg-003', 'RESPONDIDA', 5, [
    ['yo', 30, 2300, agencia(0, 'coordinar')],
    ['caf', 40, 2400, agencia(0, 'coordinar'), 'Es mi último precio.'],
  ]),
  cotizacion('cot-emu-espera', 'lote-neg-002', 'ENVIADA', 40, [['yo', 30, 2900, agencia(0, 'coordinar')]]),
  cotizacion('cot-emu-porpagar', 'lote-neg-004', 'ACEPTADA', null, [
    ['yo', 20, 4500, domicilio(2500, 'tarifa')], ['caf', 20, 4800, domicilio(2500, 'tarifa')],
  ], 'ONE-EMU-NEG1'),
  cotizacion('cot-emu-cancelada', 'lote-neg-005', 'ACEPTADA', null, [['yo', 30, 2200, agencia(1500, 'tarifa', { ajustado: true })]], 'ONE-EMU-NEG2'),
  cotizacion('cot-emu-rechazada', 'lote-neg-006', 'RECHAZADA', null, [['yo', 30, 1200, domicilio(2500, 'tarifa')]]),
  cotizacion('cot-emu-vencida', 'lote-neg-005', 'ENVIADA', -10, [['yo', 50, 2000, agencia(0, 'coordinar')]]),
]

/** Igual que lo que guarda createPedidoFromCotizacion (aquí no se puede importar: config.ts necesita Vite). */
function pedidoDe(id: string, cotizacionId: string, extra: Partial<PedidoONE>): PedidoONE {
  const c = cotizaciones.find(x => x.id === cotizacionId)!
  const r = c.rondas[c.rondas.length - 1]
  const e = r.envio!
  const cafe = r.precioOfertadoCents * r.kgSolicitados
  const seguro = cafe >= 50000 ? Math.round(cafe / 100) : 0
  return {
    id, ...NEGOCIO, rolComprador: 'buyer_b2b', caficultorId: c.caficultorId, caficultorIds: [c.caficultorId], origenCotizacion: c.id,
    items: [{
      productoId: c.productoId, productoNombre: c.productoNombre, caficultorId: c.caficultorId, caficultorNombre: c.caficultorNombre,
      presentacion: `${r.kgSolicitados}kg`, qty: 1, unitCents: cafe, subtotalCents: cafe,
    }],
    subtotalCents: cafe, deliveryCents: e.costoCents, totalCents: cafe + e.costoCents + seguro,
    ...(seguro ? { seguroCargaCents: seguro, seguroCarga: { pct: 1, montoCents: seguro, estado: 'PENDIENTE' } } : {}),
    envioDetalle: { [c.caficultorId]: { tipo: e.modo, ...(e.agenciaId ? { agencia: e.agenciaId } : {}), costoCents: e.costoCents, gratis: false } },
    ...(e.direccion ? { direccionEntrega: e.direccion } : {}),
    metodoPago: 'transferencia', pagoStatus: 'pendiente', logisticaStatus: 'preparando', recepcionConfirmada: false,
    createdAt: iso(-12), updatedAt: iso(-12), expiraAt: iso(60), ...extra,
  } as unknown as PedidoONE
}

export const pedidosDeOfertas: PedidoONE[] = [
  pedidoDe('ONE-EMU-NEG1', 'cot-emu-porpagar', {}),
  pedidoDe('ONE-EMU-NEG2', 'cot-emu-cancelada', { cancelado: true, motivoCancelacion: 'Venció el plazo para pagar', createdAt: iso(-96), expiraAt: iso(-24) }),
]

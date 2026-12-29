// Helpers compartidos por la lista (B2C y B2B) y el detalle de pedidos del consumidor (B2C).
import type { AgenciaONE, FormatoONE, PedidoONE } from '../../../types'

export function formatCents(cents: number | undefined | null): string {
  const val = (cents ?? 0) / 100
  return `S/ ${val.toFixed(2)}`
}

/** "23 nov" (o "23 nov 2025" si no es del año en curso). */
export function formatFechaCorta(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  const mismoAnio = d.getFullYear() === new Date().getFullYear()
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', ...(mismoAnio ? {} : { year: 'numeric' }) }).replace('.', '')
}

export function formatFechaHora(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const PRESENTACION_LABEL: Partial<Record<FormatoONE, string>> = {
  '1quintal': '1 quintal',
  '1saco': '1 saco',
}
export function presentacionLabel(p: FormatoONE | string): string {
  return PRESENTACION_LABEL[p as FormatoONE] ?? p
}

const AGENCIA_LABEL: Record<AgenciaONE, string> = {
  olva: 'Olva Courier',
  shalom: 'Shalom',
  cruz_del_sur_cargo: 'Cruz del Sur Cargo',
  servientrega: 'Servientrega', // solo pedidos antiguos
  otra: 'Otra agencia',
}
export function agenciaLabel(a: AgenciaONE | undefined): string {
  // Agencias del catálogo sin nombre propio aquí: movil_carga → Movil Carga
  return a ? AGENCIA_LABEL[a] ?? a.replace(/[_-]+/g, ' ').replace(/(^|\s)\S/g, x => x.toUpperCase()) : ''
}

export function metodoPagoLabel(m: PedidoONE['metodoPago'] | undefined): { label: string; ico: string } {
  if (m === 'yape') return { label: 'Yape', ico: '📲' }
  if (m === 'transferencia') return { label: 'Transferencia bancaria', ico: '🏦' }
  if (m === 'culqi') return { label: 'Tarjeta', ico: '💳' }
  return { label: '—', ico: '💳' }
}

/** Nombres únicos de caficultores del pedido (normalmente uno). */
export function caficultoresDe(p: PedidoONE): string[] {
  const nombres = new Set<string>()
  for (const it of p.items ?? []) if (it.caficultorNombre) nombres.add(it.caficultorNombre)
  return [...nombres]
}

/** ID visible: el id del pedido, con la letra del sub-pedido si viene de un checkout agrupado. */
export function pedidoIdVisible(p: PedidoONE): string {
  if (p.subPedidoLetra && !p.id.endsWith(`-${p.subPedidoLetra}`)) return `${p.id}-${p.subPedidoLetra}`
  return p.id
}

/**
 * Sin pago: aún no hay voucher o fue rechazado. Un pago con tarjeta no se cuenta: ya se cobró en el checkout.
 * Salvo en los pedidos que nacen de una oferta: ahí la tarjeta es solo el método acordado y se paga después.
 */
export function esSinPago(p: PedidoONE): boolean {
  return !p.cancelado && (p.metodoPago !== 'culqi' || !!p.origenCotizacion) && (p.pagoStatus === 'pendiente' || p.pagoStatus === 'rechazado')
}

/** Puede subir (o volver a subir) el voucher: Yape/transferencia sin comprobante adjunto o rechazado. */
export function puedeSubirVoucher(p: PedidoONE): boolean {
  if (p.cancelado || p.metodoPago === 'culqi') return false
  // B2B-06: no se paga hasta que se valide la empresa
  if (p.validacionB2b === 'PENDIENTE_VALIDACION' || p.validacionB2b === 'RECHAZADA') return false
  return p.pagoStatus === 'pendiente' || p.pagoStatus === 'rechazado' || (p.pagoStatus === 'voucher_subido' && !p.voucherUrl)
}

/** En camino: el caficultor despachó por agencia (estado interno en_agencia). */
export function esEnCamino(p: PedidoONE): boolean {
  return !p.cancelado && p.logisticaStatus === 'en_agencia'
}

export function esEntregado(p: PedidoONE): boolean {
  return p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok'
}

// Pasos del pedido para el comprador (mockup caficultor-detalle, rol b2c)
export const PASOS = [
  { id: 'nuevo', label: 'Pedido recibido', ico: '🕐' },
  { id: 'confirmado', label: 'Pago confirmado', ico: '💳' },
  { id: 'despachado', label: 'En tránsito', ico: '🚚' },
  { id: 'entregado', label: 'Entregado', ico: '✅' },
] as const

export function pasoActual(p: PedidoONE): number {
  if (esEntregado(p)) return 3
  if (p.logisticaStatus === 'en_agencia' || p.logisticaStatus === 'en_disputa') return 2
  if (p.pagoStatus === 'verificado') return 1
  return 0
}

export type TonoEstado = 'terra' | 'info' | 'sage' | 'warning' | 'muted' | 'error'

export const TONO_COLOR: Record<TonoEstado, string> = {
  terra: 'var(--tw-terra)',
  info: 'var(--tw-info)',
  sage: 'var(--tw-sage)',
  warning: 'var(--tw-warning)',
  muted: 'var(--tw-text-muted)',
  error: 'var(--tw-error)',
}

export function estadoPedido(p: PedidoONE): { label: string; ico: string; tono: TonoEstado } {
  if (p.cancelado) return { label: 'Cancelado', ico: '✕', tono: 'error' }
  if (p.logisticaStatus === 'en_disputa') return { label: 'Reclamo en revisión', ico: '⚠', tono: 'warning' }
  if (p.resolucionDisputa) return { label: 'Reclamo resuelto', ico: '⚖️', tono: 'sage' }
  if (esEntregado(p)) return { label: 'Entregado', ico: '✅', tono: 'sage' }
  if (p.logisticaStatus === 'en_agencia') return { label: 'En camino', ico: '🚚', tono: 'info' }
  if (p.pagoStatus === 'rechazado') return { label: 'Pago rechazado', ico: '⚠', tono: 'error' }
  if (p.pagoStatus === 'pendiente' && p.validacionB2b === 'PENDIENTE_VALIDACION') return { label: 'Validando tu empresa', ico: '🏢', tono: 'warning' }
  if (p.pagoStatus === 'pendiente' && p.validacionB2b === 'RECHAZADA') return { label: 'Empresa no validada', ico: '✕', tono: 'error' }
  if (esSinPago(p)) return { label: 'Por pagar', ico: '⏳', tono: 'terra' }
  if (p.pagoStatus === 'pendiente') return { label: 'Verificando pago', ico: '🕐', tono: 'warning' }
  if (p.pagoStatus === 'voucher_subido') return { label: 'Verificando pago', ico: '🕐', tono: 'warning' }
  return { label: 'Preparando envío', ico: '📦', tono: 'sage' }
}

/** Sube un archivo a Cloudinary (mismo preset que el portal B2B). */
export async function subirArchivoCloudinary(file: File, folder: string): Promise<string> {
  const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME
  const uploadPreset = import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET
  if (!cloudName || !uploadPreset) throw new Error('Subida de archivos no configurada')
  const fd = new FormData()
  fd.append('file', file)
  fd.append('upload_preset', uploadPreset)
  fd.append('folder', folder)
  const res = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, { method: 'POST', body: fd })
  const data = await res.json()
  if (!res.ok || !data.secure_url) throw new Error(data?.error?.message ?? 'No se pudo subir el archivo')
  return data.secure_url as string
}

export function rutaDetallePedido(id: string): string {
  return `/consumo/mis-pedidos/${encodeURIComponent(id)}`
}

export const RUTA_MIS_PEDIDOS = '/consumo/mis-pedidos'

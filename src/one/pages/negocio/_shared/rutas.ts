export const RUTA_PEDIDOS_NEGOCIO = '/negocio/pedidos'

export function rutaPedidoNegocio(id: string): string {
  return `${RUTA_PEDIDOS_NEGOCIO}/${encodeURIComponent(id)}`
}

// Ofertas y negociaciones (NegocioMisOfertas)
export const RUTA_OFERTAS_NEGOCIO = '/negocio/mis-ofertas'
export const RUTA_NUEVA_OFERTA = `${RUTA_OFERTAS_NEGOCIO}/nueva`
export const rutaOferta = (cotizacionId: string) => `${RUTA_OFERTAS_NEGOCIO}/${encodeURIComponent(cotizacionId)}`
export const rutaPagoOferta = (cotizacionId: string) => `${rutaOferta(cotizacionId)}/pago`
/** Formulario para ofertar por un lote. Si ya hay una negociación abierta por él, la pantalla lleva a esa. */
export const rutaOfertarLote = (productoId: string, kg?: number) =>
  `${RUTA_OFERTAS_NEGOCIO}/lote/${encodeURIComponent(productoId)}${kg ? `?kg=${kg}` : ''}`

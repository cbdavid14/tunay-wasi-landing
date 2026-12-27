export const RUTA_PEDIDOS_NEGOCIO = '/negocio/pedidos'

export function rutaPedidoNegocio(id: string): string {
  return `${RUTA_PEDIDOS_NEGOCIO}/${encodeURIComponent(id)}`
}

// Ofertas y negociaciones (NegocioMisOfertas)
export const RUTA_OFERTAS_NEGOCIO = '/negocio/mis-ofertas'
/** Catálogo con el filtro de lotes verdes negociables: ahí se elige el lote para una oferta nueva. */
export const RUTA_NUEVA_OFERTA = '/?tipo=negociable'
/** Con `muestraId` la bandeja muestra solo las ofertas de esa muestra y una flecha para volver a ella. */
export const rutaOferta = (cotizacionId: string, muestraId?: string) =>
  `${RUTA_OFERTAS_NEGOCIO}/${encodeURIComponent(cotizacionId)}${muestraId ? `?muestra=${encodeURIComponent(muestraId)}` : ''}`
export const rutaPagoOferta = (cotizacionId: string) => `${rutaOferta(cotizacionId)}/pago`
/** Formulario para ofertar por un lote. Si ya hay una negociación abierta por él, la pantalla lleva a esa. */
export const rutaOfertarLote = (productoId: string, kg?: number) =>
  `${RUTA_OFERTAS_NEGOCIO}/lote/${encodeURIComponent(productoId)}${kg ? `?kg=${kg}` : ''}`

// Muestras (NegocioMuestras)
export const RUTA_MUESTRAS_NEGOCIO = '/negocio/muestras'
export const rutaMuestra = (muestraId: string) => `${RUTA_MUESTRAS_NEGOCIO}/${encodeURIComponent(muestraId)}`
export const rutaNuevaMuestra = (productoId: string) => `${RUTA_MUESTRAS_NEGOCIO}/nueva/${encodeURIComponent(productoId)}`

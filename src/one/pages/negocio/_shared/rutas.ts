export const RUTA_PEDIDOS_NEGOCIO = '/negocio/pedidos'

export function rutaPedidoNegocio(id: string): string {
  return `${RUTA_PEDIDOS_NEGOCIO}/${encodeURIComponent(id)}`
}

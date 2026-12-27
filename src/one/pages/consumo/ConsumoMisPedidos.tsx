import React from 'react'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { rutaDetallePedido } from './_shared/pedidoB2C'
import ListaPedidos from '../../components/ListaPedidos'
import ConsumoPedidoDetalle from './ConsumoPedidoDetalle'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  /** Si viene, se muestra el detalle de ese pedido (/consumo/mis-pedidos/:id). */
  pedidoId?: string
}

const ConsumoMisPedidosContent: React.FC = () => {
  const { pedidos, setPedidos, toast, isDemo } = useConsumoContext()
  return (
    <ListaPedidos
      titulo="Mis Pedidos"
      subtitulo="Historial y seguimiento de tus compras"
      pedidos={pedidos}
      setPedidos={setPedidos}
      toast={toast}
      isDemo={isDemo}
      rutaDetalle={rutaDetallePedido}
    />
  )
}

const ConsumoMisPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath, pedidoId }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    {pedidoId ? <ConsumoPedidoDetalle pedidoId={pedidoId} /> : <ConsumoMisPedidosContent />}
  </ConsumoLayout>
)

export default ConsumoMisPedidos

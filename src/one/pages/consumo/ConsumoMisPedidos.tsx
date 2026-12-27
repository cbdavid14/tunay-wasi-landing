import React from 'react'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { RUTA_MIS_PEDIDOS, rutaDetallePedido } from './_shared/pedidoB2C'
import ListaPedidos from '../../components/ListaPedidos'
import PedidoDetalleComprador from '../../components/PedidoDetalleComprador'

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

const ConsumoPedidoDetalle: React.FC<{ pedidoId: string }> = ({ pedidoId }) => {
  const { pedidos, setPedidos, toast, isDemo, usuario, usuarioId } = useConsumoContext()
  return (
    <PedidoDetalleComprador
      {...{ pedidoId, pedidos, setPedidos, toast, isDemo, usuario, usuarioId }}
      volver={{ ruta: RUTA_MIS_PEDIDOS, label: 'Mis Pedidos' }}
    />
  )
}

const ConsumoMisPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath, pedidoId }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    {pedidoId ? <ConsumoPedidoDetalle pedidoId={pedidoId} /> : <ConsumoMisPedidosContent />}
  </ConsumoLayout>
)

export default ConsumoMisPedidos

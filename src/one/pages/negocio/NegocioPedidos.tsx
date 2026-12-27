import React from 'react'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { RUTA_PEDIDOS_NEGOCIO, rutaPedidoNegocio } from './_shared/rutas'
import ListaPedidos from '../../components/ListaPedidos'
import PedidoDetalleComprador from '../../components/PedidoDetalleComprador'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  /** Si viene, se muestra el detalle de ese pedido (/negocio/pedidos/:id). */
  pedidoId?: string
}

const NegocioPedidosContent: React.FC = () => {
  const { pedidos, setPedidos, toast, isDemo } = useNegocioContext()
  return (
    <ListaPedidos
      titulo="Pedidos activos"
      pedidos={pedidos}
      setPedidos={setPedidos}
      toast={toast}
      isDemo={isDemo}
      rutaDetalle={rutaPedidoNegocio}
      separarHistorial
    />
  )
}

const NegocioPedidoDetalle: React.FC<{ pedidoId: string }> = ({ pedidoId }) => {
  const { pedidos, setPedidos, toast, isDemo, usuario, usuarioId } = useNegocioContext()
  return (
    <PedidoDetalleComprador
      {...{ pedidoId, pedidos, setPedidos, toast, isDemo, usuario, usuarioId }}
      volver={{ ruta: RUTA_PEDIDOS_NEGOCIO, label: 'Pedidos' }}
      esNegocio
    />
  )
}

const NegocioPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath, pedidoId }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    {pedidoId ? <NegocioPedidoDetalle key={pedidoId} pedidoId={pedidoId} /> : <NegocioPedidosContent />}
  </NegocioLayout>
)

export default NegocioPedidos

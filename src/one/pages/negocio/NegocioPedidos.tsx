import React from 'react'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { rutaPedidoNegocio } from './_shared/rutas'
import ListaPedidos from '../../components/ListaPedidos'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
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

const NegocioPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioPedidosContent />
  </NegocioLayout>
)

export default NegocioPedidos

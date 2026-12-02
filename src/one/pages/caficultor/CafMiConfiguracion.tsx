import React from 'react'
import PortalCaficultor from '../../components/PortalCaficultor'
import { navigate } from '@/router'

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiConfiguracion: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <PortalCaficultor
      usuarioId={caficultorId}
      caficultorId={caficultorId}
      isDemo={isDemo}
      tab="configuracion"
      onTabChange={(t) => {
        const rutaPorTab: Record<string, string> = {
          inicio: '/caficultor-portal', productos: '/mis-lotes',
          pedidos: '/mis-pedidos', ofertas: '/mis-ofertas',
          muestras: '/mis-muestras', perfil: '/mi-finca',
          mi_cuenta: '/mi-cuenta', configuracion: '/mi-configuracion',
        }
        navigate(rutaPorTab[t] ?? '/caficultor-portal')
      }}
    />
  )
}

export default CafMiConfiguracion

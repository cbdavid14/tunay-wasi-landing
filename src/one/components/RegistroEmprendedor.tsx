/**
 * RegistroEmprendedor.tsx — Registro B2B comprador (buyer_b2b)
 * AUTH-05 iter.26: DEPRECADO — redirige a /login?rol=negocio (AuthScreen unificado).
 * El componente se mantiene como redirect shim para compatibilidad con rutas legacy.
 * La lógica de registro B2B vive ahora completamente en AuthScreen.tsx.
 */
import React, { useEffect } from 'react'
import { navigate } from '@/router'

// AUTH-05 iter.26: se une la lógica de registro B2B al flujo unificado de AuthScreen.
// Este shim redirige al usuario al flujo correcto en AuthScreen con ?rol=negocio.
const RegistroEmprendedor: React.FC<{ isDemo?: boolean }> = () => {
  useEffect(() => {
    // Redirigir al flujo unificado B2B en AuthScreen
    navigate('/login?rol=negocio')
  }, [])

  return (
    <div style={{
      minHeight: '100vh',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      background: 'var(--tw-bg)',
      fontFamily: 'Montserrat, sans-serif',
      color: 'var(--tw-text-muted)',
      fontSize: 12,
    }}>
      Redirigiendo...
    </div>
  )
}

export default RegistroEmprendedor

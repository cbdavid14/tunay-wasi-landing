import React from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const ConsumoInicioContent: React.FC = () => {
  const { usuario, pedidos, carritoCount } = useConsumoContext()
  const nombre = usuario?.nombre?.split(' ')[0] ?? 'bienvenido'
  const favCount = (usuario?.consumidor as any)?.favoritosIds?.length ?? 0

  return (
    <div style={{ maxWidth: 800 }}>
      {/* Bienvenida */}
      <div style={{
        background: 'linear-gradient(135deg,rgba(201,110,75,.12),rgba(143,175,138,.08))',
        border: '1px solid rgba(201,110,75,.25)', borderRadius: 14, padding: '20px 24px',
        marginBottom: 24, display: 'flex', gap: 16, alignItems: 'center',
      }}>
        <span style={{ fontSize: 36, flexShrink: 0 }}>☕</span>
        <div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4 }}>
            Hola, {nombre} 👋
          </div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            Descubre los mejores cafés directamente del productor.
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {[
          { emoji: '📦', label: 'Mis Pedidos',  value: pedidos.length.toString(),  sub: 'pedidos realizados',   href: '/consumo/mis-pedidos' },
          { emoji: '🛒', label: 'Mi Carrito',   value: carritoCount.toString(),    sub: 'productos en carrito', href: '/carrito' },
          { emoji: '❤️', label: 'Favoritos',    value: favCount > 0 ? favCount.toString() : '—', sub: favCount > 0 ? 'cafés guardados' : 'guarda tus preferidos', href: '/consumo/favoritos' },
        ].map(k => (
          <div
            key={k.label}
            onClick={() => navigate(k.href)}
            style={{
              flex: '1 1 140px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
              borderRadius: 12, padding: '14px 16px', cursor: 'pointer', transition: 'border-color .15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--tw-border)')}
          >
            <div style={{ fontSize: 20, marginBottom: 6 }}>{k.emoji}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.04em', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>{k.label}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{k.value}</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginTop: 2 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* CTAs */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          onClick={() => navigate('/consumo/mis-compras')}
          style={{ padding: '12px 24px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          📦 Ver mis pedidos
        </button>
        <button
          onClick={() => navigate('/')}
          style={{ padding: '12px 24px', borderRadius: 10, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          ☕ Explorar catálogo
        </button>
      </div>
    </div>
  )
}

const ConsumoInicio: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoInicioContent />
  </ConsumoLayout>
)

export default ConsumoInicio

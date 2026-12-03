import React from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

function formatCents(cents: number): string {
  const val = cents / 100
  return `S/ ${Number.isInteger(val) ? val.toString() : val.toFixed(2)}`
}

const NegocioInicioContent: React.FC = () => {
  const { usuario, pedidos, carritoCount, muestrasCount } = useNegocioContext()
  const nombre = usuario?.nombre?.split(' ')[0] ?? 'bienvenido'
  const nombreLocal = (usuario?.negocio as any)?.nombreLocal ?? ''

  const pedidosEntregados = pedidos.filter(p => p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok')
  const totalGastadoCents = pedidosEntregados.reduce((s, p) => s + (p.totalCents ?? 0), 0)
  const pedidosPendientes = pedidos.filter(p => p.pagoStatus === 'pendiente' && !p.cancelado).length
  const pedidosEnCamino = pedidos.filter(p => p.logisticaStatus === 'en_agencia').length

  return (
    <div style={{ maxWidth: 900 }}>
      {/* Bienvenida */}
      <div style={{
        background: 'linear-gradient(135deg,rgba(232,184,75,.08),rgba(201,110,75,.06))',
        border: '1px solid rgba(232,184,75,.3)', borderRadius: 14, padding: '20px 24px',
        marginBottom: 24, display: 'flex', gap: 16, alignItems: 'center',
      }}>
        <span style={{ fontSize: 36, flexShrink: 0 }}>🏢</span>
        <div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4 }}>
            Hola, {nombre} {nombreLocal ? `· ${nombreLocal}` : ''} 👋
          </div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            Accede a lotes de café directamente del productor.
          </div>
        </div>
      </div>

      {/* Alertas activas */}
      {(pedidosPendientes > 0 || pedidosEnCamino > 0) && (
        <div style={{ marginBottom: 20, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {pedidosPendientes > 0 && (
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>⏳</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {pedidosPendientes} pedido{pedidosPendientes > 1 ? 's' : ''} esperando voucher de pago
              </span>
              <button onClick={() => navigate('/negocio/mis-compras')} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(232,184,75,.4)', background: 'transparent', color: '#c9a060', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                Ver →
              </button>
            </div>
          )}
          {pedidosEnCamino > 0 && (
            <div style={{ padding: '10px 16px', borderRadius: 10, background: 'rgba(100,140,200,.07)', border: '1px solid rgba(100,140,200,.22)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <span>🚚</span>
              <span style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {pedidosEnCamino} pedido{pedidosEnCamino > 1 ? 's' : ''} en camino
              </span>
              <button onClick={() => navigate('/negocio/mis-compras')} style={{ padding: '5px 12px', borderRadius: 7, border: '1px solid rgba(100,140,200,.3)', background: 'transparent', color: '#7090c0', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                Ver →
              </button>
            </div>
          )}
        </div>
      )}

      {/* KPIs */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {[
          { emoji: '📦', label: 'Mis Compras',   value: pedidos.length.toString(),         sub: 'pedidos realizados',    href: '/negocio/mis-compras' },
          { emoji: '💰', label: 'Total gastado',  value: formatCents(totalGastadoCents),    sub: 'pedidos entregados',    href: '/negocio/mis-compras' },
          { emoji: '🛒', label: 'Mi Carrito',     value: carritoCount.toString(),           sub: 'ítems en carrito',      href: '/carrito' },
          { emoji: '🧪', label: 'Muestras',       value: muestrasCount > 0 ? muestrasCount.toString() : '—', sub: muestrasCount > 0 ? 'activas' : 'solicitar muestras', href: '/negocio/muestras' },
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
            <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{k.value}</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginTop: 2 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* CTAs */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        <button
          onClick={() => navigate('/')}
          style={{ padding: '12px 24px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          🔍 Explorar lotes disponibles
        </button>
        <button
          onClick={() => navigate('/negocio/mis-compras')}
          style={{ padding: '12px 24px', borderRadius: 10, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          📦 Mis compras
        </button>
      </div>
    </div>
  )
}

const NegocioInicio: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioInicioContent />
  </NegocioLayout>
)

export default NegocioInicio

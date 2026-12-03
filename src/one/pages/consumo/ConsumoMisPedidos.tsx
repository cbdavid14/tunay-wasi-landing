import React from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

function formatCents(cents: number): string {
  const val = cents / 100
  return `S/ ${Number.isInteger(val) ? val.toString() : val.toFixed(2)}`
}

function estadoLabel(p: any): { label: string; color: string } {
  if (p.cancelado) return { label: 'Cancelado', color: '#c95a4b' }
  if (p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok') return { label: 'Entregado', color: '#5a9e6e' }
  if (p.logisticaStatus === 'en_agencia') return { label: 'En camino', color: '#4a90c4' }
  if (p.pagoStatus === 'pendiente') return { label: 'Pago pendiente', color: '#e8b84b' }
  return { label: 'En proceso', color: 'var(--tw-text-muted)' }
}

const ConsumoMisPedidosContent: React.FC = () => {
  const { pedidos } = useConsumoContext()
  const pedidosActivos = pedidos.filter(p => !p.cancelado)

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
          Mis Pedidos
        </h1>
        <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: 0 }}>
          Historial y seguimiento de tus compras
        </p>
      </div>

      {pedidosActivos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 12 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📦</div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>No tienes pedidos aún</div>
          <div>Explora el catálogo y haz tu primera compra</div>
          <button onClick={() => navigate('/')} style={{
            marginTop: 16, padding: '8px 20px', background: 'var(--tw-terra)', color: '#fff',
            border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
          }}>Ver catálogo</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {pedidosActivos.map(p => {
            const { label, color } = estadoLabel(p)
            return (
              <div key={p.id} style={{
                background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
                borderRadius: 10, padding: '14px 16px',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12,
              }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                    {(p as any).nombreProducto ?? 'Pedido'}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                    {(p as any).cantidadKg ?? '—'} kg · {formatCents(p.totalCents ?? 0)}
                  </div>
                </div>
                <span style={{
                  fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20,
                  background: `${color}22`, color, fontFamily: 'Montserrat, sans-serif',
                }}>{label}</span>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

const ConsumoMisPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoMisPedidosContent />
  </ConsumoLayout>
)

export default ConsumoMisPedidos

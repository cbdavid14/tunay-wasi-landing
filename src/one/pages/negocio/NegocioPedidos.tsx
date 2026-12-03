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

function estadoLabel(p: any): { label: string; color: string } {
  if (p.cancelado) return { label: 'Cancelado', color: '#c95a4b' }
  if (p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok') return { label: 'Entregado', color: '#5a9e6e' }
  if (p.logisticaStatus === 'en_agencia') return { label: 'En camino', color: '#4a90c4' }
  if (p.pagoStatus === 'pendiente') return { label: 'Pago pendiente', color: '#e8b84b' }
  return { label: 'En proceso', color: 'var(--tw-text-muted)' }
}

const NegocioPedidosContent: React.FC = () => {
  const { pedidos } = useNegocioContext()
  const pedidosActivos = pedidos.filter(p => !p.cancelado)
  const cancelados = pedidos.filter(p => p.cancelado)

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
          Pedidos
        </h1>
        <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: 0 }}>
          Historial y seguimiento de tus pedidos de café
        </p>
      </div>

      {pedidos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 12 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>📦</div>
          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13 }}>Sin pedidos aún</div>
          <div>Explora el catálogo y haz tu primer pedido al por mayor</div>
          <button onClick={() => navigate('/')} style={{
            marginTop: 16, padding: '9px 22px', background: 'var(--tw-terra)', color: '#fff',
            border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
          }}>Ver catálogo</button>
        </div>
      ) : (
        <>
          {pedidosActivos.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>
                Activos ({pedidosActivos.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {pedidosActivos.map(p => {
                  const { label, color } = estadoLabel(p)
                  const fecha = p.createdAt ? new Date(p.createdAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                  return (
                    <div key={p.id} style={{
                      background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
                      borderRadius: 10, padding: '14px 16px',
                      display: 'flex', alignItems: 'center', gap: 14,
                    }}>
                      <span style={{ fontSize: 22, flexShrink: 0 }}>☕</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                          {(p as any).nombreProducto ?? 'Pedido'}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                          {fecha} · {(p as any).cantidadKg ? `${(p as any).cantidadKg} kg` : ''} · {formatCents(p.totalCents ?? 0)}
                        </div>
                      </div>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, flexShrink: 0,
                        background: `${color}22`, color, fontFamily: 'Montserrat, sans-serif',
                      }}>{label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {cancelados.length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>
                Cancelados ({cancelados.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: 0.6 }}>
                {cancelados.map(p => {
                  const fecha = p.createdAt ? new Date(p.createdAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                  return (
                    <div key={p.id} style={{
                      background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
                      borderRadius: 10, padding: '14px 16px',
                      display: 'flex', alignItems: 'center', gap: 14,
                    }}>
                      <span style={{ fontSize: 22, flexShrink: 0 }}>☕</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                          {(p as any).nombreProducto ?? 'Pedido'}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                          {fecha} · {formatCents(p.totalCents ?? 0)}
                        </div>
                      </div>
                      <span style={{ fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, flexShrink: 0, background: '#c95a4b22', color: '#c95a4b', fontFamily: 'Montserrat, sans-serif' }}>Cancelado</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const NegocioPedidos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioPedidosContent />
  </NegocioLayout>
)

export default NegocioPedidos

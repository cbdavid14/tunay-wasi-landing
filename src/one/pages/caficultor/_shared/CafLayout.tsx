import React, { createContext, useContext } from 'react'
import { useCaficultor, type CaficultorContextValue, type ToastMsg } from '../../../hooks/useCaficultor'
import CafSidebar, { CAF_SIDEBAR_CSS, type CafTab } from './CafSidebar'

// ─── Contexto compartido ──────────────────────────────────────────────────────
const CaficultorContext = createContext<CaficultorContextValue | null>(null)

export function useCaficultorContext(): CaficultorContextValue {
  const ctx = useContext(CaficultorContext)
  if (!ctx) throw new Error('useCaficultorContext debe usarse dentro de CafLayout')
  return ctx
}

// ─── Toast UI ─────────────────────────────────────────────────────────────────
const ToastContainer: React.FC<{ toasts: ToastMsg[] }> = ({ toasts }) => {
  if (!toasts.length) return null
  return (
    <div style={{ position: 'fixed', bottom: 24, left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', gap: 8, zIndex: 9999, pointerEvents: 'none' }}>
      {toasts.map(t => (
        <div key={t.id} style={{
          padding: '10px 20px', borderRadius: 10, fontSize: 13, fontWeight: 600,
          background: t.tipo === 'error' ? '#c95a4b' : t.tipo === 'info' ? '#4a90c4' : 'var(--tw-sage)',
          color: '#fff', boxShadow: '0 4px 16px rgba(0,0,0,.18)', pointerEvents: 'auto',
          fontFamily: 'Montserrat, sans-serif',
        }}>
          {t.tipo === 'ok' ? '✓ ' : t.tipo === 'error' ? '✕ ' : 'ℹ '}{t.text}
        </div>
      ))}
    </div>
  )
}

// ─── CafLayout ────────────────────────────────────────────────────────────────
interface CafLayoutProps {
  caficultorId: string
  isDemo?: boolean
  activeTab: CafTab
  children: React.ReactNode
}

export const CafLayout: React.FC<CafLayoutProps> = ({ caficultorId, isDemo = false, activeTab, children }) => {
  const ctx = useCaficultor(caficultorId, isDemo)

  const badgeLotes = ctx.productos.length
  const badgeVentas = ctx.pedidos.filter(p => (p.pagoStatus as string) === 'voucher_subido').length

  return (
    <CaficultorContext.Provider value={ctx}>
      <style>{CAF_SIDEBAR_CSS}</style>
      <div style={{ display: 'flex', minHeight: 'calc(100vh - 52px)', background: 'var(--tw-bg)' }}>
        <CafSidebar
          tab={activeTab}
          caficultor={ctx.caficultor}
          badgeLotes={badgeLotes}
          badgeVentas={badgeVentas}
          preciosPergamino={ctx.preciosPergamino}
        />
        <main style={{ flex: 1, minWidth: 0, overflowX: 'hidden' }}>
          {ctx.estadoKyc === 'PENDING_REVIEW' && activeTab !== 'inicio' && (
            <div style={{
              display: 'flex', alignItems: 'center', gap: 10,
              padding: '10px 14px', borderRadius: 10,
              background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)',
              margin: '16px 16px 0', fontSize: 12,
            }}>
              <span style={{ fontSize: 16, flexShrink: 0 }}>⏳</span>
              <span style={{ color: 'var(--tw-text-muted)', flex: 1 }}>
                Cuenta en revisión — el botón "Publicar" queda bloqueado hasta aprobación.
              </span>
              <a
                href="/caficultor-portal"
                style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: 'rgba(232,184,75,.2)', color: '#c9a060', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap', textDecoration: 'none' }}
              >
                Ver pasos →
              </a>
            </div>
          )}
          <div style={{ padding: '16px 16px 40px' }}>
            {children}
          </div>
        </main>
        <ToastContainer toasts={ctx.toasts} />
      </div>
    </CaficultorContext.Provider>
  )
}

export default CafLayout

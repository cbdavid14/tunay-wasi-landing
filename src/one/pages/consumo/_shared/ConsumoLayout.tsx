import React, { createContext, useContext } from 'react'
import { usePortalNegocio, type PortalNegocioContextValue, type ToastMsg } from '../../../hooks/usePortalNegocio'

// ─── Contexto ────────────────────────────────────────────────────────────────
const ConsumoContext = createContext<PortalNegocioContextValue | null>(null)

export function useConsumoContext(): PortalNegocioContextValue {
  const ctx = useContext(ConsumoContext)
  if (!ctx) throw new Error('useConsumoContext debe usarse dentro de ConsumoLayout')
  return ctx
}

// ─── Toast UI ────────────────────────────────────────────────────────────────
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

// ─── Layout ───────────────────────────────────────────────────────────────────
interface ConsumoLayoutProps {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  children: React.ReactNode
}

export const ConsumoLayout: React.FC<ConsumoLayoutProps> = ({ usuarioId, isDemo = false, children }) => {
  const ctx = usePortalNegocio(usuarioId, isDemo)

  return (
    <ConsumoContext.Provider value={ctx}>
      <div style={{ background: 'var(--tw-bg)', minHeight: 'calc(100vh - 52px)' }}>
        <main className="po-marco" style={{ minWidth: 0, padding: '24px 28px 48px', boxSizing: 'border-box' }}>
          {ctx.loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
              <div style={{ width: 28, height: 28, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : children}
        </main>
      </div>
      <ToastContainer toasts={ctx.toasts} />
    </ConsumoContext.Provider>
  )
}

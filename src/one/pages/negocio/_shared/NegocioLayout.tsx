import React, { createContext, useContext, useState } from 'react'
import { navigate } from '@/router'
import { NavIcon } from '@/shared/NavIcon'
import { usePortalNegocio, type PortalNegocioContextValue, type ToastMsg } from '../../../hooks/usePortalNegocio'

// ─── Contexto ────────────────────────────────────────────────────────────────
const NegocioContext = createContext<PortalNegocioContextValue | null>(null)

export function useNegocioContext(): PortalNegocioContextValue {
  const ctx = useContext(NegocioContext)
  if (!ctx) throw new Error('useNegocioContext debe usarse dentro de NegocioLayout')
  return ctx
}

// ─── Toast UI ────────────────────────────────────────────────────────────────
const ToastContainer: React.FC<{ toasts: ToastMsg[] }> = ({ toasts }) => {
  if (!toasts.length) return null
  return (
    <div style={{ position: 'fixed', bottom: 'calc(24px + env(safe-area-inset-bottom, 0px))', left: '50%', transform: 'translateX(-50%)', display: 'flex', flexDirection: 'column', gap: 8, zIndex: 9999, pointerEvents: 'none' }}>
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
interface NegocioLayoutProps {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  children: React.ReactNode
}

export const NegocioLayout: React.FC<NegocioLayoutProps> = ({ usuarioId, isDemo = false, children }) => {
  const ctx = usePortalNegocio(usuarioId, isDemo)
  const pendingApproval = ctx.usuario?.empresa?.estadoAprobacion === 'PENDING_APPROVAL'
  const emp = ctx.usuario?.empresa
  const todoCompleto = !!(emp?.ruc && emp?.razonSocial && emp?.docs?.enviadoAt && emp?.cuentaBancaria?.numeroCuenta && emp?.contratoFirmadoAt)

  return (
    <NegocioContext.Provider value={ctx}>
      <div style={{ background: 'var(--tw-bg)', minHeight: 'calc(100dvh - 52px)' }}>
        <main className="po-marco" style={{ minWidth: 0, padding: 'clamp(16px, 4vw, 24px) clamp(12px, 4vw, 28px) 48px', boxSizing: 'border-box' }}>
          {pendingApproval && todoCompleto && (
            <div style={{
              marginBottom: 20, padding: '12px 16px', borderRadius: 10,
              background: 'rgba(37,168,85,.06)', border: '1px solid rgba(37,168,85,.25)',
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <span style={{ fontSize: 16 }}>⏳</span>
              <div style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                <strong style={{ color: '#25a855' }}>Documentación enviada · En revisión</strong> — Tu solicitud está siendo evaluada. Recibirás acceso completo en ≤24h hábiles.
              </div>
            </div>
          )}
          {pendingApproval && !todoCompleto && (
            <div style={{
              marginBottom: 20, padding: '12px 16px', borderRadius: 10,
              background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.25)',
              display: 'flex', alignItems: 'center', gap: 10,
            }}>
              <span style={{ fontSize: 16 }}>🏢</span>
              <div style={{ flex: 1, fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                <strong style={{ color: 'var(--tw-terra)' }}>Completa tu documentación</strong> — Puedes explorar el catálogo mayorista ahora. Para confirmar tu primer pedido necesitarás RUC y documentación en el checkout.
              </div>
            </div>
          )}
          {ctx.loading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 200 }}>
              <div style={{ width: 28, height: 28, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
              <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
            </div>
          ) : children}
        </main>
      </div>
      <ToastContainer toasts={ctx.toasts} />
    </NegocioContext.Provider>
  )
}

// supress unused import warnings — navigate/NavIcon/useState used by pages that import from here
void navigate; void NavIcon; void useState

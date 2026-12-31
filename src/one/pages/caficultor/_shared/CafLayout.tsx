import React, { createContext, useContext, useState, useCallback, useRef } from 'react'
import { useCaficultor, type CaficultorContextValue, type ToastMsg } from '../../../hooks/useCaficultor'
import type { CafTab } from './CafSidebar'
import { navigate } from '@/router'

// ─── Contexto caficultor ──────────────────────────────────────────────────────
const CaficultorContext = createContext<CaficultorContextValue | null>(null)

export function useCaficultorContext(): CaficultorContextValue {
  const ctx = useContext(CaficultorContext)
  if (!ctx) throw new Error('useCaficultorContext debe usarse dentro de CafLayout')
  return ctx
}

// ─── Contexto drawer ─────────────────────────────────────────────────────────
interface DrawerCtx {
  /** `ancho`: ancho del drawer en px (380 por defecto). */
  openDrawer: (content: React.ReactNode, title: string, subtitle?: string, ancho?: number) => void
  closeDrawer: () => void
}
const DrawerContext = createContext<DrawerCtx>({ openDrawer: () => {}, closeDrawer: () => {} })
export function useDrawer() { return useContext(DrawerContext) }

// ─── Toast UI ─────────────────────────────────────────────────────────────────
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

// ─── CafLayout ────────────────────────────────────────────────────────────────
interface CafLayoutProps {
  caficultorId: string
  isDemo?: boolean
  activeTab: CafTab
  slim?: boolean
  children: React.ReactNode
}

export const CafLayout: React.FC<CafLayoutProps> = ({ caficultorId, isDemo = false, activeTab, slim = false, children }) => {
  const ctx = useCaficultor(caficultorId, isDemo, slim)
  const enRev = ctx.estadoCuenta === 'EN_REVISION'
  const pendiente = enRev || ctx.estadoCuenta === 'INCOMPLETO'
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [drawerTitle, setDrawerTitle] = useState('')
  const [drawerSub, setDrawerSub] = useState('')
  const [drawerContent, setDrawerContent] = useState<React.ReactNode>(null)
  const [drawerAncho, setDrawerAncho] = useState(380)
  // Cada apertura monta el contenido de nuevo (si no, al reabrir el mismo formulario conservaría el estado viejo)
  const [drawerKey, setDrawerKey] = useState(0)
  const contenedorRef = useRef<HTMLDivElement>(null)

  const openDrawer = useCallback((content: React.ReactNode, title: string, subtitle = '', ancho = 380) => {
    setDrawerContent(content)
    // En pantallas angostas el drawer cubre la pantalla (ver .po-panel); en celular, a todo el ancho
    const vista = document.documentElement.clientWidth
    const disponible = vista <= 860 ? vista : contenedorRef.current?.clientWidth || vista
    setDrawerAncho(vista <= 600 ? vista : Math.min(ancho, disponible))
    setDrawerKey(k => k + 1)
    setDrawerTitle(title)
    setDrawerSub(subtitle)
    setDrawerOpen(true)
  }, [])

  const closeDrawer = useCallback(() => {
    setDrawerOpen(false)
  }, [])

  return (
    <CaficultorContext.Provider value={ctx}>
      <DrawerContext.Provider value={{ openDrawer, closeDrawer }}>
        <div ref={contenedorRef} style={{ display: 'flex', background: 'var(--tw-bg)', minHeight: 'calc(100dvh - 52px)', position: 'relative', overflow: 'hidden' }}>
          {/* Contenido principal */}
          <div style={{ flex: 1, minWidth: 0, overflow: 'hidden' }}>
            {pendiente && activeTab !== 'inicio' && activeTab !== 'mi_cuenta' && (
              <div style={{
                display: 'flex', alignItems: 'center', gap: 10,
                padding: '10px 14px', borderRadius: 10,
                background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)',
                margin: '16px 16px 0', fontSize: 12,
              }}>
                <span style={{ fontSize: 16, flexShrink: 0 }}>{enRev ? '⏳' : '📝'}</span>
                <span style={{ color: 'var(--tw-text-muted)', flex: 1 }}>
                  {enRev ? 'Tu cuenta está en revisión. Podrás publicar cuando la aprobemos.' : 'Te faltan datos. Completa los 3 pasos para que revisemos tu cuenta y puedas publicar.'}
                </span>
                <a
                  href="/inicio"
                  onClick={(e) => { e.preventDefault(); navigate('/inicio') }}
                  style={{ padding: '4px 10px', borderRadius: 6, border: 'none', background: 'rgba(232,184,75,.2)', color: '#c9a060', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap', textDecoration: 'none' }}
                >
                  Ver pasos →
                </a>
              </div>
            )}
            <div className="po-marco" style={{ maxWidth: 1380, margin: '0 auto', width: '100%', padding: '16px 18px 40px', boxSizing: 'border-box' }}>
              {children}
            </div>
          </div>

          {/* Drawer derecho */}
          <div className="po-panel" style={{
            width: drawerOpen ? drawerAncho : 0,
            overflow: 'hidden',
            borderLeft: drawerOpen ? '1px solid var(--tw-border)' : 'none',
            background: 'var(--tw-card)',
            transition: 'width .22s cubic-bezier(.4,0,.2,1)',
            flexShrink: 0,
            display: 'flex',
            flexDirection: 'column',
            height: 'calc(100dvh - 52px)',
            position: 'sticky',
            top: 0,
          }}>
            <div style={{ width: drawerAncho, display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
              {/* Head */}
              <div style={{ display: 'flex', alignItems: 'center', padding: '16px 20px', borderBottom: '1px solid var(--tw-border)', flexShrink: 0 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{drawerTitle}</div>
                  {drawerSub && <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 1 }}>{drawerSub}</div>}
                </div>
                <div
                  onClick={closeDrawer}
                  style={{ cursor: 'pointer', fontSize: 18, color: 'var(--tw-text-muted)', lineHeight: 1, padding: 2 }}
                >
                  ✕
                </div>
              </div>
              {/* Body */}
              <div style={{ flex: 1, overflowY: 'auto', padding: '20px' }}>
                <React.Fragment key={drawerKey}>{drawerContent}</React.Fragment>
              </div>
            </div>
          </div>
        </div>
        <ToastContainer toasts={ctx.toasts} />
      </DrawerContext.Provider>
    </CaficultorContext.Provider>
  )
}

export default CafLayout

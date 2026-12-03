import React, { createContext, useContext } from 'react'
import { navigate } from '@/router'
import { NavIcon } from '@/shared/NavIcon'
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

// ─── Sidebar B2C ─────────────────────────────────────────────────────────────
const CSS = `
  .consumo-sidebar {
    width: 220px; flex-shrink: 0;
    background: var(--tw-card); border-right: 1px solid var(--tw-border);
    display: flex; flex-direction: column; overflow-y: auto;
    position: sticky; top: 52px; height: calc(100vh - 52px);
  }
  @media (max-width: 899px) { .consumo-sidebar { display: none; } }
  .consumo-nav-section {
    font-size: 8px; font-weight: 700; color: var(--tw-text-muted);
    text-transform: uppercase; letter-spacing: .1em; padding: 12px 16px 6px;
  }
  .consumo-nav-item {
    display: flex; align-items: center; gap: 10px; padding: 10px 16px;
    font-size: 12px; font-weight: 600; color: var(--tw-text-muted);
    cursor: pointer; transition: background .1s, color .1s;
    border-left: 3px solid transparent; user-select: none;
    background: transparent; border-top: none; border-right: none; border-bottom: none;
    width: 100%; text-align: left; font-family: Montserrat, sans-serif;
    text-decoration: none;
  }
  .consumo-nav-item:hover { background: rgba(201,110,75,.06); color: var(--tw-text); }
  .consumo-nav-item.active { background: rgba(201,110,75,.1); color: var(--tw-terra); border-left-color: var(--tw-terra); }
  .consumo-nav-item .n-ico { width: 18px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .consumo-badge {
    margin-left: auto; padding: 1px 6px; border-radius: 8px;
    background: rgba(201,110,75,.15); color: var(--tw-terra);
    font-size: 9px; font-weight: 700;
  }
`

interface SidebarProps {
  currentPath: string
  carritoCount: number
  nombreUsuario: string
  region?: string
}

const ConsumoSidebar: React.FC<SidebarProps> = ({ currentPath, carritoCount, nombreUsuario, region }) => {
  const navItem = (href: string, icon: React.ReactNode, label: string, badge?: number) => {
    const active = currentPath === href
    return (
      <a
        key={href}
        className={`consumo-nav-item${active ? ' active' : ''}`}
        href={href}
        onClick={e => { e.preventDefault(); navigate(href) }}
      >
        <span className="n-ico">{icon}</span>
        {label}
        {badge !== undefined && badge > 0 && <span className="consumo-badge">{badge}</span>}
      </a>
    )
  }

  return (
    <aside className="consumo-sidebar">
      <style>{CSS}</style>
      <div style={{ padding: 16, borderBottom: '1px solid var(--tw-border)' }}>
        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 1 }}>{nombreUsuario}</div>
        {region && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{region}</div>}
      </div>

      <div className="consumo-nav-section">Tienda</div>
      {navItem('/consumo/inicio', <NavIcon name="home" size={15} />, 'Inicio')}
      {navItem('/', <NavIcon name="coffee" size={15} />, 'Catálogo')}

      <div className="consumo-nav-section">Mis Pedidos</div>
      {navItem('/consumo/mis-compras', <NavIcon name="package" size={15} />, 'Mis Pedidos')}
      {navItem('/carrito', <NavIcon name="cart" size={15} />, 'Mi Carrito', carritoCount)}
      {navItem('/consumo/favoritos', <NavIcon name="star" size={15} />, 'Favoritos')}

      <div className="consumo-nav-section">Cuenta</div>
      {navItem('/consumo/mi-cuenta', <NavIcon name="person" size={15} />, 'Mi Perfil')}
      {navItem('/consumo/mi-configuracion', <NavIcon name="settings" size={15} />, 'Configuración')}

      <div className="consumo-nav-section">Explorar</div>
      {navItem('/caficultores', <NavIcon name="plant" size={15} />, 'Caficultores')}

      <div className="consumo-nav-section">Soporte</div>
      {navItem('/soporte', <NavIcon name="chat" size={15} />, 'Asesor')}
      {navItem('/docs', <NavIcon name="book" size={15} />, 'Guías y Docs')}
    </aside>
  )
}

// ─── Layout ───────────────────────────────────────────────────────────────────
interface ConsumoLayoutProps {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
  children: React.ReactNode
}

export const ConsumoLayout: React.FC<ConsumoLayoutProps> = ({ usuarioId, isDemo = false, currentPath, children }) => {
  const ctx = usePortalNegocio(usuarioId, isDemo)

  return (
    <ConsumoContext.Provider value={ctx}>
      <div style={{ display: 'flex', background: 'var(--tw-bg)', minHeight: 'calc(100vh - 52px)' }}>
        <ConsumoSidebar
          currentPath={currentPath}
          carritoCount={ctx.carritoCount}
          nombreUsuario={ctx.usuario?.nombre ?? '—'}
          region={ctx.usuario?.negocio?.distritoLocal}
        />
        <main style={{ flex: 1, minWidth: 0, padding: '24px 28px 48px', boxSizing: 'border-box' }}>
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

export default ConsumoLayout

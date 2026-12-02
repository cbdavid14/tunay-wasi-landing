import React from 'react'
import type { CaficultorONE } from '../../../types'

export type CafTab = 'inicio' | 'productos' | 'pedidos' | 'ofertas' | 'muestras' | 'perfil' | 'mi_cuenta' | 'configuracion'

interface Props {
  tab: CafTab
  caficultor: CaficultorONE | null
  badgeLotes?: number
  badgeVentas?: number
  preciosPergamino?: { pergaminoSolKg: number } | null
}

export const CAF_SIDEBAR_CSS = `
  .caf-sidebar {
    width: 220px; flex-shrink: 0;
    background: var(--tw-card); border-right: 1px solid var(--tw-border);
    display: flex; flex-direction: column; overflow-y: auto;
    position: sticky; top: 52px; height: calc(100vh - 52px);
  }
  @media (max-width: 899px) { .caf-sidebar { display: none; } }

  .caf-user-mini { padding: 16px; border-bottom: 1px solid var(--tw-border); }
  .caf-user-name { font-size: 12px; font-weight: 700; color: var(--tw-text); margin-bottom: 1px; }
  .caf-user-phone { font-size: 9px; color: var(--tw-text-muted); }

  .caf-nav-section {
    font-size: 8px; font-weight: 700; color: var(--tw-text-muted);
    text-transform: uppercase; letter-spacing: .1em; padding: 12px 16px 6px;
  }
  .caf-nav-item {
    display: flex; align-items: center; gap: 10px; padding: 10px 16px;
    font-size: 12px; font-weight: 600; color: var(--tw-text-muted);
    cursor: pointer; transition: background .1s, color .1s;
    border-left: 3px solid transparent; user-select: none;
    background: transparent; border-top: none; border-right: none; border-bottom: none;
    width: 100%; text-align: left; font-family: Montserrat, sans-serif;
    text-decoration: none;
  }
  .caf-nav-item:hover { background: rgba(201,110,75,.06); color: var(--tw-text); }
  .caf-nav-item.active { background: rgba(201,110,75,.1); color: var(--tw-terra); border-left-color: var(--tw-terra); }
  .caf-nav-item .caf-ico { font-size: 15px; width: 18px; text-align: center; flex-shrink: 0; }
  .caf-badge {
    margin-left: auto; padding: 1px 6px; border-radius: 8px;
    background: rgba(201,110,75,.15); color: var(--tw-terra);
    font-size: 9px; font-weight: 700;
  }
  .caf-badge-red {
    margin-left: auto; padding: 1px 6px; border-radius: 8px;
    background: rgba(233,92,92,.12); color: #e95c5c;
    font-size: 9px; font-weight: 700;
  }
  .caf-sidebar-price {
    padding: 14px 16px; border-top: 1px solid var(--tw-border); margin-top: auto;
  }
`

const CafSidebar: React.FC<Props> = ({ tab, caficultor, badgeLotes = 0, badgeVentas = 0, preciosPergamino }) => {
  return (
    <aside className="caf-sidebar">
      {/* Cabecera usuario */}
      <div className="caf-user-mini">
        <div className="caf-user-name">{caficultor?.nombre ?? '—'}</div>
        <div className="caf-user-phone">{caficultor?.region ?? ''}</div>
      </div>

      {/* PRINCIPAL */}
      <div className="caf-nav-section">Principal</div>
      <a className={`caf-nav-item${tab === 'inicio' ? ' active' : ''}`} href="/caficultor-portal">
        <span className="caf-ico">🏠</span>Inicio
      </a>
      <a className={`caf-nav-item${tab === 'productos' ? ' active' : ''}`} href="/mis-lotes">
        <span className="caf-ico">☕</span>Mis Lotes
        {badgeLotes > 0 && <span className="caf-badge">{badgeLotes}</span>}
      </a>
      <span className="caf-nav-item" style={{ cursor: 'default', pointerEvents: 'none' }}>
        <span className="caf-ico">📦</span>Mis Ventas
      </span>
      {/* Sub-items Mis Ventas */}
      <a className={`caf-nav-item${tab === 'pedidos' ? ' active' : ''}`}
        style={{ paddingLeft: 38, fontSize: 11 }} href="/mis-pedidos">
        <span className="caf-ico" style={{ fontSize: 13 }}>📦</span>Pedidos
        {badgeVentas > 0 && <span className="caf-badge-red">{badgeVentas}</span>}
      </a>
      <a className={`caf-nav-item${tab === 'ofertas' ? ' active' : ''}`}
        style={{ paddingLeft: 38, fontSize: 11 }} href="/mis-ofertas">
        <span className="caf-ico" style={{ fontSize: 13 }}>🤝</span>Ofertas B2B
      </a>
      <a className={`caf-nav-item${tab === 'muestras' ? ' active' : ''}`}
        style={{ paddingLeft: 38, fontSize: 11 }} href="/mis-muestras">
        <span className="caf-ico" style={{ fontSize: 13 }}>🧪</span>Muestras
      </a>

      {/* MI PERFIL */}
      <div className="caf-nav-section">Mi Perfil</div>
      <a className={`caf-nav-item${tab === 'perfil' ? ' active' : ''}`} href="/mi-finca">
        <span className="caf-ico">🌾</span>Mi Finca
      </a>
      <a className={`caf-nav-item${tab === 'mi_cuenta' ? ' active' : ''}`} href="/mi-cuenta">
        <span className="caf-ico">👤</span>Mi Cuenta
      </a>
      <a className={`caf-nav-item${tab === 'configuracion' ? ' active' : ''}`} href="/mi-configuracion">
        <span className="caf-ico">⚙️</span>Configuración
      </a>

      {/* EXPLORAR */}
      <div className="caf-nav-section">Explorar</div>
      <a className="caf-nav-item" href="/">
        <span className="caf-ico">☕</span>Catálogo
      </a>
      <a className="caf-nav-item" href="/caficultores">
        <span className="caf-ico">🌱</span>Caficultores
      </a>

      {/* SOPORTE */}
      <div className="caf-nav-section">Soporte</div>
      <a className="caf-nav-item" href="/soporte">
        <span className="caf-ico">💬</span>Asesor
      </a>
      <a className="caf-nav-item" href="/docs">
        <span className="caf-ico">📖</span>Guías y Docs
      </a>

      {/* Precio del día */}
      <div className="caf-sidebar-price">
        <div style={{ fontSize: 8, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 6 }}>📈 Precio hoy</div>
        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--tw-text)' }}>
          S/. {((preciosPergamino?.pergaminoSolKg ?? 8.5) * 46).toFixed(0)}{' '}
          <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--tw-text-muted)' }}>/ qq</span>
        </div>
        <div style={{ fontSize: 9, color: '#8faf8a', marginTop: 2 }}>pergamino húmedo</div>
      </div>
    </aside>
  )
}

export default CafSidebar

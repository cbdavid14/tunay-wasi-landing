import React, { useState, useRef, useEffect } from 'react'
import { navigate } from '@/router'
import { NavIcon } from '@/shared/NavIcon'

type TabId = 'todos' | 'pedidos' | 'ofertas' | 'pagos' | 'sistema'

interface Notif {
  id: string
  tipo: 'pedido' | 'oferta' | 'pago' | 'sistema' | 'stock'
  ico: string
  titulo: string
  cuerpo: string
  accion: string
  accionLabel: string
  tiempo: string
  grupo: 'Hoy' | 'Ayer' | 'Esta semana'
  leida: boolean
}

const NOTIFS_DEMO: Notif[] = [
  { id: 'n1', tipo: 'pago',    ico: '💰', titulo: 'Pago liberado — S/ 1,368.00',           cuerpo: 'Tu pedido #TW-2847 fue confirmado como entregado. Puedes descargar tu factura.',              accion: '/negocio/mis-compras', accionLabel: 'Ver pedido →',    tiempo: 'hace 1 h',  grupo: 'Hoy',        leida: false },
  { id: 'n2', tipo: 'oferta',  ico: '🤝', titulo: 'Respuesta a tu oferta — Bourbon Natural', cuerpo: 'María Lucía aceptó tu oferta de S/ 48.00/kg · 25 kg. Tienes 48 h para confirmar el pedido.',  accion: '/negocio/mis-compras', accionLabel: 'Ver cotización →', tiempo: 'hace 3 h',  grupo: 'Hoy',        leida: false },
  { id: 'n3', tipo: 'pedido',  ico: '📦', titulo: 'Pedido #TW-2851 en camino',               cuerpo: 'Tu pedido de Gesha Lavado · 5 kg fue despachado por Ana Torres. Número de guía: OLV-394812',  accion: '/negocio/mis-compras', accionLabel: 'Ver pedido →',    tiempo: 'hace 5 h',  grupo: 'Hoy',        leida: false },
  { id: 'n4', tipo: 'stock',   ico: '⚠️', titulo: 'Stock bajo — Gesha Lavado',               cuerpo: 'Quedan solo 2.5 kg del lote que sigues. ¿Quieres añadir más al carrito?',                     accion: '/',                    accionLabel: 'Ver producto →',  tiempo: 'ayer',      grupo: 'Ayer',       leida: false },
  { id: 'n5', tipo: 'pedido',  ico: '📦', titulo: 'Pedido #TW-2847 confirmado',               cuerpo: 'El caficultor aceptó tu pedido y prepara el despacho. Tiempo estimado: 2 días.',                accion: '/negocio/mis-compras', accionLabel: 'Ver pedido →',    tiempo: 'ayer',      grupo: 'Ayer',       leida: true  },
  { id: 'n6', tipo: 'sistema', ico: '⚙️', titulo: 'Tu cuenta fue verificada',                 cuerpo: 'Tu perfil B2B fue aprobado. Ya puedes hacer ofertas de precio negociable y comprar café verde granel.', accion: '/negocio/mi-empresa', accionLabel: 'Ver perfil →',   tiempo: 'esta semana', grupo: 'Esta semana', leida: true },
]

const TAB_FILTERS: { id: TabId; label: string }[] = [
  { id: 'todos',    label: 'Todos' },
  { id: 'pedidos',  label: '📦 Pedidos' },
  { id: 'ofertas',  label: '🤝 Ofertas' },
  { id: 'pagos',    label: '💰 Pagos' },
  { id: 'sistema',  label: '⚙️ Sistema' },
]

function tipoToTab(tipo: Notif['tipo']): TabId {
  if (tipo === 'pedido') return 'pedidos'
  if (tipo === 'oferta') return 'ofertas'
  if (tipo === 'pago')   return 'pagos'
  if (tipo === 'stock')  return 'pedidos'
  return 'sistema'
}

interface Props {
  usuarioId?: string
}

const NegocioBellNotificaciones: React.FC<Props> = () => {
  const [abierto, setAbierto] = useState(false)
  const [tab, setTab]         = useState<TabId>('todos')
  const [notifs, setNotifs]   = useState<Notif[]>(NOTIFS_DEMO)
  const ref = useRef<HTMLDivElement>(null)

  const noLeidas = notifs.filter(n => !n.leida).length

  const filtradas = tab === 'todos' ? notifs : notifs.filter(n => tipoToTab(n.tipo) === tab)
  const grupos = (['Hoy', 'Ayer', 'Esta semana'] as const).filter(g => filtradas.some(n => n.grupo === g))

  useEffect(() => {
    if (!abierto) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [abierto])

  const marcarTodas = () => setNotifs(p => p.map(n => ({ ...n, leida: true })))
  const marcarUna   = (id: string) => setNotifs(p => p.map(n => n.id === id ? { ...n, leida: true } : n))

  const tabSt = (id: TabId): React.CSSProperties => ({
    padding: '5px 10px', borderRadius: 20, cursor: 'pointer',
    fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: tab === id ? 700 : 500, whiteSpace: 'nowrap',
    background: tab === id ? 'var(--tw-terra)' : 'var(--tw-card)',
    color: tab === id ? '#fff' : 'var(--tw-text-muted)',
    border: tab === id ? 'none' : '1px solid var(--tw-border)',
  } as React.CSSProperties)

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      {/* Bell button */}
      <button
        onClick={() => setAbierto(o => !o)}
        style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 2, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', borderRadius: 8, color: 'var(--tw-text)' }}
        aria-label="Notificaciones"
      >
        <NavIcon name="bell" size={20} />
        {noLeidas > 0 && (
          <span style={{ position: 'absolute', top: -3, right: -3, background: 'var(--tw-terra)', color: '#fff', fontSize: 8, fontWeight: 700, borderRadius: 8, padding: '1px 5px', minWidth: 14, textAlign: 'center', lineHeight: '14px' }}>
            {noLeidas}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {abierto && (
        <div style={{
          position: 'fixed', top: 56, right: 12, width: 360, maxWidth: 'calc(100vw - 24px)',
          background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 14,
          boxShadow: '0 8px 32px rgba(0,0,0,.18)', zIndex: 500,
          display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 72px)', overflow: 'hidden',
          fontFamily: 'Montserrat, sans-serif',
        }}>
          {/* Header */}
          <div style={{ padding: '14px 16px 10px', borderBottom: '1px solid var(--tw-border)', flexShrink: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 15, fontWeight: 700, color: 'var(--tw-text)' }}>Notificaciones</span>
                {noLeidas > 0 && (
                  <span style={{ background: 'var(--tw-terra)', color: '#fff', fontSize: 9, fontWeight: 700, borderRadius: 10, padding: '2px 7px' }}>{noLeidas}</span>
                )}
              </div>
              {noLeidas > 0 && (
                <button onClick={marcarTodas} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 10, color: 'var(--tw-terra)', fontWeight: 600, fontFamily: 'Montserrat, sans-serif', padding: 0 }}>Marcar todas como leídas</button>
              )}
            </div>
            {/* Tabs */}
            <div style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 2 }}>
              {TAB_FILTERS.map(t => (
                <button key={t.id} style={tabSt(t.id)} onClick={() => setTab(t.id)}>{t.label}</button>
              ))}
            </div>
          </div>

          {/* Body */}
          <div style={{ overflowY: 'auto', flex: 1 }}>
            {filtradas.length === 0 && (
              <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--tw-text-muted)' }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>🔔</div>
                <div style={{ fontSize: 12 }}>Sin notificaciones en esta categoría</div>
              </div>
            )}
            {grupos.map(grupo => (
              <div key={grupo}>
                <div style={{ padding: '10px 16px 4px', fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em' }}>{grupo}</div>
                {filtradas.filter(n => n.grupo === grupo).map(n => (
                  <div
                    key={n.id}
                    onClick={() => { marcarUna(n.id); setAbierto(false); navigate(n.accion) }}
                    style={{
                      display: 'flex', gap: 10, padding: '10px 16px', cursor: 'pointer',
                      background: n.leida ? 'transparent' : 'rgba(var(--tw-terra-rgb, 180,100,60),.04)',
                      borderBottom: '1px solid var(--tw-border)',
                      transition: 'background 0.12s',
                    }}
                    onMouseEnter={e => (e.currentTarget.style.background = 'var(--tw-card)')}
                    onMouseLeave={e => (e.currentTarget.style.background = n.leida ? 'transparent' : 'rgba(180,100,60,.04)')}
                  >
                    <div style={{ width: 32, height: 32, borderRadius: 10, background: 'var(--tw-card)', border: '1px solid var(--tw-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>{n.ico}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11, fontWeight: n.leida ? 500 : 700, color: 'var(--tw-text)', marginBottom: 2, lineHeight: 1.3 }}>{n.titulo}</div>
                      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.4, marginBottom: 4 }}>{n.cuerpo}</div>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 10, color: 'var(--tw-terra)', fontWeight: 600 }}>{n.accionLabel}</span>
                        <span style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{n.tiempo}</span>
                      </div>
                    </div>
                    {!n.leida && <div style={{ width: 7, height: 7, borderRadius: '50%', background: 'var(--tw-terra)', flexShrink: 0, marginTop: 4 }} />}
                  </div>
                ))}
              </div>
            ))}
          </div>

          {/* Footer */}
          <div style={{ padding: '10px 16px', borderTop: '1px solid var(--tw-border)', flexShrink: 0, textAlign: 'center' }}>
            <button onClick={() => { setAbierto(false); navigate('/negocio/mi-configuracion') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>⚙️ Gestionar notificaciones</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default NegocioBellNotificaciones

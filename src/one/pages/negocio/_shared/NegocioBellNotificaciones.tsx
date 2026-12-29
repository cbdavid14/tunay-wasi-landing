import React, { useState, useRef, useEffect } from 'react'
import { navigate } from '@/router'
import { NavIcon } from '@/shared/NavIcon'
import { collection, query, where, orderBy, limit, onSnapshot, updateDoc, doc, writeBatch } from 'firebase/firestore'
import { db } from '@/shared/firebase'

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

// Tipos que guarda one_notificaciones (ver NotificacionesNegocio) → presentación de la campana.
const PRESENTACION: Record<string, { tipo: Notif['tipo']; ico: string; accion: string; accionLabel: string }> = {
  pago_confirmado:      { tipo: 'pago',    ico: '💰', accion: '/negocio/pedidos', accionLabel: 'Ver pedido →' },
  pedido_en_camino:     { tipo: 'pedido',  ico: '📦', accion: '/negocio/pedidos', accionLabel: 'Ver pedido →' },
  pedido_entregado:     { tipo: 'pedido',  ico: '✅', accion: '/negocio/pedidos', accionLabel: 'Ver pedido →' },
  cotizacion_respuesta: { tipo: 'oferta',  ico: '🤝', accion: '/negocio/mis-ofertas',     accionLabel: 'Ver oferta →' },
  stock_bajo:           { tipo: 'stock',   ico: '⚠️', accion: '/',                accionLabel: 'Ver catálogo →' },
  oferta_especial:      { tipo: 'oferta',  ico: '🏷️', accion: '/',                accionLabel: 'Ver catálogo →' },
  mensaje_pedido:       { tipo: 'pedido',  ico: '💬', accion: '/negocio/pedidos', accionLabel: 'Ver mensaje →' },
  sistema:              { tipo: 'sistema', ico: '⚙️', accion: '/negocio/inicio',          accionLabel: 'Ver →' },
}

function grupoDe(iso: string): Notif['grupo'] {
  const d = Math.floor((Date.now() - new Date(iso).getTime()) / 86400000)
  return d < 1 ? 'Hoy' : d < 2 ? 'Ayer' : 'Esta semana'
}

function tiempoDe(iso: string): string {
  const min = Math.floor((Date.now() - new Date(iso).getTime()) / 60000)
  if (min < 60) return `hace ${Math.max(min, 0)} min`
  if (min < 1440) return `hace ${Math.floor(min / 60)} h`
  return new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short' })
}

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

const NegocioBellNotificaciones: React.FC<Props> = ({ usuarioId }) => {
  const [abierto, setAbierto] = useState(false)
  const [tab, setTab]         = useState<TabId>('todos')
  const [notifs, setNotifs]   = useState<Notif[]>([])

  // Avisos reales del comprador (one_notificaciones); nunca datos de ejemplo.
  useEffect(() => {
    if (!usuarioId) { setNotifs([]); return }
    const q = query(collection(db, 'one_notificaciones'), where('destinatarioId', '==', usuarioId), orderBy('createdAt', 'desc'), limit(30))
    return onSnapshot(q, snap => {
      setNotifs(snap.docs.map(d => {
        const x = d.data() as { tipo?: string; titulo?: string; descripcion?: string; leida?: boolean; createdAt?: string }
        const pres = PRESENTACION[x.tipo ?? ''] ?? PRESENTACION.sistema
        const creado = x.createdAt ?? new Date().toISOString()
        const dias = (Date.now() - new Date(creado).getTime()) / 86400000
        return dias >= 7 ? null : {
          id: d.id, tipo: pres.tipo, ico: pres.ico, titulo: x.titulo ?? '', cuerpo: x.descripcion ?? '',
          accion: pres.accion, accionLabel: pres.accionLabel, tiempo: tiempoDe(creado), grupo: grupoDe(creado), leida: !!x.leida,
        }
      }).filter((n): n is Notif => n !== null))
    }, () => setNotifs([]))
  }, [usuarioId])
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

  const marcarUna = (id: string) => {
    setNotifs(p => p.map(n => n.id === id ? { ...n, leida: true } : n))
    updateDoc(doc(db, 'one_notificaciones', id), { leida: true }).catch(() => {})
  }
  const marcarTodas = () => {
    const pendientes = notifs.filter(n => !n.leida)
    setNotifs(p => p.map(n => ({ ...n, leida: true })))
    if (!pendientes.length) return
    const batch = writeBatch(db)
    pendientes.forEach(n => batch.update(doc(db, 'one_notificaciones', n.id), { leida: true }))
    batch.commit().catch(() => {})
  }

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
                <div style={{ fontSize: 12 }}>Aún no tienes notificaciones aquí</div>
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

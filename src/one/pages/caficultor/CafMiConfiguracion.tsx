import React, { useState, useEffect, type ReactNode } from 'react'
import { Ayuda } from '../../components/Ayuda'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { db } from '../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { updateDireccionesNegocio } from '../../service'
import type { UsuarioONE, DireccionEnvioONE } from '../../types'
import TabEnvio from './CafConfigEnvio'

// ─── Estilos base ─────────────────────────────────────────────────────────────
const inpStyle: React.CSSProperties = {
  width: '100%', padding: '8px 10px', borderRadius: 7,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const secTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6,
  borderBottom: '1px solid var(--tw-border)',
}
const btnPrimary: React.CSSProperties = {
  padding: '8px 16px', borderRadius: 8, border: 'none',
  background: 'var(--tw-sage)', color: '#fff',
  fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}
const btnGhost: React.CSSProperties = {
  padding: '8px 16px', borderRadius: 8,
  border: '1px solid var(--tw-border)', background: 'transparent',
  color: 'var(--tw-text)', fontSize: 11, fontWeight: 600,
  cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
}

// ─── Tabs disponibles ─────────────────────────────────────────────────────────
const TABS: Array<{ id: 'cobros' | 'envio' | 'direcciones' | 'notif' | 'seguridad'; icon: ReactNode; label: string }> = [
  { id: 'cobros',      icon: <NavIcon name="card" size={12} />,   label: 'Cobros' },
  { id: 'envio',       icon: <NavIcon name="truck" size={12} />,  label: 'Envío' },
  { id: 'direcciones', icon: <NavIcon name="pin" size={12} />,    label: 'Direcciones' },
  { id: 'notif',       icon: <NavIcon name="bell" size={12} />,   label: 'Notific.' },
  { id: 'seguridad',   icon: <NavIcon name="lock" size={12} />,   label: 'Seguridad' },
]
type TabId = (typeof TABS)[number]['id']

// ─── Tab: Cobros ──────────────────────────────────────────────────────────────
const TabCobros: React.FC = () => {
  const { caficultorId, toast } = useCaficultorContext()
  const [usuario, setUsuario] = useState<UsuarioONE | null>(null)
  const [cci,       setCci]       = useState('')
  const [yape,      setYape]      = useState('')
  const [banco,     setBanco]     = useState('')
  const [cuenta,    setCuenta]    = useState('')
  const [guardando, setGuardando] = useState(false)
  const [ini,       setIni]       = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'one_usuarios', caficultorId))
      .then(snap => { if (snap.exists()) setUsuario(snap.data() as UsuarioONE) })
      .catch(() => {})
  }, [caficultorId])

  useEffect(() => {
    if (!ini && usuario) {
      setCci(usuario.caficultor?.cci ?? '')
      setYape(usuario.caficultor?.numeroYape ?? '')
      setBanco(usuario.caficultor?.banco ?? '')
      setCuenta(usuario.caficultor?.numeroCuenta ?? '')
      setIni(true)
    }
  }, [usuario, ini])

  async function guardar() {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', caficultorId), {
        'caficultor.cci':          cci || null,
        'caficultor.numeroYape':   yape || null,
        'caficultor.banco':        banco || null,
        'caficultor.numeroCuenta': cuenta || null,
      })
      toast('Datos de cobro guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
    }
  }

  const sinCci = !cci

  return (
    <div className="po-cols" style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>
      <div style={{ flex: 1, maxWidth: 520 }}>

        {sinCci && (
          <div style={{
            padding: '10px 14px', borderRadius: 10, marginBottom: 16,
            background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)',
            fontSize: 11, color: 'var(--tw-text)',
          }}>
            ⚠️ Aún no registraste tu CCI. Sin él no podemos pagarte tus ventas.
          </div>
        )}

        <div style={{ marginBottom: 16 }}>
          <div style={secTitle}>💳 Cobros</div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>CCI de tu cuenta *</label>
            <input
              style={inpStyle}
              value={cci}
              onChange={e => setCci(e.target.value)}
              placeholder="00219100XXXXXXXXXX25"
            />
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>
              Cuenta a tu nombre, 20 dígitos.
            </div>
            <Ayuda k="cci" />
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Número Yape (opcional)</label>
            <input style={inpStyle} value={yape} onChange={e => setYape(e.target.value)} placeholder="+51 9XX XXX XXX" />
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Banco (opcional)</label>
            <select
              style={{ ...inpStyle, cursor: 'pointer' } as React.CSSProperties}
              value={banco}
              onChange={e => setBanco(e.target.value)}
            >
              <option value="">Seleccionar banco</option>
              {['BCP','Interbank','BBVA','Scotiabank','Banbif','Pichincha','GN BANK'].map(b => (
                <option key={b} value={b}>{b}</option>
              ))}
            </select>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Número de cuenta (opcional)</label>
            <input style={inpStyle} value={cuenta} onChange={e => setCuenta(e.target.value)} placeholder="191-XXXXXXXXX-X-XX" />
          </div>

          <div style={{
            fontSize: 9, color: 'var(--tw-text-muted)',
            marginBottom: 12, lineHeight: 1.6,
          }}>
            <Ayuda k="cobro" />
          </div>
        </div>

        <div style={{
          fontSize: 9, color: 'var(--tw-text-muted)', padding: '8px 12px',
          background: 'rgba(143,175,138,.06)', border: '1px solid rgba(143,175,138,.15)',
          borderRadius: 7, marginBottom: 16, lineHeight: 1.6,
        }}>
          🚚 La configuración de envíos (origen, agencias, tarifas) se gestiona en la pestaña <strong>Envíos</strong>.
        </div>

        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button style={btnGhost} onClick={() => setIni(false)}>Cancelar</button>
          <button
            style={{ ...btnPrimary, opacity: guardando ? .6 : 1, cursor: guardando ? 'not-allowed' : 'pointer' }}
            onClick={guardar}
            disabled={guardando}
          >
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {/* Consejos */}
      <div style={{
        width: 220, flexShrink: 0,
        background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
        borderRadius: 10, padding: 14,
      }}>
        <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>
          💡 Consejos
        </div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', lineHeight: 1.7 }}>
          <div style={{ marginBottom: 8 }}>✅ <strong>Yape activo</strong> permite que los negocios confirmen sus pedidos más rápido.</div>
          <div style={{ marginBottom: 8 }}>🏦 El <strong>CCI</strong> es donde recibes el pago una vez que TunayWasi confirma la entrega.</div>
          <div>🚚 Configura tus agencias y tarifas en la pestaña <strong>Envíos</strong>.</div>
        </div>
      </div>
    </div>
  )
}

// ─── Tab: Direcciones ─────────────────────────────────────────────────────────
const TIPO_ICON: Record<string, string> = { local: '🏪', domicilio: '🏠', almacen: '🏭' }

function newDirEmpty(): DireccionEnvioONE {
  return { id: crypto.randomUUID(), tipo: 'local', nombre: '', direccion: '', distrito: '', provincia: '', departamento: '', codigoPostal: '', referencia: '', telefono: '', esPrincipal: false }
}

const TabDirecciones: React.FC = () => {
  const { caficultorId, toast } = useCaficultorContext()
  const [dirs, setDirs]       = useState<DireccionEnvioONE[]>([])
  const [loaded, setLoaded]   = useState(false)
  const [editando, setEditando] = useState<DireccionEnvioONE | null>(null)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    if (!caficultorId || loaded) return
    import('../../../shared/firebase').then(({ db: fdb }) =>
      import('firebase/firestore').then(({ doc: fDoc, getDoc: fGet }) =>
        fGet(fDoc(fdb, 'one_usuarios', caficultorId)).then(snap => {
          const data = snap.data() as UsuarioONE | undefined
          setDirs((data?.negocio as any)?.direcciones ?? [])
          setLoaded(true)
        })
      )
    )
  }, [caficultorId, loaded])

  async function guardar(lista: DireccionEnvioONE[]) {
    setGuardando(true)
    try {
      await updateDireccionesNegocio(caficultorId, lista)
      setDirs(lista)
      toast('Dirección guardada', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
      setEditando(null)
    }
  }

  function eliminar(id: string) {
    const nueva = dirs.filter(d => d.id !== id)
    void guardar(nueva)
  }

  const dirCard: React.CSSProperties = {
    background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
    borderRadius: 10, padding: '12px 14px', marginBottom: 8,
    display: 'flex', alignItems: 'flex-start', gap: 10,
  }
  const ghostSm: React.CSSProperties = {
    padding: '4px 8px', borderRadius: 6, fontSize: 9, fontWeight: 600,
    border: '1px solid var(--tw-border)', background: 'transparent',
    color: 'var(--tw-text)', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
  }
  const inp: React.CSSProperties = { width: '100%', padding: '7px 10px', borderRadius: 7, border: '1px solid var(--tw-border)', background: 'var(--tw-input, var(--tw-card))', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif', boxSizing: 'border-box' }

  return (
    <div style={{ maxWidth: 620 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>
          {dirs.length} {dirs.length === 1 ? 'dirección registrada' : 'direcciones registradas'}
        </div>
        <button onClick={() => setEditando(newDirEmpty())} style={{ ...btnPrimary, fontSize: 10, padding: '6px 12px' }}>
          + Agregar dirección
        </button>
      </div>

      {dirs.map(d => (
        <div key={d.id} style={dirCard}>
          <div style={{ fontSize: 20 }}>{TIPO_ICON[d.tipo] ?? '📦'}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{d.nombre || '(sin nombre)'}</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{[d.direccion, d.distrito, d.provincia].filter(Boolean).join(', ')}</div>
            {d.esPrincipal && (
              <span style={{ display: 'inline-block', marginTop: 4, fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', background: 'rgba(143,175,138,.15)', padding: '1px 6px', borderRadius: 4 }}>
                Principal
              </span>
            )}
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <button style={ghostSm} onClick={() => setEditando({ ...d })}>Editar</button>
            {!d.esPrincipal && (
              <button style={{ ...ghostSm, color: '#ef4444', borderColor: 'rgba(239,68,68,.3)' }} onClick={() => eliminar(d.id)}>
                Eliminar
              </button>
            )}
          </div>
        </div>
      ))}

      {dirs.length === 0 && !editando && (
        <div style={{ textAlign: 'center', padding: '24px 0', color: 'var(--tw-text-muted)', fontSize: 11 }}>
          Sin direcciones registradas aún.
        </div>
      )}

      {editando && (
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 16, marginTop: 12 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 12 }}>{dirs.find(d => d.id === editando.id) ? 'Editar dirección' : 'Nueva dirección'}</div>
          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Nombre del punto</div><input style={inp} value={editando.nombre} onChange={e => setEditando(p => p && ({ ...p, nombre: e.target.value }))} placeholder="Almacén principal" /></div>
            <div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Tipo</div>
              <select style={inp} value={editando.tipo} onChange={e => setEditando(p => p && ({ ...p, tipo: e.target.value }))}>
                <option value="local">Local / Tienda</option>
                <option value="domicilio">Domicilio</option>
                <option value="almacen">Almacén</option>
              </select>
            </div>
          </div>
          <div style={{ marginBottom: 8 }}><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Dirección</div><input style={inp} value={editando.direccion} onChange={e => setEditando(p => p && ({ ...p, direccion: e.target.value }))} placeholder="Av. Los Eucaliptos 456" /></div>
          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Distrito</div><input style={inp} value={editando.distrito} onChange={e => setEditando(p => p && ({ ...p, distrito: e.target.value }))} placeholder="San Isidro" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Provincia</div><input style={inp} value={editando.provincia} onChange={e => setEditando(p => p && ({ ...p, provincia: e.target.value }))} placeholder="Lima" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Departamento</div><input style={inp} value={editando.departamento} onChange={e => setEditando(p => p && ({ ...p, departamento: e.target.value }))} placeholder="Lima" /></div>
          </div>
          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 12 }}>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Teléfono</div><input style={inp} value={editando.telefono} onChange={e => setEditando(p => p && ({ ...p, telefono: e.target.value }))} placeholder="999 999 999" /></div>
            <div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Referencia</div><input style={inp} value={editando.referencia} onChange={e => setEditando(p => p && ({ ...p, referencia: e.target.value }))} placeholder="Frente al parque" /></div>
          </div>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 11, color: 'var(--tw-text)', marginBottom: 12, cursor: 'pointer' }}>
            <input type="checkbox" checked={editando.esPrincipal} onChange={e => setEditando(p => p && ({ ...p, esPrincipal: e.target.checked }))} />
            Marcar como dirección principal
          </label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              disabled={guardando || !editando.nombre.trim() || !editando.direccion.trim()}
              onClick={() => {
                const idx = dirs.findIndex(d => d.id === editando.id)
                const nueva = idx >= 0 ? dirs.map((d, i) => i === idx ? editando : d) : [...dirs, editando]
                void guardar(nueva)
              }}
              style={{ ...btnPrimary, fontSize: 10, padding: '7px 14px', opacity: guardando ? 0.6 : 1 }}
            >
              {guardando ? 'Guardando...' : 'Guardar'}
            </button>
            <button onClick={() => setEditando(null)} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 10, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              Cancelar
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Tab: Notificaciones ──────────────────────────────────────────────────────
interface NotifItem { id: string; label: string; sub: string; on: boolean }

const NOTIFS_INIT: NotifItem[] = [
  { id: 'pedido',    label: 'Nuevo pedido recibido',      sub: 'Cuando un negocio hace un pedido nuevo',    on: true  },
  { id: 'pago',      label: 'Pago verificado',             sub: 'Cuando el admin confirma el voucher',       on: true  },
  { id: 'entregado', label: 'Pedido entregado confirmado', sub: 'Cuando el negocio confirma la recepción',   on: true  },
  { id: 'msg',       label: 'Mensaje de un negocio',       sub: 'Consultas o reclamos de clientes',          on: true  },
  { id: 'valor',     label: 'Valoración recibida',         sub: 'Cuando un negocio valora tu café',          on: true  },
  { id: 'stock',     label: 'Stock bajo',                  sub: 'Cuando un lote queda con menos de 5 kg',    on: false },
  { id: 'push',      label: 'Push (app Android)',          sub: 'Notificaciones en el móvil',                on: true  },
]

const TabNotificaciones: React.FC = () => {
  const [notifs, setNotifs] = useState<NotifItem[]>(NOTIFS_INIT)

  function toggle(id: string) {
    setNotifs(prev => prev.map(n => n.id === id ? { ...n, on: !n.on } : n))
  }

  return (
    <div style={{ maxWidth: 520 }}>
      <div style={{ ...secTitle, display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="bell" size={14} />Notificaciones</div>
      {notifs.map(n => (
        <div
          key={n.id}
          style={{
            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
            padding: '10px 0', borderBottom: '1px solid var(--tw-border)',
          }}
        >
          <div>
            <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{n.label}</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{n.sub}</div>
          </div>
          <div
            onClick={() => toggle(n.id)}
            style={{
              width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer',
              background: n.on ? 'var(--tw-sage)' : 'var(--tw-border)',
              position: 'relative', transition: 'background .2s',
            }}
          >
            <div style={{
              position: 'absolute', top: 2,
              left: n.on ? 18 : 2,
              width: 16, height: 16, borderRadius: '50%',
              background: '#fff', transition: 'left .2s',
            }} />
          </div>
        </div>
      ))}
    </div>
  )
}

// ─── Tab: Seguridad ───────────────────────────────────────────────────────────
const TabSeguridad: React.FC = () => (
  <div style={{ maxWidth: 520 }}>
    <div style={{ ...secTitle, display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="lock" size={14} />Seguridad</div>
    {[
      { label: 'Correo electrónico',    val: '•••@•••.com' },
      { label: 'Contraseña',            val: '••••••••' },
      { label: 'Verificación en 2 pasos', val: 'No activada' },
    ].map(r => (
      <div key={r.label} style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '10px 0', borderBottom: '1px solid var(--tw-border)',
      }}>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{r.label}</div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{r.val}</span>
          <button style={{
            padding: '4px 10px', borderRadius: 6,
            border: '1px solid var(--tw-border)', background: 'transparent',
            color: 'var(--tw-text)', fontSize: 10, fontWeight: 600,
            cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
          }}>
            Cambiar
          </button>
        </div>
      </div>
    ))}
    <div style={{ marginTop: 20 }}>
      <button style={{
        padding: '8px 16px', borderRadius: 8,
        border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.05)',
        color: '#ef4444', fontSize: 11, fontWeight: 600,
        cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
      }}>
        Cerrar sesión en todos los dispositivos
      </button>
    </div>
  </div>
)

// ─── Vista principal ──────────────────────────────────────────────────────────
const ConfigView: React.FC = () => {
  const [tab, setTab] = useState<TabId>(() => {
    const pedida = new URLSearchParams(window.location.search).get('tab')
    return TABS.some(t => t.id === pedida) ? pedida as TabId : 'cobros'
  })

  return (
    <div>
      {/* Tabs */}
      <div style={{
        display: 'flex', borderBottom: '1px solid var(--tw-border)',
        marginBottom: 20, flexWrap: 'wrap' as const,
      }}>
        {TABS.map(t => (
          <div
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              display: 'flex', alignItems: 'center', gap: 5,
              padding: '9px 14px', fontSize: 11, fontWeight: 600, cursor: 'pointer',
              borderBottom: tab === t.id ? '2px solid var(--tw-sage)' : '2px solid transparent',
              color: tab === t.id ? 'var(--tw-sage)' : 'var(--tw-text-muted)',
              whiteSpace: 'nowrap' as const, userSelect: 'none' as const,
              transition: 'color .15s, border-color .15s',
              fontFamily: 'Montserrat, sans-serif',
            }}
          >
            {t.icon}{t.label}
          </div>
        ))}
      </div>

      {/* Contenido */}
      {tab === 'cobros'      && <TabCobros />}
      {tab === 'envio'       && <TabEnvio />}
      {tab === 'direcciones' && <TabDirecciones />}
      {tab === 'notif'       && <TabNotificaciones />}
      {tab === 'seguridad'   && <TabSeguridad />}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiConfiguracion: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="configuracion">
      <ConfigView />
    </CafLayout>
  )
}

export default CafMiConfiguracion

import React, { useState, useEffect } from 'react'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { updateDireccionesNegocio, updateUsuario } from '../../service'
import { cerrarSesion, resetPassword } from '../../authService'
import type { DireccionEnvioONE } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
}

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '7px 10px', fontSize: 16, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const sTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)',
}
const fLabel: React.CSSProperties = { fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }

type TabId = 'direcciones' | 'notificaciones' | 'compras' | 'seguridad'

const TABS: { id: TabId; label: string }[] = [
  { id: 'direcciones',    label: '📍 Direcciones' },
  { id: 'notificaciones', label: '🔔 Notificaciones' },
  { id: 'compras',        label: '🤝 Compras B2B' },
  { id: 'seguridad',      label: '🔒 Seguridad' },
]

const NegocioMiConfiguracionContent: React.FC = () => {
  const ctx = useNegocioContext()
  const { usuario, toast, usuarioId, isDemo } = ctx

  const [tab, setTab] = useState<TabId>('direcciones')

  // ── Direcciones ──
  const [direcciones, setDirecciones] = useState<DireccionEnvioONE[]>([])
  const [dirFormAbierto, setDirFormAbierto] = useState(false)
  const [dirFormEditar, setDirFormEditar] = useState<DireccionEnvioONE | undefined>(undefined)
  const [dirFormNombre, setDirFormNombre] = useState('')
  const [dirFormDir, setDirFormDir] = useState('')
  const [dirFormDistrito, setDirFormDistrito] = useState('')
  const [dirFormProvincia, setDirFormProvincia] = useState('')
  const [dirFormDpto, setDirFormDpto] = useState('Lima')
  const [dirFormRef, setDirFormRef] = useState('')
  const [dirFormTel, setDirFormTel] = useState('')
  const [dirFormPrincipal, setDirFormPrincipal] = useState(false)

  useEffect(() => {
    if (!usuario) return
    const empNeg = (usuario as any)?.negocio
    if (empNeg?.direcciones) setDirecciones(empNeg.direcciones)
    else if (usuario.negocio?.direcciones) setDirecciones(usuario.negocio.direcciones)
  }, [usuario])

  // ── Notificaciones ──
  const [notif, setNotif] = useState({
    pagoConfirmado: true, pedidoEnCamino: true, pedidoEntregado: true,
    recordatorioVoucher: true, nuevaOferta: false, alertaPrecio: false,
    whatsapp: true, email: true, push: false,
  })

  // ── Compras B2B ──
  const [volMin, setVolMin] = useState('')
  const [formatoPago, setFormatoPago] = useState('')
  const [contraofertas, setContraofertas] = useState(true)
  const [alertasPrecio, setAlertasPrecio] = useState(true)
  const [muestras, setMuestras] = useState(true)

  useEffect(() => {
    if (!usuario) return
    const emp = (usuario as any)?.negocio
    setVolMin(emp?.volMinPedido ?? '')
    setFormatoPago(emp?.formatoPago ?? '')
  }, [usuario])

  async function guardarCompras() {
    try {
      if (!isDemo) await updateUsuario(usuarioId, {
        'negocio.volMinPedido': volMin,
        'negocio.formatoPago': formatoPago,
        'negocio.contraofertas': contraofertas,
        'negocio.alertasPrecio': alertasPrecio,
        'negocio.muestras': muestras,
      } as any)
      toast('Preferencias guardadas', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    }
  }

  const tabsSt = (id: TabId): React.CSSProperties => ({
    padding: '8px 14px', border: 'none',
    borderBottom: tab === id ? '2px solid var(--tw-terra)' : '2px solid transparent',
    background: 'none', color: tab === id ? 'var(--tw-text)' : 'var(--tw-text-muted)',
    fontSize: 12, fontWeight: tab === id ? 700 : 500,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  })

  const toggle = (key: keyof typeof notif) => (
    <div onClick={() => setNotif(p => ({ ...p, [key]: !p[key] }))}
      style={{ width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer', position: 'relative', background: notif[key] ? 'var(--tw-terra)' : 'var(--tw-border)' }}>
      <div style={{ position: 'absolute', top: 2, borderRadius: '50%', width: 16, height: 16, background: '#fff', left: notif[key] ? 'calc(100% - 18px)' : 2, transition: 'left 0.15s' }} />
    </div>
  )

  const notifRow = (key: keyof typeof notif, label: string, sub?: string) => (
    <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{label}</div>
        {sub && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{sub}</div>}
      </div>
      {toggle(key)}
    </div>
  )

  const comprasToggle = (val: boolean, set: (v: boolean) => void, label: string, sub: string) => (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{label}</div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{sub}</div>
      </div>
      <div onClick={() => set(!val)} style={{ width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer', position: 'relative', background: val ? 'var(--tw-terra)' : 'var(--tw-border)' }}>
        <div style={{ position: 'absolute', top: 2, borderRadius: '50%', width: 16, height: 16, background: '#fff', left: val ? 'calc(100% - 18px)' : 2, transition: 'left 0.15s' }} />
      </div>
    </div>
  )

  return (
    <div>
      <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20 }}>⚙️ Configuración</div>

      <div className="settings-tabs" style={{ marginBottom: 20 }}>
        {TABS.map(t => (
          <button key={t.id} style={{ ...tabsSt(t.id), flexShrink: 0 }} onClick={() => setTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ── Direcciones ── */}
      {tab === 'direcciones' && (
        <div style={{ maxWidth: 520 }}>
          {!dirFormAbierto && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={sTitle}>Mis direcciones</div>
                {direcciones.length < 3
                  ? <button onClick={() => { setDirFormEditar(undefined); setDirFormNombre(''); setDirFormDir(''); setDirFormDistrito(''); setDirFormProvincia(''); setDirFormDpto('Lima'); setDirFormRef(''); setDirFormTel(''); setDirFormPrincipal(false); setDirFormAbierto(true) }} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>+ Agregar</button>
                  : <span style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>Límite 3</span>}
              </div>
              {direcciones.length === 0 && (
                <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--tw-text-muted)' }}>
                  <div style={{ fontSize: 36, marginBottom: 8 }}>📍</div>
                  <div style={{ fontSize: 13, marginBottom: 4 }}>Sin direcciones registradas</div>
                </div>
              )}
              {direcciones.map(dir => (
                <div key={dir.id} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '12px 0', borderBottom: '1px solid var(--tw-border)' }}>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{dir.nombre || dir.direccion}</div>
                    <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 2 }}>{dir.direccion}</div>
                    <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{[dir.distrito, dir.departamento].filter(Boolean).join(', ')}</div>
                    {dir.esPrincipal && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', background: 'rgba(143,175,138,.15)', padding: '2px 6px', borderRadius: 4, display: 'inline-block', marginTop: 4 }}>Principal</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={() => { setDirFormEditar(dir); setDirFormNombre(dir.nombre); setDirFormDir(dir.direccion); setDirFormDistrito(dir.distrito); setDirFormProvincia(dir.provincia); setDirFormDpto(dir.departamento); setDirFormRef(dir.referencia); setDirFormTel(dir.telefono); setDirFormPrincipal(dir.esPrincipal); setDirFormAbierto(true) }} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, cursor: 'pointer' }}>Editar</button>
                    {!dir.esPrincipal && (
                      <button onClick={async () => { const u = direcciones.filter(d => d.id !== dir.id); setDirecciones(u); try { if (!isDemo) await updateDireccionesNegocio(usuarioId, u) } catch { toast('Error al eliminar', 'error') } }} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(239,68,68,.3)', background: 'transparent', color: '#ef4444', fontSize: 10, cursor: 'pointer' }}>×</button>
                    )}
                  </div>
                </div>
              ))}
            </>
          )}
          {dirFormAbierto && (
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
                <button onClick={() => setDirFormAbierto(false)} style={{ background: 'none', border: 'none', fontSize: 18, cursor: 'pointer', color: 'var(--tw-text-muted)', padding: 0 }}>‹</button>
                <div style={sTitle}>{dirFormEditar ? 'Editar dirección' : 'Nueva dirección'}</div>
              </div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nombre de referencia</div><input value={dirFormNombre} onChange={e => setDirFormNombre(e.target.value)} style={inputSt} placeholder="Almacén San Isidro" /></div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Dirección *</div><input value={dirFormDir} onChange={e => setDirFormDir(e.target.value)} style={inputSt} placeholder="Av. Los Olivos 234" /></div>
              <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div><div style={fLabel}>Distrito *</div><input value={dirFormDistrito} onChange={e => setDirFormDistrito(e.target.value)} style={inputSt} placeholder="San Isidro" /></div>
                <div><div style={fLabel}>Provincia</div><input value={dirFormProvincia} onChange={e => setDirFormProvincia(e.target.value)} style={inputSt} placeholder="Lima" /></div>
              </div>
              <div style={{ marginBottom: 16 }}><div style={fLabel}>Referencia adicional</div><input value={dirFormRef} onChange={e => setDirFormRef(e.target.value)} style={inputSt} placeholder="Frente al parque, 2do piso" /></div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setDirFormAbierto(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
                <button
                  onClick={async () => {
                    if (!dirFormDir.trim() || !dirFormDistrito.trim()) return
                    const nueva: DireccionEnvioONE = { id: dirFormEditar?.id ?? `dir-${Date.now()}`, tipo: 'local', nombre: dirFormNombre, direccion: dirFormDir, distrito: dirFormDistrito, provincia: dirFormProvincia, departamento: dirFormDpto, codigoPostal: '', referencia: dirFormRef, telefono: dirFormTel, esPrincipal: dirFormPrincipal }
                    const updated = (() => { const idx = direcciones.findIndex(x => x.id === nueva.id); let arr = idx >= 0 ? direcciones.map(x => x.id === nueva.id ? nueva : x) : [...direcciones, nueva]; if (nueva.esPrincipal) arr = arr.map(x => x.id === nueva.id ? x : { ...x, esPrincipal: false }); return arr })()
                    setDirecciones(updated); setDirFormAbierto(false)
                    try { if (!isDemo) await updateDireccionesNegocio(usuarioId, updated); toast(dirFormEditar ? 'Dirección actualizada' : 'Dirección guardada', 'ok') } catch { toast('Error al guardar dirección', 'error') }
                  }}
                  style={{ flex: 2, padding: '11px 0', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  {dirFormEditar ? 'Guardar cambios' : 'Guardar dirección'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Notificaciones ── */}
      {tab === 'notificaciones' && (
        <div style={{ maxWidth: 520 }}>
          <div style={sTitle}>Eventos de compra</div>
          <div style={{ marginBottom: 20 }}>
            {notifRow('pagoConfirmado', 'Pago confirmado', 'Cuando el caficultor verifica tu pago')}
            {notifRow('pedidoEnCamino', 'Pedido en camino', 'Cuando el caficultor despacha')}
            {notifRow('pedidoEntregado', 'Pedido entregado', 'Confirmación de recepción')}
            {notifRow('recordatorioVoucher', 'Recordatorio voucher', 'Pago pendiente por más de 24h')}
            {notifRow('nuevaOferta', 'Nueva oferta disponible', 'Cuando hay lotes nuevos de tus orígenes favoritos')}
            {notifRow('alertaPrecio', 'Alerta de precio', 'Cuando un caficultor ajusta sus precios')}
          </div>
          <div style={sTitle}>Canal</div>
          <div style={{ marginBottom: 20 }}>
            {notifRow('whatsapp', 'WhatsApp')}
            {notifRow('email', 'Email')}
            {notifRow('push', 'Push (app Android)')}
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
            <button onClick={() => toast('Preferencias guardadas', 'ok')} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar preferencias</button>
          </div>
        </div>
      )}

      {/* ── Compras B2B ── */}
      {tab === 'compras' && (
        <div style={{ maxWidth: 520 }}>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
            <div style={sTitle}>Preferencias de compra</div>
            <div style={{ marginBottom: 12 }}>
              <div style={fLabel}>Volumen mínimo por pedido</div>
              <select style={{ ...inputSt, cursor: 'pointer' }} value={volMin} onChange={e => setVolMin(e.target.value)}>
                <option value="">Sin mínimo</option>
                <option value="10kg">10 kg</option>
                <option value="25kg">25 kg</option>
                <option value="50kg">50 kg</option>
                <option value="100kg">100 kg</option>
              </select>
            </div>
            <div>
              <div style={fLabel}>Formato de pago preferido</div>
              <select style={{ ...inputSt, cursor: 'pointer' }} value={formatoPago} onChange={e => setFormatoPago(e.target.value)}>
                <option value="">Seleccionar</option>
                <option value="transferencia">Transferencia bancaria</option>
                <option value="yape">Yape empresarial</option>
                <option value="credito">Pago con crédito (30 días)</option>
              </select>
            </div>
          </div>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
            <div style={sTitle}>Negociación de precios</div>
            {comprasToggle(contraofertas, setContraofertas, 'Permitir contraofertas', 'Puedo proponer precios diferentes al publicado')}
            {comprasToggle(alertasPrecio, setAlertasPrecio, 'Recibir alertas de precio', 'Cuando un caficultor ajusta sus precios')}
            {comprasToggle(muestras, setMuestras, 'Muestras antes de compra', 'Solicitar muestra antes de pedir volumen')}
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
            <button onClick={guardarCompras} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar preferencias</button>
          </div>
        </div>
      )}

      {/* ── Seguridad ── */}
      {tab === 'seguridad' && (
        <div style={{ maxWidth: 520 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={sTitle}>Contraseña</div>
            <div style={{ marginBottom: 10 }}><div style={fLabel}>Contraseña actual</div><input style={inputSt} type="password" placeholder="••••••••" /></div>
            <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <div><div style={fLabel}>Nueva contraseña</div><input style={inputSt} type="password" placeholder="Mínimo 8 caracteres" /></div>
              <div><div style={fLabel}>Confirmar</div><input style={inputSt} type="password" placeholder="Repetir nueva" /></div>
            </div>
            <button
              onClick={() => {
                const email = ctx.usuario?.email
                if (!email) { toast('No hay email registrado', 'error'); return }
                void resetPassword(email).then(() => toast('Correo de restablecimiento enviado a ' + email, 'ok')).catch(() => toast('Error al enviar correo', 'error'))
              }}
              style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >Cambiar contraseña</button>
          </div>
          <div style={{ marginBottom: 20 }}>
            <div style={sTitle}>Sesiones activas</div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
              <div><div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>Este navegador</div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>Sesión actual</div></div>
              <div style={{ fontSize: 9, color: 'var(--tw-sage)', fontWeight: 700 }}>Activa</div>
            </div>
          </div>
          <div style={{ marginBottom: 20 }}>
            <div style={{ ...sTitle, color: '#ef4444' }}>Zona de peligro</div>
            <div style={{ background: 'rgba(239,68,68,.05)', border: '1px solid rgba(239,68,68,.15)', borderRadius: 8, padding: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div><div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Eliminar cuenta</div><div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 2 }}>Esta acción es permanente</div></div>
              <button onClick={() => toast('Contacta a soporte para eliminar tu cuenta', 'info')} style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.05)', color: '#ef4444', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Eliminar cuenta</button>
            </div>
          </div>
          <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 600 }}>
            <span style={{ fontSize: 16 }}>🚪</span><span>Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  )
}

const NegocioMiConfiguracion: React.FC<Props> = ({ usuarioId, isDemo = false }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath="/negocio/mi-configuracion">
    <NegocioMiConfiguracionContent />
  </NegocioLayout>
)

export default NegocioMiConfiguracion

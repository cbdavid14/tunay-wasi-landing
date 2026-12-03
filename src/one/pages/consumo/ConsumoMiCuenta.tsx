import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { updateDireccionesNegocio } from '../../service'
import { cerrarSesion, resetPassword } from '../../authService'
import NotificacionesNegocio from '../../components/NotificacionesNegocio'
import type { DireccionEnvioONE } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const DEPTOS_B2C = ['Lima', 'Arequipa', 'Cusco', 'La Libertad', 'Lambayeque', 'Piura', 'Junín', 'Callao', 'Áncash', 'Cajamarca', 'Ica', 'San Martín']

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '8px 11px', fontSize: 12, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const sTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)',
}
const fLabel: React.CSSProperties = { fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }

const ConsumoMiCuentaContent: React.FC<{ currentPath: string }> = ({ currentPath }) => {
  const ctx = useConsumoContext()
  const { usuario, pedidos, toast, usuarioId, isDemo } = ctx

  const nombreUsuario = usuario?.nombre ?? '—'
  const cons = (usuario as any)?.consumidor as { nombre?: string; dni?: string; telefono?: string } | undefined

  const [perfilB2CTab, setPerfilB2CTab] = useState<'personal' | 'direcciones' | 'notificaciones' | 'seguridad'>(
    currentPath === '/consumo/mi-configuracion' ? 'notificaciones' : 'personal',
  )
  const [notifNeg, setNotifNeg] = useState({
    pagoConfirmado: true, pedidoEnCamino: true, pedidoEntregado: true,
    recordatorioVoucher: true, nuevosCafes: false, ofertasPromos: false,
    whatsapp: true, email: true, push: false,
  })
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
    if (usuario?.negocio?.direcciones) setDirecciones(usuario.negocio.direcciones)
  }, [usuario])

  const tabsSt = (id: typeof perfilB2CTab): React.CSSProperties => ({
    padding: '8px 16px', border: 'none',
    borderBottom: perfilB2CTab === id ? '2px solid var(--tw-terra)' : '2px solid transparent',
    background: 'none', color: perfilB2CTab === id ? 'var(--tw-text)' : 'var(--tw-text-muted)',
    fontSize: 13, fontWeight: perfilB2CTab === id ? 700 : 500,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  })

  const notifToggle = (key: keyof typeof notifNeg, label: string, sub?: string) => (
    <div key={key} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--tw-border)' }}>
      <div>
        <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)' }}>{label}</div>
        {sub && <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>{sub}</div>}
      </div>
      <div
        onClick={() => setNotifNeg(p => ({ ...p, [key]: !p[key] }))}
        style={{ width: 36, height: 20, borderRadius: 10, flexShrink: 0, cursor: 'pointer', position: 'relative', background: notifNeg[key] ? 'var(--tw-terra)' : 'var(--tw-border)' }}
      >
        <div style={{ position: 'absolute', top: 2, borderRadius: '50%', width: 16, height: 16, background: '#fff', left: notifNeg[key] ? 'calc(100% - 18px)' : 2, transition: 'left 0.15s' }} />
      </div>
    </div>
  )

  const puedeAgregar = direcciones.length < 3

  return (
    <div style={{ maxWidth: 600 }}>
      {/* Hero B2C */}
      <div style={{ background: 'var(--tw-card)', borderRadius: 14, padding: '20px', marginBottom: 16, border: '1px solid var(--tw-border)', display: 'flex', alignItems: 'center', gap: 16 }}>
        <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
          {nombreUsuario.charAt(0).toUpperCase()}
        </div>
        <div style={{ flex: 1 }}>
          <h2 style={{ margin: '0 0 2px', fontSize: 18, fontWeight: 700, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)' }}>{cons?.nombre ?? nombreUsuario}</h2>
          <p style={{ margin: 0, fontSize: 12, color: 'var(--tw-text-muted)' }}>Cliente consumidor · TunayWasi</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif' }}>{pedidos.length}</div>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>pedidos</div>
        </div>
      </div>

      {/* Panel ¿Eres negocio? */}
      <div style={{ background: 'rgba(201,110,75,.05)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, padding: '12px 16px', marginBottom: 16, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-terra)' }}>¿Tienes una cafetería o restaurante?</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>Accede a precios mayoristas y cotizaciones directas con caficultores</div>
        </div>
        <button onClick={() => navigate('/registro')} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}>
          Registrar mi empresa →
        </button>
      </div>

      {/* Tabs */}
      <div className="settings-tabs" style={{ marginBottom: 20 }}>
        {(['personal', 'direcciones', 'notificaciones', 'seguridad'] as const).map(id => {
          const labels: Record<string, string> = { personal: '👤 Personal', direcciones: '📍 Direcciones', notificaciones: '🔔 Notificaciones', seguridad: '🔒 Seguridad' }
          return <button key={id} style={{ ...tabsSt(id), flexShrink: 0 }} onClick={() => setPerfilB2CTab(id)}>{labels[id]}</button>
        })}
      </div>

      {/* ── Personal ── */}
      {perfilB2CTab === 'personal' && (
        <div style={{ maxWidth: 480 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={sTitle}>Datos personales</div>
            <div style={{ marginBottom: 10 }}>
              <div style={fLabel}>Nombre completo</div>
              <input style={inputSt} defaultValue={cons?.nombre ?? nombreUsuario} placeholder="Tu nombre" />
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={fLabel}>DNI <span style={{ marginLeft: 6, padding: '1px 7px', borderRadius: 4, background: 'rgba(143,175,138,.15)', color: 'var(--tw-sage)', fontSize: 9, fontWeight: 700 }}>✓ Verificado</span></div>
              <input style={{ ...inputSt, opacity: 0.6 }} defaultValue={cons?.dni ?? ''} placeholder="12345678" disabled />
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>El DNI no se puede modificar una vez verificado.</div>
            </div>
            <div style={{ marginBottom: 10 }}>
              <div style={fLabel}>Teléfono / WhatsApp</div>
              <input style={inputSt} type="tel" defaultValue={cons?.telefono ?? ''} placeholder="+51 987 654 321" />
            </div>
            <div>
              <div style={fLabel}>Email</div>
              <input style={{ ...inputSt, opacity: 0.6 }} defaultValue={(usuario as any)?.email ?? ''} placeholder="correo@gmail.com" disabled />
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>Para cambiar el email ve a Seguridad.</div>
            </div>
          </div>
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
            <button style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
            <button onClick={() => toast('Perfil actualizado', 'ok')} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar cambios</button>
          </div>
          <div style={{ marginTop: 20, paddingTop: 16, borderTop: '1px solid var(--tw-border)' }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 4 }}>
              Datos fiscales <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontWeight: 400 }}>(opcional)</span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 12 }}>Para facturas a nombre de tu empresa</div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div><div style={fLabel}>RUC</div><input type="text" maxLength={11} placeholder="20XXXXXXXXX" style={inputSt} /></div>
              <div><div style={fLabel}>Razón social</div><input type="text" placeholder="Mi Empresa SAC" style={inputSt} /></div>
            </div>
          </div>
        </div>
      )}

      {/* ── Direcciones ── */}
      {perfilB2CTab === 'direcciones' && (
        <div style={{ maxWidth: 480 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
            <div style={sTitle}>Mis direcciones <span style={{ fontSize: 10, fontWeight: 400, color: 'var(--tw-text-muted)' }}>(máx. 3)</span></div>
            {puedeAgregar
              ? <button onClick={() => { setDirFormEditar(undefined); setDirFormNombre(''); setDirFormDir(''); setDirFormDistrito(''); setDirFormProvincia(''); setDirFormDpto('Lima'); setDirFormRef(''); setDirFormTel(''); setDirFormPrincipal(false); setDirFormAbierto(true) }} style={{ padding: '5px 12px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>+ Agregar</button>
              : <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', padding: '4px 10px', borderRadius: 6, border: '1px solid var(--tw-border)' }}>Límite 3</span>}
          </div>
          {!dirFormAbierto && (
            <>
              {direcciones.length === 0 && (
                <div style={{ textAlign: 'center', padding: '32px 0', color: 'var(--tw-text-muted)' }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>📍</div>
                  <div style={{ fontSize: 13, marginBottom: 4 }}>Sin direcciones guardadas</div>
                  <div style={{ fontSize: 11 }}>Agrega hasta 3 direcciones de envío</div>
                </div>
              )}
              {direcciones.map((dir, idx) => (
                <div
                  key={dir.id}
                  style={{ display: 'flex', alignItems: 'flex-start', gap: 12, padding: '14px', marginBottom: 8, borderRadius: 10, border: `1px solid ${dir.esPrincipal ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: dir.esPrincipal ? 'rgba(201,110,75,.03)' : 'var(--tw-card)', cursor: 'pointer' }}
                  onClick={() => { const updated = direcciones.map((d, i) => ({ ...d, esPrincipal: i === idx })); setDirecciones(updated); if (!isDemo) updateDireccionesNegocio(usuarioId, updated).catch(() => null) }}
                >
                  <div style={{ width: 20, height: 20, borderRadius: '50%', border: `2px solid ${dir.esPrincipal ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: dir.esPrincipal ? 'var(--tw-terra)' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 2 }}>
                    {dir.esPrincipal && <span style={{ fontSize: 9, color: '#fff', fontWeight: 700 }}>✓</span>}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{dir.nombre || dir.direccion}</div>
                    <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>{dir.direccion}</div>
                    <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{[dir.distrito, dir.departamento].filter(Boolean).join(', ')}</div>
                    {dir.esPrincipal && <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-terra)', marginTop: 4, display: 'inline-block' }}>★ Principal</span>}
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button onClick={e => { e.stopPropagation(); setDirFormEditar(dir); setDirFormNombre(dir.nombre); setDirFormDir(dir.direccion); setDirFormDistrito(dir.distrito); setDirFormProvincia(dir.provincia); setDirFormDpto(dir.departamento); setDirFormRef(dir.referencia); setDirFormTel(dir.telefono); setDirFormPrincipal(dir.esPrincipal); setDirFormAbierto(true) }} style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, cursor: 'pointer' }}>Editar</button>
                    {!dir.esPrincipal && (
                      <button
                        onClick={async e => { e.stopPropagation(); const u = direcciones.filter(d => d.id !== dir.id); setDirecciones(u); if (!isDemo) await updateDireccionesNegocio(usuarioId, u).catch(() => null) }}
                        style={{ padding: '4px 9px', borderRadius: 6, border: '1px solid rgba(239,68,68,.3)', background: 'transparent', color: '#ef4444', fontSize: 10, cursor: 'pointer' }}
                      >×</button>
                    )}
                  </div>
                </div>
              ))}
              {puedeAgregar && direcciones.length > 0 && (
                <button
                  onClick={() => { setDirFormEditar(undefined); setDirFormNombre(''); setDirFormDir(''); setDirFormDistrito(''); setDirFormProvincia(''); setDirFormDpto('Lima'); setDirFormRef(''); setDirFormTel(''); setDirFormPrincipal(false); setDirFormAbierto(true) }}
                  style={{ width: '100%', padding: '12px', borderRadius: 10, border: '1px dashed var(--tw-terra)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', marginTop: 8 }}
                >+ Agregar dirección</button>
              )}
            </>
          )}
          {dirFormAbierto && (
            <div>
              <button onClick={() => setDirFormAbierto(false)} style={{ background: 'none', border: 'none', fontSize: 14, cursor: 'pointer', color: 'var(--tw-terra)', marginBottom: 14, padding: 0, fontFamily: 'Montserrat, sans-serif' }}>‹ Volver</button>
              <div style={sTitle}>{dirFormEditar ? 'Editar dirección' : 'Nueva dirección'}</div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Alias</div><input value={dirFormNombre} onChange={e => setDirFormNombre(e.target.value)} style={inputSt} placeholder="Casa, Trabajo..." /></div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Dirección *</div><input value={dirFormDir} onChange={e => setDirFormDir(e.target.value)} style={inputSt} placeholder="Av. Los Olivos 234" /></div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                <div><div style={fLabel}>Distrito *</div><input value={dirFormDistrito} onChange={e => setDirFormDistrito(e.target.value)} style={inputSt} placeholder="Miraflores" /></div>
                <div><div style={fLabel}>Ciudad</div><input value={dirFormProvincia} onChange={e => setDirFormProvincia(e.target.value)} style={inputSt} placeholder="Lima" /></div>
              </div>
              <div style={{ marginBottom: 10 }}>
                <div style={fLabel}>Departamento</div>
                <select value={dirFormDpto} onChange={e => setDirFormDpto(e.target.value)} style={{ ...inputSt, cursor: 'pointer' }}>
                  {DEPTOS_B2C.map(d => <option key={d} value={d}>{d}</option>)}
                </select>
              </div>
              <div style={{ marginBottom: 16 }}><div style={fLabel}>Referencia</div><input value={dirFormRef} onChange={e => setDirFormRef(e.target.value)} style={inputSt} placeholder="Frente al parque" /></div>
              <div style={{ display: 'flex', gap: 8 }}>
                <button onClick={() => setDirFormAbierto(false)} style={{ flex: 1, padding: '10px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 12, cursor: 'pointer' }}>Cancelar</button>
                <button
                  onClick={async () => {
                    if (!dirFormDir.trim() || !dirFormDistrito.trim()) return
                    const nueva: DireccionEnvioONE = { id: dirFormEditar?.id ?? `dir-${Date.now()}`, tipo: 'domicilio', nombre: dirFormNombre, direccion: dirFormDir, distrito: dirFormDistrito, provincia: dirFormProvincia, departamento: dirFormDpto, codigoPostal: '', referencia: dirFormRef, telefono: dirFormTel, esPrincipal: dirFormPrincipal }
                    const updated = (() => { const idx = direcciones.findIndex(x => x.id === nueva.id); let arr = idx >= 0 ? direcciones.map(x => x.id === nueva.id ? nueva : x) : [...direcciones, nueva]; if (nueva.esPrincipal) arr = arr.map(x => x.id === nueva.id ? x : { ...x, esPrincipal: false }); return arr })()
                    setDirecciones(updated); setDirFormAbierto(false)
                    if (!isDemo) await updateDireccionesNegocio(usuarioId, updated).catch(() => null)
                    toast(dirFormEditar ? 'Dirección actualizada' : 'Dirección guardada', 'ok')
                  }}
                  style={{ flex: 2, padding: '10px 0', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                >
                  {dirFormEditar ? 'Guardar cambios' : 'Guardar dirección'}
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── Notificaciones ── */}
      {perfilB2CTab === 'notificaciones' && (
        <div>
          <NotificacionesNegocio
            negocioId={usuarioId}
            demo={isDemo}
            inline={true}
            onNavigatePedido={_id => navigate('/consumo/mis-compras')}
            onNavigateCotizacion={() => navigate('/consumo/mis-compras')}
            onNavigateProducto={() => navigate('/')}
          />
          <div style={{ maxWidth: 540, marginTop: 24 }}>
            <div style={sTitle}>Preferencias de canal</div>
            <div style={{ marginBottom: 20 }}>
              {notifToggle('pagoConfirmado', 'Pago confirmado', 'Cuando el caficultor verifica tu voucher')}
              {notifToggle('pedidoEnCamino', 'Pedido en camino', 'Cuando el caficultor despacha')}
              {notifToggle('pedidoEntregado', 'Pedido entregado', 'Confirmación de recepción')}
              {notifToggle('recordatorioVoucher', 'Recordatorio voucher', 'Pago pendiente por más de 24h')}
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={sTitle}>Canal</div>
              {notifToggle('whatsapp', 'WhatsApp', 'Avisos de pedidos y confirmaciones por WhatsApp')}
              {notifToggle('email', 'Email')}
              {notifToggle('push', 'Push (app Android)')}
            </div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => toast('Preferencias guardadas', 'ok')} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Seguridad ── */}
      {perfilB2CTab === 'seguridad' && (
        <div style={{ maxWidth: 480 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={sTitle}>Contraseña</div>
            <div style={{ marginBottom: 10 }}><div style={fLabel}>Contraseña actual</div><input style={inputSt} type="password" placeholder="••••••••" /></div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
              <div><div style={fLabel}>Nueva contraseña</div><input style={inputSt} type="password" placeholder="Mínimo 8 caracteres" /></div>
              <div><div style={fLabel}>Confirmar</div><input style={inputSt} type="password" placeholder="Repetir" /></div>
            </div>
            <button
              onClick={() => {
                const email = usuario?.email
                if (!email) { toast('No hay email registrado', 'error'); return }
                void resetPassword(email).then(() => toast('Correo de restablecimiento enviado a ' + email, 'ok')).catch(() => toast('Error al enviar correo', 'error'))
              }}
              style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
            >Cambiar contraseña</button>
          </div>
          <div style={{ marginTop: 24 }}>
            <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 600 }}>
              <span style={{ fontSize: 16 }}>🚪</span><span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      )}

      {/* Botón cerrar sesión global (visible en todos menos seguridad) */}
      {perfilB2CTab !== 'seguridad' && (
        <div style={{ marginTop: 20, paddingTop: 14, borderTop: '1px solid var(--tw-border)', display: 'flex', justifyContent: 'flex-end' }}>
          <button
            data-testid="perfil-cerrar-sesion"
            onClick={() => { void cerrarSesion() }}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.3)', background: 'rgba(239,68,68,.04)', color: '#ef4444', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 600 }}
          >
            <span style={{ fontSize: 16 }}>🚪</span><span>Cerrar sesión</span>
          </button>
        </div>
      )}
    </div>
  )
}

const ConsumoMiCuenta: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoMiCuentaContent currentPath={currentPath} />
  </ConsumoLayout>
)

export default ConsumoMiCuenta

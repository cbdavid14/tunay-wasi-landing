import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { updateDireccionesNegocio, updateUsuario } from '../../service'
import { cerrarSesion, resetPassword } from '../../authService'
import NotificacionesNegocio from '../../components/NotificacionesNegocio'
import type { DireccionEnvioONE } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '7px 10px', fontSize: 11, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const sTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)',
}
const fLabel: React.CSSProperties = { fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }

const NegocioMiCuentaContent: React.FC<{ currentPath: string }> = ({ currentPath }) => {
  const ctx = useNegocioContext()
  const { usuario, pedidos, toast, usuarioId, isDemo } = ctx

  const [perfilB2BTab, setPerfilB2BTab] = useState<'empresa' | 'direcciones' | 'reposicion' | 'notificaciones' | 'seguridad'>(
    currentPath === '/negocio/mi-configuracion' ? 'notificaciones' : 'empresa',
  )
  const [notifNeg, setNotifNeg] = useState({
    pagoConfirmado: true, pedidoEnCamino: true, pedidoEntregado: true,
    recordatorioVoucher: true, nuevosCafes: false, ofertasPromos: false,
    whatsapp: true, email: true, push: false,
  })
  const [direcciones, setDirecciones] = useState<DireccionEnvioONE[]>([])
  const [dirFormAbierto, setDirFormAbierto] = useState(false)
  const [dirFormEditar, setDirFormEditar] = useState<DireccionEnvioONE | undefined>(undefined)
  const [dirFormTipo, setDirFormTipo] = useState('local')
  const [dirFormNombre, setDirFormNombre] = useState('')
  const [dirFormDir, setDirFormDir] = useState('')
  const [dirFormDistrito, setDirFormDistrito] = useState('')
  const [dirFormProvincia, setDirFormProvincia] = useState('')
  const [dirFormDpto, setDirFormDpto] = useState('Lima')
  const [dirFormRef, setDirFormRef] = useState('')
  const [dirFormTel, setDirFormTel] = useState('')
  const [dirFormPrincipal, setDirFormPrincipal] = useState(false)

  const [empNombreLocal, setEmpNombreLocal] = useState('')
  const [empDistrito, setEmpDistrito] = useState('')
  const [empVolumen, setEmpVolumen] = useState('')
  const [empNombre, setEmpNombre] = useState('')
  const [empApellido, setEmpApellido] = useState('')
  const [empTelefono, setEmpTelefono] = useState('')
  const [empGuardando, setEmpGuardando] = useState(false)

  useEffect(() => {
    if (!usuario) return
    const empNeg = (usuario as any)?.negocio
    setEmpNombreLocal(empNeg?.nombreLocal ?? '')
    setEmpDistrito(empNeg?.distritoLocal ?? '')
    setEmpVolumen(empNeg?.volumenMensual ?? '')
    setEmpNombre(empNeg?.contactoNombre ?? (usuario.nombre ?? '').split(' ')[0] ?? '')
    setEmpApellido(empNeg?.contactoApellido ?? (usuario.nombre ?? '').split(' ').slice(1).join(' ') ?? '')
    setEmpTelefono(empNeg?.telefono ?? '')
    if (empNeg?.direcciones) setDirecciones(empNeg.direcciones)
    else if (usuario.negocio?.direcciones) setDirecciones(usuario.negocio.direcciones)
  }, [usuario])

  const emp = (usuario as any)?.negocio ?? { nombreLocal: usuario?.nombre ?? '—', distritoLocal: '', etapa: 'abierto', pedidoIds: [] }
  const empRuc: string = (usuario as any)?.empresa?.ruc ?? emp?.ruc ?? ''
  const empRazonSocial: string = (usuario as any)?.empresa?.razonSocial ?? emp?.razonSocial ?? ''
  const totalGastadoCents = pedidos.filter(p => p.logisticaStatus === 'entregado').reduce((s, p) => s + p.totalCents, 0)
  const caficultoresUnicos = new Set(pedidos.flatMap(p => p.items.map(i => i.caficultorId))).size

  async function guardarDatosEmpresa() {
    setEmpGuardando(true)
    try {
      const updates: Record<string, unknown> = {
        'negocio.nombreLocal': empNombreLocal.trim() || emp?.nombreLocal,
        'negocio.distritoLocal': empDistrito,
        'negocio.volumenMensual': empVolumen,
        'negocio.contactoNombre': empNombre.trim(),
        'negocio.contactoApellido': empApellido.trim(),
        'negocio.telefono': empTelefono.trim(),
      }
      if (!isDemo) await updateUsuario(usuarioId, updates as any)
      toast('Datos guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setEmpGuardando(false)
    }
  }

  const tabsSt = (id: typeof perfilB2BTab): React.CSSProperties => ({
    padding: '8px 14px', border: 'none',
    borderBottom: perfilB2BTab === id ? '2px solid var(--tw-terra)' : '2px solid transparent',
    background: 'none', color: perfilB2BTab === id ? 'var(--tw-text)' : 'var(--tw-text-muted)',
    fontSize: 12, fontWeight: perfilB2BTab === id ? 700 : 500,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  })

  const notifRow = (key: keyof typeof notifNeg, label: string, sub?: string) => (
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

  return (
    <div>
      {/* Hero B2B */}
      <div style={{ background: 'var(--tw-card)', borderRadius: 16, overflow: 'hidden', marginBottom: 14, border: '1px solid var(--tw-border)' }}>
        {emp.fotoLocal
          ? <div style={{ width: '100%', height: 120, overflow: 'hidden' }}><img src={emp.fotoLocal} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /></div>
          : <div style={{ width: '100%', height: 72, background: 'linear-gradient(135deg, var(--tw-terra)22, var(--tw-sage)22)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 28 }}>☕</div>}
        <div style={{ padding: '12px 18px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12, marginBottom: 12 }}>
            <div>
              <h2 style={{ margin: '0 0 2px', fontSize: 20, fontWeight: 700, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)' }}>{emp.nombreLocal}</h2>
              {emp.distritoLocal && <p style={{ margin: 0, fontSize: 11, color: 'var(--tw-text-muted)' }}>{emp.distritoLocal} · Lima</p>}
              <p style={{ margin: '2px 0 0', fontSize: 10, color: 'var(--tw-text-muted)' }}>Miembro desde {usuario ? new Date().getFullYear() : '—'}</p>
            </div>
            <button onClick={() => setPerfilB2BTab('empresa')} style={{ padding: '5px 12px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', flexShrink: 0 }}>Editar →</button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8 }}>
            {[
              { label: 'Pedidos', val: pedidos.length, ico: '📦' },
              { label: 'Total comprado', val: `S/ ${(totalGastadoCents / 100).toFixed(0)}`, ico: '💰' },
              { label: 'Caficultores', val: caficultoresUnicos, ico: '☕' },
            ].map(s => (
              <div key={s.label} style={{ textAlign: 'center', padding: '10px 8px', background: 'var(--tw-bg)', borderRadius: 8 }}>
                <div style={{ fontSize: 16, marginBottom: 2 }}>{s.ico}</div>
                <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif' }}>{s.val}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{s.label}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="settings-tabs" style={{ marginBottom: 20 }}>
        {([
          { id: 'empresa', label: '🏢 Empresa' },
          { id: 'direcciones', label: '📍 Direcciones' },
          { id: 'reposicion', label: '📦 Reposición' },
          { id: 'notificaciones', label: '🔔 Notificac.' },
          { id: 'seguridad', label: '🔒 Seguridad' },
        ] as { id: typeof perfilB2BTab; label: string }[]).map(t => (
          <button key={t.id} style={{ ...tabsSt(t.id), flexShrink: 0 }} onClick={() => setPerfilB2BTab(t.id)}>{t.label}</button>
        ))}
      </div>

      {/* ── Empresa ── */}
      {perfilB2BTab === 'empresa' && (
        <div style={{ display: 'flex', gap: 20, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280, maxWidth: 520 }}>
            <div style={{ marginBottom: 20 }}>
              <div style={sTitle}>Perfil personal</div>
              <div className="grid-empresa-form" style={{ marginBottom: 10 }}>
                <div><div style={fLabel}>Nombre</div><input style={inputSt} value={empNombre} onChange={e => setEmpNombre(e.target.value)} /></div>
                <div><div style={fLabel}>Apellido</div><input style={inputSt} value={empApellido} onChange={e => setEmpApellido(e.target.value)} /></div>
              </div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>WhatsApp</div><input style={inputSt} type="tel" value={empTelefono} onChange={e => setEmpTelefono(e.target.value)} placeholder="+51 987 654 321" /></div>
              <div><div style={fLabel}>Email</div><input style={{ ...inputSt, opacity: 0.6 }} defaultValue={(emp as any)?.email ?? ''} disabled /></div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={sTitle}>Datos del negocio</div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nombre del local *</div><input style={inputSt} value={empNombreLocal} onChange={e => setEmpNombreLocal(e.target.value)} /></div>
              <div className="grid-empresa-form">
                <div>
                  <div style={fLabel}>Distrito</div>
                  <select style={{ ...inputSt, cursor: 'pointer' }} value={empDistrito} onChange={e => setEmpDistrito(e.target.value)}>
                    <option value="">Seleccionar</option>
                    {['Miraflores','Barranco','San Isidro','San Borja','Surco','Jesús María','Lince','Pueblo Libre','Magdalena','San Miguel'].map(d => <option key={d} value={d}>{d}</option>)}
                  </select>
                </div>
                <div>
                  <div style={fLabel}>Volumen mensual</div>
                  <select style={{ ...inputSt, cursor: 'pointer' }} value={empVolumen} onChange={e => setEmpVolumen(e.target.value)}>
                    <option value="">Seleccionar</option>
                    <option>Menos de 10 kg</option><option>10–30 kg</option><option>30–100 kg</option><option>100–300 kg</option><option>Más de 300 kg</option>
                  </select>
                </div>
              </div>
            </div>
            <div style={{ marginBottom: 20 }}>
              <div style={sTitle}>Datos fiscales</div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 10 }}>Se usan para emitir tus facturas. Registrados al crear tu cuenta empresa.</div>
              <div className="grid-empresa-form">
                <div>
                  <div style={fLabel}>RUC</div>
                  <input style={{ ...inputSt, opacity: 0.7, cursor: 'not-allowed' }} value={empRuc || '—'} readOnly aria-readonly="true" />
                  <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 3 }}>Vinculado a tu cuenta. Para cambiarlo escribe a tunaywasi@gmail.com</div>
                </div>
                <div>
                  <div style={fLabel}>Razón social</div>
                  <input style={{ ...inputSt, opacity: 0.7, cursor: 'not-allowed' }} value={empRazonSocial || '—'} readOnly aria-readonly="true" />
                </div>
              </div>
              <div style={{ marginTop: 10 }}>
                <div style={fLabel}>Dirección fiscal</div>
                <input style={inputSt} defaultValue={(emp as any)?.direccionFiscal ?? ''} placeholder="Av. República de Panamá 3030, San Isidro, Lima" />
              </div>
            </div>
            {/* Documentación legal KYC */}
            <div style={{ marginBottom: 20, paddingTop: 16, borderTop: '1px solid var(--tw-border)' }}>
              <div style={sTitle}>📄 Documentación legal</div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 12 }}>Sube estos documentos para completar tu verificación B2B</div>
              {([
                { id: 'ficha_sunat', label: 'Ficha SUNAT', sub: 'Consulta RUC actualizada (máx 30 días)', required: true },
                { id: 'poder_notarial', label: 'Poder notarial', sub: 'Si firmas en representación de la empresa', required: false },
                { id: 'contrato_firmado', label: 'Contrato firmado', sub: 'Contrato de compra-venta TunayWasi', required: true },
              ] as { id: string; label: string; sub: string; required: boolean }[]).map(doc => (
                <div key={doc.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '12px 14px', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'var(--tw-card)', marginBottom: 8 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 8, background: 'rgba(201,110,75,0.08)', border: '2px dashed rgba(201,110,75,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0 }}>📎</div>
                  <div style={{ flex: 1 }}>
                    <p style={{ margin: '0 0 2px', fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
                      {doc.label}{doc.required && <span style={{ marginLeft: 6, fontSize: 9, color: 'var(--tw-terra)', fontWeight: 700 }}>requerido</span>}
                    </p>
                    <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>{doc.sub}</p>
                  </div>
                  <button style={{ padding: '7px 14px', borderRadius: 7, border: '1px solid var(--tw-terra)', background: 'rgba(201,110,75,0.08)', color: 'var(--tw-terra)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap' }}>Subir</button>
                </div>
              ))}
            </div>
            {/* Datos bancarios */}
            <div style={{ marginBottom: 20, paddingTop: 16, borderTop: '1px solid var(--tw-border)' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                <div style={sTitle}>🏦 Datos bancarios</div>
                <span style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', background: 'rgba(143,175,138,0.1)', padding: '2px 6px', borderRadius: 4 }}>Opcional</span>
              </div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 10 }}>
                <div>
                  <div style={fLabel}>Banco</div>
                  <select style={{ ...inputSt, cursor: 'pointer' }}>
                    <option value="">Seleccionar...</option>
                    <option>BCP</option><option>BBVA</option><option>Interbank</option>
                    <option>Scotiabank</option><option>BanBif</option><option>Pichincha</option>
                  </select>
                </div>
                <div>
                  <div style={fLabel}>Tipo de cuenta</div>
                  <select style={{ ...inputSt, cursor: 'pointer' }}>
                    <option value="">Seleccionar...</option>
                    <option>Cuenta corriente</option><option>Cuenta de ahorros</option>
                  </select>
                </div>
              </div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nº de cuenta</div><input style={inputSt} type="text" placeholder="123-456789-0-12" /></div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nº interbancario (CCI)</div><input style={inputSt} type="text" placeholder="002-123-456789012-99" /></div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Titular de la cuenta</div><input style={inputSt} type="text" placeholder="Razón social o nombre completo" /></div>
              <div style={{ padding: '10px 12px', background: 'rgba(143,175,138,0.06)', border: '1px solid rgba(143,175,138,0.15)', borderRadius: 8 }}>
                <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-sage)', fontFamily: 'Montserrat, sans-serif' }}>💡 Usamos estos datos para coordinar devoluciones y liquidaciones cuando aplique.</p>
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <button style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
              <button onClick={guardarDatosEmpresa} disabled={empGuardando} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: empGuardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{empGuardando ? 'Guardando…' : 'Guardar cambios'}</button>
            </div>
          </div>
          {/* Card modalidades */}
          <div style={{ width: 220, flexShrink: 0 }}>
            <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 10, padding: 14 }}>
              <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>📋 Modalidades de compra</div>
              <div style={{ marginBottom: 8, paddingBottom: 8, borderBottom: '1px solid var(--tw-border)' }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-terra)', marginBottom: 2 }}>Precio fijo</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Disponible en todos los lotes. Reclamo 48h.</div>
              </div>
              <div>
                <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', marginBottom: 2 }}>Precio negociable</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Solo en lotes habilitados. Reclamo 72h.</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── Direcciones ── */}
      {perfilB2BTab === 'direcciones' && (
        <div style={{ maxWidth: 520 }}>
          {!dirFormAbierto && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <div style={sTitle}>Mis direcciones</div>
                {direcciones.length < 3
                  ? <button onClick={() => { setDirFormEditar(undefined); setDirFormTipo('local'); setDirFormNombre(''); setDirFormDir(''); setDirFormDistrito(''); setDirFormProvincia(''); setDirFormDpto('Lima'); setDirFormRef(''); setDirFormTel(''); setDirFormPrincipal(false); setDirFormAbierto(true) }} style={{ padding: '6px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>+ Agregar</button>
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
                    <button onClick={() => { setDirFormEditar(dir); setDirFormTipo(dir.tipo); setDirFormNombre(dir.nombre); setDirFormDir(dir.direccion); setDirFormDistrito(dir.distrito); setDirFormProvincia(dir.provincia); setDirFormDpto(dir.departamento); setDirFormRef(dir.referencia); setDirFormTel(dir.telefono); setDirFormPrincipal(dir.esPrincipal); setDirFormAbierto(true) }} style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, cursor: 'pointer' }}>Editar</button>
                    {!dir.esPrincipal && (
                      <button
                        onClick={async () => { const u = direcciones.filter(d => d.id !== dir.id); setDirecciones(u); try { if (!isDemo) await updateDireccionesNegocio(usuarioId, u) } catch { toast('Error al eliminar', 'error') } }}
                        style={{ padding: '4px 10px', borderRadius: 6, border: '1px solid rgba(239,68,68,.3)', background: 'transparent', color: '#ef4444', fontSize: 10, cursor: 'pointer' }}
                      >×</button>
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
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nombre de referencia</div><input value={dirFormNombre} onChange={e => setDirFormNombre(e.target.value)} style={inputSt} placeholder="Local Miraflores" /></div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Dirección *</div><input value={dirFormDir} onChange={e => setDirFormDir(e.target.value)} style={inputSt} placeholder="Av. Los Olivos 234" /></div>
              <div className="grid-empresa-form" style={{ marginBottom: 10 }}>
                <div><div style={fLabel}>Distrito *</div><input value={dirFormDistrito} onChange={e => setDirFormDistrito(e.target.value)} style={inputSt} placeholder="Miraflores" /></div>
                <div><div style={fLabel}>Provincia</div><input value={dirFormProvincia} onChange={e => setDirFormProvincia(e.target.value)} style={inputSt} placeholder="Lima" /></div>
              </div>
              <div style={{ marginBottom: 16 }}><div style={fLabel}>Referencia adicional</div><input value={dirFormRef} onChange={e => setDirFormRef(e.target.value)} style={inputSt} placeholder="Frente al parque, 2do piso" /></div>
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setDirFormAbierto(false)} style={{ flex: 1, padding: '11px 0', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>Cancelar</button>
                <button
                  onClick={async () => {
                    if (!dirFormDir.trim() || !dirFormDistrito.trim()) return
                    const nueva: DireccionEnvioONE = { id: dirFormEditar?.id ?? `dir-${Date.now()}`, tipo: dirFormTipo as DireccionEnvioONE['tipo'], nombre: dirFormNombre, direccion: dirFormDir, distrito: dirFormDistrito, provincia: dirFormProvincia, departamento: dirFormDpto, codigoPostal: '', referencia: dirFormRef, telefono: dirFormTel, esPrincipal: dirFormPrincipal }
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

      {/* ── Reposición ── */}
      {perfilB2BTab === 'reposicion' && (
        <div style={{ maxWidth: 520 }}>
          <div style={sTitle}>Reposiciones programadas</div>
          {pedidos.filter(p => (p as any).autoRestock).length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <p style={{ fontSize: 32, marginBottom: 8 }}>📅</p>
              <p style={{ fontSize: 14, color: 'var(--tw-text)', fontWeight: 700, marginBottom: 6 }}>Sin reposiciones activas</p>
              <p style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: 16 }}>Cuando programes una reposición automática aparecerá aquí</p>
              <button onClick={() => navigate('/')} style={{ padding: '10px 20px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Explorar catálogo →</button>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {pedidos.filter(p => (p as any).autoRestock).map(p => (
                <div key={p.id} style={{ background: 'var(--tw-card)', borderRadius: 10, padding: '12px 16px', border: '1px solid var(--tw-border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{p.items[0]?.productoNombre}</div>
                    <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>{(p as any).autoRestockFreq ?? 'Cada 15 días'} · {p.items[0]?.caficultorNombre}</div>
                  </div>
                  <span style={{ padding: '3px 10px', borderRadius: 20, background: 'rgba(143,175,138,.12)', color: 'var(--tw-sage)', fontSize: 10, fontWeight: 700 }}>Activa</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Notificaciones ── */}
      {perfilB2BTab === 'notificaciones' && (
        <div>
          <NotificacionesNegocio
            negocioId={usuarioId}
            demo={isDemo}
            inline={true}
            onNavigatePedido={_id => navigate('/negocio/mis-compras')}
            onNavigateCotizacion={() => navigate('/negocio/mis-compras')}
            onNavigateProducto={() => navigate('/')}
          />
          <div style={{ marginTop: 24, maxWidth: 520 }}>
            <div style={sTitle}>Preferencias de canal</div>
            <div style={{ marginBottom: 20 }}>{notifRow('whatsapp', 'WhatsApp')}{notifRow('email', 'Email')}{notifRow('push', 'Push (app Android)')}</div>
            <div style={{ marginBottom: 20 }}><div style={sTitle}>Alertas de pedidos</div>{notifRow('pagoConfirmado', 'Pago confirmado')}{notifRow('pedidoEnCamino', 'Pedido en camino')}{notifRow('pedidoEntregado', 'Pedido entregado')}{notifRow('recordatorioVoucher', 'Recordatorio voucher')}</div>
            <div style={{ marginBottom: 20 }}><div style={sTitle}>Ofertas</div>{notifRow('nuevosCafes', 'Nuevos cafés disponibles')}{notifRow('ofertasPromos', 'Ofertas y promociones')}</div>
            <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
              <button onClick={() => toast('Preferencias guardadas', 'ok')} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Guardar preferencias</button>
            </div>
          </div>
        </div>
      )}

      {/* ── Seguridad ── */}
      {perfilB2BTab === 'seguridad' && (
        <div style={{ maxWidth: 520 }}>
          <div style={{ marginBottom: 20 }}>
            <div style={sTitle}>Contraseña</div>
            <div style={{ marginBottom: 10 }}><div style={fLabel}>Contraseña actual</div><input style={inputSt} type="password" placeholder="••••••••" /></div>
            <div className="grid-empresa-form" style={{ marginBottom: 10 }}>
              <div><div style={fLabel}>Nueva contraseña</div><input style={inputSt} type="password" placeholder="Mínimo 8 caracteres" /></div>
              <div><div style={fLabel}>Confirmar</div><input style={inputSt} type="password" placeholder="Repetir nueva" /></div>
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
          <div style={{ marginTop: 24 }}>
            <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 600 }}>
              <span style={{ fontSize: 16 }}>🚪</span><span>Cerrar sesión</span>
            </button>
          </div>
        </div>
      )}

      {/* Botón cerrar sesión global */}
      {perfilB2BTab !== 'seguridad' && (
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

const NegocioMiCuenta: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioMiCuentaContent currentPath={currentPath} />
  </NegocioLayout>
)

export default NegocioMiCuenta

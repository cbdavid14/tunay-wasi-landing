import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { updateUsuario } from '../../service'
import { cerrarSesion } from '../../authService'
import { selloEmpresa, SELLO_EMPRESA, textoRucEmpresa } from '../../selloEmpresa'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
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

const NegocioMiCuentaContent: React.FC<{ currentPath: string }> = ({ currentPath }) => {
  const ctx = useNegocioContext()
  const { usuario, toast, usuarioId, isDemo } = ctx

  const [empNombreLocal, setEmpNombreLocal] = useState('')
  const [empDistrito, setEmpDistrito] = useState('')
  const [empVolumen, setEmpVolumen] = useState('')
  const [empNombre, setEmpNombre] = useState('')
  const [empApellido, setEmpApellido] = useState('')
  const [empTelefono, setEmpTelefono] = useState('')
  const [empCargo, setEmpCargo] = useState('')
  const [empRubro, setEmpRubro] = useState('')
  const [empCiudad, setEmpCiudad] = useState('')
  const [empDirFiscal, setEmpDirFiscal] = useState('')
  const [empEmailCorp, setEmpEmailCorp] = useState('')
  const [empTipoCafe, setEmpTipoCafe] = useState('')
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
    setEmpCargo(empNeg?.cargo ?? '')
    setEmpRubro(empNeg?.rubro ?? (usuario as any)?.empresa?.rubro ?? '')
    setEmpCiudad(empNeg?.ciudad ?? empNeg?.distritoLocal ?? '')
    setEmpDirFiscal(empNeg?.direccionFiscal ?? (usuario as any)?.empresa?.direccionFiscal ?? '')
    setEmpEmailCorp(empNeg?.emailCorp ?? (usuario as any)?.email ?? '')
    setEmpTipoCafe(empNeg?.tipoCafe ?? '')
  }, [usuario])

  const emp = (usuario as any)?.negocio ?? { nombreLocal: usuario?.nombre ?? '—', distritoLocal: '', etapa: 'abierto', pedidoIds: [] }
  const empRuc: string = (usuario as any)?.empresa?.ruc ?? emp?.ruc ?? ''
  const empRazonSocial: string = (usuario as any)?.empresa?.razonSocial ?? emp?.razonSocial ?? ''
  // B2B-05b: "verificada" solo con empresa.estadoAprobacion === 'APPROVED'
  const sello = selloEmpresa({ ...(usuario as any)?.empresa, ruc: empRuc })
  const selloInfo = SELLO_EMPRESA[sello]
  const rucInfo = textoRucEmpresa(sello, empRuc)
  const selloBadge = <span className="po-sello" style={{ fontSize: 9, fontWeight: 700, padding: '3px 10px', borderRadius: 10, background: selloInfo.fondo, color: selloInfo.color, border: `1px solid ${selloInfo.borde}` }}>{selloInfo.ico} {selloInfo.etiqueta}</span>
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
        'negocio.cargo': empCargo.trim(),
        'negocio.rubro': empRubro.trim(),
        'negocio.ciudad': empCiudad.trim(),
        'negocio.direccionFiscal': empDirFiscal.trim(),
        'negocio.emailCorp': empEmailCorp.trim(),
        'negocio.tipoCafe': empTipoCafe.trim(),
      }
      if (!isDemo) await updateUsuario(usuarioId, updates as any)
      toast('Datos guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setEmpGuardando(false)
    }
  }

  if (currentPath === '/negocio/mi-cuenta') {
    const initials = ((empNombre.charAt(0)) + (empApellido.charAt(0))).toUpperCase() || (emp.nombreLocal ?? '?').charAt(0).toUpperCase()
    const estadoEmpresa = (usuario as any)?.empresa?.estadoAprobacion
    return (
      <div>
        <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20 }}>👤 Mi Cuenta</div>
        <div style={{ background: 'var(--tw-card)', borderRadius: 14, border: '1px solid var(--tw-border)', padding: '16px 20px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 56, height: 56, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 800, color: '#fff', flexShrink: 0 }}>{initials}</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)' }}>{empNombre} {empApellido}</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>{empCargo || 'Responsable de compras'} · {empRazonSocial || emp.nombreLocal}</div>
            <div style={{ marginTop: 6 }}>{selloBadge}</div>
          </div>
        </div>
        <div className="po-cols" style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 280, maxWidth: 480 }}>
            <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
              <div style={sTitle}>Datos personales</div>
              <div style={{ marginBottom: 10 }}><div style={fLabel}>Nombre completo</div><input style={inputSt} value={`${empNombre} ${empApellido}`.trim()} onChange={e => { const p = e.target.value.split(' '); setEmpNombre(p[0] ?? ''); setEmpApellido(p.slice(1).join(' ')) }} /></div>
              <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
                <div><div style={fLabel}>WhatsApp</div><input style={inputSt} type="tel" value={empTelefono} onChange={e => setEmpTelefono(e.target.value)} placeholder="+51 9xx xxx xxx" /></div>
                <div><div style={fLabel}>Cargo</div><input style={inputSt} value={empCargo} onChange={e => setEmpCargo(e.target.value)} placeholder="Gerente de Compras" /></div>
              </div>
              <div><div style={fLabel}>Email</div><input style={{ ...inputSt, opacity: 0.6 }} value={usuario?.email ?? ''} readOnly /></div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
              <button style={{ flex: 1, padding: '8px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }} onClick={() => { setEmpNombre((usuario as any)?.negocio?.contactoNombre ?? ''); setEmpApellido((usuario as any)?.negocio?.contactoApellido ?? ''); setEmpTelefono((usuario as any)?.negocio?.telefono ?? ''); setEmpCargo((usuario as any)?.negocio?.cargo ?? '') }}>Cancelar</button>
              <button onClick={guardarDatosEmpresa} disabled={empGuardando} style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: empGuardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{empGuardando ? 'Guardando…' : 'Guardar cambios'}</button>
            </div>
            <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 600 }}>
              <span>🚪</span><span>Cerrar sesión</span>
            </button>
          </div>
          <div style={{ width: 220, flexShrink: 0 }}>
            <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 16, position: 'sticky', top: 0 }}>
              <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 14 }}>🏢 Mi Empresa</div>
              {[
                { ico: rucInfo.ico, t: empRazonSocial || emp.nombreLocal || '—', s: rucInfo.texto },
                { ico: estadoEmpresa === 'APPROVED' ? '✅' : estadoEmpresa === 'REJECTED' || estadoEmpresa === 'SUSPENDED' ? '❌' : estadoEmpresa === 'PENDING_APPROVAL' ? '⏳' : '⚠️', t: 'Contrato B2B', s: estadoEmpresa === 'APPROVED' ? 'Firmado digitalmente' : estadoEmpresa === 'REJECTED' ? 'Solicitud rechazada' : estadoEmpresa === 'SUSPENDED' ? 'Cuenta suspendida' : estadoEmpresa === 'PENDING_APPROVAL' ? 'Pendiente de validar' : 'Completa tus datos' },
                { ico: emp?.fotoLocal ? '✅' : '⚠️', t: emp?.fotoLocal ? 'Logo registrado' : 'Logo pendiente', s: emp?.fotoLocal ? 'Tu logo está visible' : 'Sube el logo de empresa' },
              ].map((r, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                  <span style={{ fontSize: 14, flexShrink: 0 }}>{r.ico}</span>
                  <div><div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)' }}>{r.t}</div><div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{r.s}</div></div>
                </div>
              ))}
              <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--tw-border)' }}>
                <button onClick={() => navigate('/negocio/mi-empresa')} style={{ width: '100%', padding: '8px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>🏢 Ver Mi Empresa →</button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  const estadoEmpresa = (usuario as any)?.empresa?.estadoAprobacion
  const checks = [!!empRuc, estadoEmpresa !== 'PENDING_APPROVAL', !!(emp as any)?.banco, !!emp?.fotoLocal]
  const pct = Math.round(checks.filter(Boolean).length / checks.length * 100)

  return (
    <div>
      <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20 }}>🏢 Mi Empresa</div>
      <div style={{ background: 'var(--tw-card)', borderRadius: 14, border: '1px solid var(--tw-border)', padding: '16px 20px', marginBottom: 24, display: 'flex', alignItems: 'center', gap: 14 }}>
        <div style={{ width: 56, height: 56, borderRadius: 12, background: 'rgba(232,184,75,.12)', border: '1px solid rgba(232,184,75,.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>🏢</div>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)' }}>{empRazonSocial || emp.nombreLocal || '—'}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginTop: 2 }}>{empRuc ? `RUC: ${empRuc}` : 'RUC pendiente'} · {empCiudad || empDistrito || 'Lima'}</div>
          <div style={{ marginTop: 6 }}>{selloBadge}</div>
          {selloInfo.detalle && <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 4 }}>{selloInfo.detalle}</div>}
        </div>
      </div>
      <div className="po-cols" style={{ display: 'flex', gap: 24, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 280, maxWidth: 520 }}>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
            <div style={sTitle}>Datos de la empresa</div>
            <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <div><div style={fLabel}>Razón social</div><input style={{ ...inputSt, opacity: 0.7, cursor: 'not-allowed' }} value={empRazonSocial || '—'} readOnly /></div>
              <div><div style={fLabel}>RUC</div><input style={{ ...inputSt, opacity: 0.7, cursor: 'not-allowed' }} value={empRuc || '—'} readOnly /></div>
            </div>
            <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
              <div><div style={fLabel}>Rubro</div><input style={inputSt} value={empRubro} onChange={e => setEmpRubro(e.target.value)} placeholder="Tostadora / Importadora" /></div>
              <div><div style={fLabel}>Ciudad</div><input style={inputSt} value={empCiudad} onChange={e => setEmpCiudad(e.target.value)} placeholder="Lima" /></div>
            </div>
            <div style={{ marginBottom: 10 }}><div style={fLabel}>Dirección fiscal</div><input style={inputSt} value={empDirFiscal} onChange={e => setEmpDirFiscal(e.target.value)} placeholder="Av. República de Panamá 3030, San Isidro, Lima" /></div>
            <div><div style={fLabel}>Email corporativo</div><input style={inputSt} type="email" value={empEmailCorp} onChange={e => setEmpEmailCorp(e.target.value)} placeholder="compras@empresa.pe" /></div>
          </div>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 20, marginBottom: 16 }}>
            <div style={sTitle}>Perfil de compra</div>
            <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
              <div>
                <div style={fLabel}>Volumen mensual</div>
                <select style={{ ...inputSt, cursor: 'pointer' }} value={empVolumen} onChange={e => setEmpVolumen(e.target.value)}>
                  <option value="">Seleccionar</option>
                  <option>Menos de 10 kg</option><option>10–30 kg</option><option>30–100 kg</option><option>100–300 kg</option><option>Más de 300 kg</option>
                </select>
              </div>
              <div><div style={fLabel}>Tipo de café</div><input style={inputSt} value={empTipoCafe} onChange={e => setEmpTipoCafe(e.target.value)} placeholder="Especialidad" /></div>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
            <button style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
            <button onClick={guardarDatosEmpresa} disabled={empGuardando} style={{ padding: '7px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: empGuardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{empGuardando ? 'Guardando…' : 'Guardar cambios'}</button>
          </div>
        </div>
        <div style={{ width: 220, flexShrink: 0 }}>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 16, position: 'sticky', top: 0 }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 14 }}>🏢 Estado empresa</div>
            {[
              { ico: rucInfo.ico, t: 'RUC', s: !empRuc ? 'Se pide en tu primer pedido' : sello === 'VERIFICADA' ? 'Verificado · SUNAT · Contribuyente activo' : sello === 'EN_VALIDACION' ? 'En validación' : 'Sin verificar' },
              { ico: estadoEmpresa === 'APPROVED' ? '✅' : estadoEmpresa === 'REJECTED' || estadoEmpresa === 'SUSPENDED' ? '❌' : estadoEmpresa === 'PENDING_APPROVAL' ? '⏳' : '⚠️', t: 'Documentación legal', s: estadoEmpresa === 'APPROVED' ? 'Contrato B2B firmado' : estadoEmpresa === 'REJECTED' ? 'Solicitud rechazada' : estadoEmpresa === 'SUSPENDED' ? 'Cuenta suspendida' : estadoEmpresa === 'PENDING_APPROVAL' ? 'En revisión' : 'Completa tus datos' },
              { ico: (emp as any)?.banco ? '✅' : '⚠️', t: 'Datos bancarios', s: (emp as any)?.banco ? `${(emp as any).banco} · Cuenta registrada` : 'Pendiente de registro' },
              { ico: emp?.fotoLocal ? '✅' : '⚠️', t: 'Logo empresa', s: emp?.fotoLocal ? 'Logo registrado' : 'Sube el logo para tu perfil' },
            ].map((r, i) => (
              <div key={i} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 14, flexShrink: 0 }}>{r.ico}</span>
                <div><div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)' }}>{r.t}</div><div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{r.s}</div></div>
              </div>
            ))}
            <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--tw-border)' }}>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 4 }}>Completado</div>
              <div style={{ height: 5, background: 'var(--tw-border)', borderRadius: 3, overflow: 'hidden' }}>
                <div style={{ width: `${pct}%`, height: '100%', background: 'var(--tw-sage)', borderRadius: 3, transition: 'width .3s' }} />
              </div>
              <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', marginTop: 4 }}>{pct}% completo</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const NegocioMiCuenta: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioMiCuentaContent currentPath={currentPath} />
  </NegocioLayout>
)

export default NegocioMiCuenta

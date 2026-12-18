import React, { useState, useRef, useEffect } from 'react'
import { navigate } from '@/router'
import { db } from '../../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { cerrarSesion } from '../../../authService'
import type { UsuarioONE } from '../../../types'
import { selloEmpresa, SELLO_EMPRESA, textoRucEmpresa } from '../../../selloEmpresa'

interface Props {
  usuarioId: string
  inicial: string
  avatarBadge?: number
}

const inputSt: React.CSSProperties = {
  width: '100%', background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
  borderRadius: 7, padding: '6px 9px', fontSize: 11, color: 'var(--tw-text)',
  fontFamily: 'Montserrat, sans-serif', outline: 'none', boxSizing: 'border-box',
}
const lbl: React.CSSProperties = { fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3, display: 'block' }

const NegocioCuentaDropdown: React.FC<Props> = ({ usuarioId, inicial, avatarBadge = 0 }) => {
  const [abierto, setAbierto]     = useState(false)
  const [usuario, setUsuario]     = useState<UsuarioONE | null>(null)
  const [nombre, setNombre]       = useState('')
  const [apellido, setApellido]   = useState('')
  const [telefono, setTelefono]   = useState('')
  const [cargo, setCargo]         = useState('')
  const [guardando, setGuardando] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!abierto || usuario) return
    getDoc(doc(db, 'one_usuarios', usuarioId)).then(snap => {
      if (!snap.exists()) return
      const u = snap.data() as UsuarioONE
      setUsuario(u)
      const neg = (u as any)?.negocio
      setNombre(neg?.contactoNombre ?? (u.nombre ?? '').split(' ')[0] ?? '')
      setApellido(neg?.contactoApellido ?? (u.nombre ?? '').split(' ').slice(1).join(' ') ?? '')
      setTelefono(neg?.telefono ?? '')
      setCargo(neg?.cargo ?? '')
    })
  }, [abierto, usuario, usuarioId])

  useEffect(() => {
    if (!abierto) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setAbierto(false)
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [abierto])

  const cancelar = () => {
    const neg = (usuario as any)?.negocio
    setNombre(neg?.contactoNombre ?? '')
    setApellido(neg?.contactoApellido ?? '')
    setTelefono(neg?.telefono ?? '')
    setCargo(neg?.cargo ?? '')
  }

  const guardar = async () => {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', usuarioId), {
        'negocio.contactoNombre':   nombre.trim(),
        'negocio.contactoApellido': apellido.trim(),
        'negocio.telefono':         telefono.trim(),
        'negocio.cargo':            cargo.trim(),
      })
      setUsuario(u => u ? { ...u, negocio: { ...(u as any).negocio, contactoNombre: nombre, contactoApellido: apellido, telefono, cargo } } as any : u)
    } catch { /* silent */ }
    finally { setGuardando(false) }
  }

  const neg = (usuario as any)?.negocio ?? {}
  const emp = (usuario as any)?.empresa ?? {}
  const empRazonSocial: string = emp?.razonSocial ?? neg?.razonSocial ?? neg?.nombreLocal ?? '—'
  const empRuc: string         = emp?.ruc ?? neg?.ruc ?? ''
  const estadoEmp              = emp?.estadoAprobacion
  // B2B-05b: "verificada" solo con empresa.estadoAprobacion === 'APPROVED'
  const sello                  = selloEmpresa({ ...emp, ruc: empRuc })
  const selloInfo              = SELLO_EMPRESA[sello]
  const rucInfo                = textoRucEmpresa(sello, empRuc)
  const initials = ((nombre.charAt(0)) + (apellido.charAt(0))).toUpperCase() || inicial

  const miniRow = (ico: string, titulo: string, sub: string) => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 10 }}>
      <span style={{ fontSize: 14, flexShrink: 0 }}>{ico}</span>
      <div>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)' }}>{titulo}</div>
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{sub}</div>
      </div>
    </div>
  )

  return (
    <div ref={ref} style={{ position: 'relative', flexShrink: 0 }}>
      {/* Avatar button */}
      <div
        onClick={() => setAbierto(o => !o)}
        style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', position: 'relative' }}
      >
        <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
          {inicial}
        </div>
        {avatarBadge > 0 && (
          <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 14, height: 14, borderRadius: 7, background: '#ef4444', border: '2px solid var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 700, color: '#fff', padding: '0 2px' }}>
            {avatarBadge > 9 ? '9+' : avatarBadge}
          </span>
        )}
      </div>

      {/* Dropdown */}
      {abierto && (
        <div style={{
          position: 'fixed', top: 56, right: 12, width: 420, maxWidth: 'calc(100vw - 24px)',
          background: 'var(--tw-bg)', border: '1px solid var(--tw-border)', borderRadius: 14,
          boxShadow: '0 8px 32px rgba(0,0,0,.18)', zIndex: 500,
          display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 72px)', overflow: 'hidden',
          fontFamily: 'Montserrat, sans-serif',
        }}>
          {/* Header */}
          <div style={{ padding: '14px 16px 12px', borderBottom: '1px solid var(--tw-border)', flexShrink: 0 }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>👤 Mi Cuenta</div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 42, height: 42, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, fontWeight: 800, color: '#fff', flexShrink: 0 }}>{initials}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', textTransform: 'uppercase' }}>{nombre} {apellido}</div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 1 }}>{cargo || 'Responsable de compras'} · {empRazonSocial}</div>
                <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 10, background: selloInfo.fondo, color: selloInfo.color, border: `1px solid ${selloInfo.borde}`, display: 'inline-block', marginTop: 4 }}>{selloInfo.ico} {selloInfo.etiqueta}</span>
              </div>
            </div>
          </div>

          {/* Body */}
          <div style={{ overflowY: 'auto', flex: 1, padding: 16 }}>
            {!usuario ? (
              <div style={{ display: 'flex', justifyContent: 'center', padding: '30px 0' }}>
                <div style={{ width: 20, height: 20, border: '2px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
                <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
              </div>
            ) : (
              <div style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
                {/* Izquierda: form */}
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 14, marginBottom: 12 }}>
                    <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--tw-border)' }}>Datos personales</div>
                    <div style={{ marginBottom: 8 }}>
                      <label style={lbl}>Nombre completo</label>
                      <input style={inputSt} value={`${nombre} ${apellido}`.trim()} onChange={e => { const p = e.target.value.split(' '); setNombre(p[0] ?? ''); setApellido(p.slice(1).join(' ')) }} />
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 8 }}>
                      <div>
                        <label style={lbl}>WhatsApp</label>
                        <input style={inputSt} type="tel" value={telefono} onChange={e => setTelefono(e.target.value)} placeholder="+51 9xx xxx xxx" />
                      </div>
                      <div>
                        <label style={lbl}>Cargo</label>
                        <input style={inputSt} value={cargo} onChange={e => setCargo(e.target.value)} placeholder="Gerente de Compras" />
                      </div>
                    </div>
                    <div>
                      <label style={lbl}>Email</label>
                      <input style={{ ...inputSt, opacity: 0.6 }} value={usuario?.email ?? ''} readOnly />
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
                    <button onClick={cancelar} style={{ flex: 1, padding: '7px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 10, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Cancelar</button>
                    <button onClick={guardar} disabled={guardando} style={{ flex: 1, padding: '7px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{guardando ? 'Guardando…' : 'Guardar cambios'}</button>
                  </div>
                  <button onClick={() => { void cerrarSesion() }} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 12px', borderRadius: 10, border: '1px solid rgba(239,68,68,.2)', background: 'rgba(239,68,68,.04)', color: '#e74c3c', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 600, width: '100%' }}>
                    <span>🚪</span><span>Cerrar sesión</span>
                  </button>
                </div>

                {/* Derecha: Mi Empresa mini */}
                <div style={{ width: 160, flexShrink: 0 }}>
                  <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 12 }}>
                    <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 10 }}>🏢 Mi Empresa</div>
                    {miniRow(rucInfo.ico, empRazonSocial, rucInfo.texto)}
                    {miniRow(
                      estadoEmp === 'APPROVED' ? '✅' : estadoEmp === 'REJECTED' || estadoEmp === 'SUSPENDED' ? '❌' : '⏳',
                      'Contrato B2B',
                      estadoEmp === 'APPROVED' ? 'Firmado digitalmente'
                        : estadoEmp === 'REJECTED' ? 'Solicitud rechazada'
                        : estadoEmp === 'SUSPENDED' ? 'Cuenta suspendida'
                        : estadoEmp === 'PENDING_APPROVAL' ? 'Pendiente de validar'
                        : 'Completa tus datos de empresa'
                    )}
                    {miniRow(neg?.fotoLocal ? '✅' : '⚠️', neg?.fotoLocal ? 'Logo registrado' : 'Logo pendiente', neg?.fotoLocal ? 'Tu logo está visible' : 'Sube el logo de empresa')}
                    <div style={{ marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--tw-border)' }}>
                      <button onClick={() => { setAbierto(false); navigate('/negocio/mi-empresa') }} style={{ width: '100%', padding: '6px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 10, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>🏢 Ver Mi Empresa →</button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

export default NegocioCuentaDropdown

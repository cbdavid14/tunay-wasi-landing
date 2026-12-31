import React, { useEffect, useState } from 'react'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { updateDireccionesNegocio } from '../../service'
import { cerrarSesion } from '../../authService'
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

const ConsumoMiCuentaContent: React.FC<{ currentPath: string }> = ({ currentPath: _currentPath }) => {
  const ctx = useConsumoContext()
  const { usuario, pedidos: _pedidos, toast, usuarioId, isDemo } = ctx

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

  const puedeAgregar = direcciones.length < 3

  return (
    <div style={{ maxWidth: 600 }}>
      {/* Título — MVP B2C: solo direcciones (sin preferencias de notificaciones ni cambio de contraseña) */}
      <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20 }}>⚙️ Configuración</div>

      {/* ── Direcciones ── */}
      {(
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
              <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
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

      {/* Botón cerrar sesión */}
      {(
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

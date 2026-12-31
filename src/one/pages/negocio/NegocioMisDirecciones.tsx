import React, { useEffect, useState } from 'react'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { updateDireccionesNegocio } from '../../service'
import type { DireccionEnvioONE } from '../../types'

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

const NegocioMisDireccionesContent: React.FC = () => {
  const { usuario, toast, usuarioId, isDemo } = useNegocioContext()

  const [direcciones, setDirecciones] = useState<DireccionEnvioONE[]>([])
  const [formAbierto, setFormAbierto] = useState(false)
  const [editando, setEditando] = useState<DireccionEnvioONE | undefined>(undefined)
  const [nombre, setNombre] = useState('')
  const [dir, setDir] = useState('')
  const [distrito, setDistrito] = useState('')
  const [provincia, setProvincia] = useState('')
  const [dpto, setDpto] = useState('Lima')
  const [ref, setRef] = useState('')
  const [tel, setTel] = useState('')
  const [principal, setPrincipal] = useState(false)
  const [guardando, setGuardando] = useState(false)

  useEffect(() => {
    const dirs = (usuario?.negocio as any)?.direcciones ?? (usuario?.empresa as any)?.direcciones
    if (dirs) setDirecciones(dirs)
  }, [usuario])

  const abrirNueva = () => {
    setEditando(undefined)
    setNombre(''); setDir(''); setDistrito(''); setProvincia(''); setDpto('Lima')
    setRef(''); setTel(''); setPrincipal(false)
    setFormAbierto(true)
  }

  const abrirEditar = (d: DireccionEnvioONE) => {
    setEditando(d)
    setNombre(d.nombre ?? ''); setDir(d.direccion ?? ''); setDistrito(d.distrito ?? '')
    setProvincia(d.provincia ?? ''); setDpto(d.departamento ?? 'Lima')
    setRef(d.referencia ?? ''); setTel(d.telefono ?? ''); setPrincipal(d.esPrincipal ?? false)
    setFormAbierto(true)
  }

  const guardar = async () => {
    if (!nombre.trim() || !dir.trim() || !distrito.trim()) {
      toast('Completa nombre, dirección y distrito', 'error'); return
    }
    setGuardando(true)
    try {
      const nueva: DireccionEnvioONE = {
        id: editando?.id ?? Date.now().toString(),
        tipo: 'local',
        nombre, direccion: dir, distrito, provincia, departamento: dpto,
        codigoPostal: '',
        referencia: ref, telefono: tel, esPrincipal: principal,
      }
      let nuevas: DireccionEnvioONE[]
      if (editando) {
        nuevas = direcciones.map(d => d.id === editando.id ? nueva : d)
      } else {
        nuevas = [...direcciones, nueva]
      }
      if (principal) nuevas = nuevas.map(d => ({ ...d, esPrincipal: d.id === nueva.id }))
      if (!isDemo) await updateDireccionesNegocio(usuarioId, nuevas)
      setDirecciones(nuevas)
      toast(editando ? 'Dirección actualizada' : 'Dirección agregada', 'ok')
      setFormAbierto(false)
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
    }
  }

  const eliminar = async (id: string) => {
    const nuevas = direcciones.filter(d => d.id !== id)
    try {
      if (!isDemo) await updateDireccionesNegocio(usuarioId, nuevas)
      setDirecciones(nuevas)
      toast('Dirección eliminada', 'ok')
    } catch {
      toast('Error al eliminar', 'error')
    }
  }

  return (
    <div style={{ maxWidth: 700 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
            Mis Direcciones
          </h1>
          <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: 0 }}>
            Gestiona tus direcciones de entrega
          </p>
        </div>
        <button onClick={abrirNueva} style={{
          padding: '8px 16px', background: 'var(--tw-terra)', color: '#fff',
          border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
          fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
        }}>+ Nueva dirección</button>
      </div>

      {direcciones.length === 0 && !formAbierto && (
        <div style={{ textAlign: 'center', padding: '40px 20px', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 12 }}>
          <div style={{ fontSize: 32, marginBottom: 12 }}>📍</div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>Sin direcciones guardadas</div>
          <div>Agrega una dirección de entrega para agilizar tus pedidos</div>
        </div>
      )}

      <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 20 }}>
        {direcciones.map(d => (
          <div key={d.id} style={{
            background: 'var(--tw-card)', border: d.esPrincipal ? '1px solid var(--tw-terra)' : '1px solid var(--tw-border)',
            borderRadius: 10, padding: '14px 16px', display: 'flex', alignItems: 'flex-start', gap: 12,
          }}>
            <span style={{ fontSize: 20, flexShrink: 0 }}>📍</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                {d.nombre} {d.esPrincipal && <span style={{ fontSize: 9, background: 'var(--tw-terra)', color: '#fff', borderRadius: 10, padding: '1px 7px', marginLeft: 6 }}>Principal</span>}
              </div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                {d.direccion}{d.distrito ? `, ${d.distrito}` : ''}{d.provincia ? ` · ${d.provincia}` : ''}{d.departamento ? ` · ${d.departamento}` : ''}
              </div>
              {d.referencia && <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginTop: 2 }}>Ref: {d.referencia}</div>}
            </div>
            <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
              <button onClick={() => abrirEditar(d)} style={{ background: 'none', border: '1px solid var(--tw-border)', borderRadius: 6, padding: '4px 10px', fontSize: 10, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', color: 'var(--tw-text-muted)' }}>Editar</button>
              <button onClick={() => eliminar(d.id!)} style={{ background: 'none', border: '1px solid #c95a4b44', borderRadius: 6, padding: '4px 10px', fontSize: 10, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', color: '#c95a4b' }}>Eliminar</button>
            </div>
          </div>
        ))}
      </div>

      {formAbierto && (
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '20px 20px' }}>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 16 }}>
            {editando ? 'Editar dirección' : 'Nueva dirección'}
          </div>
          <div className="po-dos" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px 14px' }}>
            <div style={{ gridColumn: '1/-1' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Nombre del lugar *</div>
              <input value={nombre} onChange={e => setNombre(e.target.value)} placeholder="Ej: Oficina principal" style={inputSt} />
            </div>
            <div style={{ gridColumn: '1/-1' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Dirección *</div>
              <input value={dir} onChange={e => setDir(e.target.value)} placeholder="Av. / Jr. / Calle y número" style={inputSt} />
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Distrito *</div>
              <input value={distrito} onChange={e => setDistrito(e.target.value)} placeholder="Ej: Miraflores" style={inputSt} />
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Provincia</div>
              <input value={provincia} onChange={e => setProvincia(e.target.value)} placeholder="Ej: Lima" style={inputSt} />
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Departamento</div>
              <input value={dpto} onChange={e => setDpto(e.target.value)} style={inputSt} />
            </div>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Teléfono de contacto</div>
              <input value={tel} onChange={e => setTel(e.target.value)} placeholder="+51 9xx xxx xxx" style={inputSt} />
            </div>
            <div style={{ gridColumn: '1/-1' }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', marginBottom: 3 }}>Referencia</div>
              <input value={ref} onChange={e => setRef(e.target.value)} placeholder="Ej: Edificio azul, piso 3" style={inputSt} />
            </div>
            <div style={{ gridColumn: '1/-1', display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" id="dir-principal" checked={principal} onChange={e => setPrincipal(e.target.checked)} style={{ accentColor: 'var(--tw-terra)' }} />
              <label htmlFor="dir-principal" style={{ fontSize: 11, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>
                Marcar como dirección principal
              </label>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
            <button onClick={guardar} disabled={guardando} style={{
              padding: '9px 20px', background: 'var(--tw-terra)', color: '#fff',
              border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
              fontFamily: 'Montserrat, sans-serif', cursor: guardando ? 'not-allowed' : 'pointer', opacity: guardando ? 0.6 : 1,
            }}>{guardando ? 'Guardando...' : 'Guardar'}</button>
            <button onClick={() => setFormAbierto(false)} style={{
              padding: '9px 20px', background: 'none', color: 'var(--tw-text-muted)',
              border: '1px solid var(--tw-border)', borderRadius: 8, fontSize: 11, fontWeight: 700,
              fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
            }}>Cancelar</button>
          </div>
        </div>
      )}
    </div>
  )
}

const NegocioMisDirecciones: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioMisDireccionesContent />
  </NegocioLayout>
)

export default NegocioMisDirecciones

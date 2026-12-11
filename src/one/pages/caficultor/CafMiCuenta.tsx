import React, { useState, useEffect, useRef } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { db, storage } from '../../../shared/firebase'
import { doc, getDoc, updateDoc } from 'firebase/firestore'
import { ref as storageRef, uploadBytes, getDownloadURL } from 'firebase/storage'
import type { UsuarioONE } from '../../types'

// ─── Estilos compartidos ──────────────────────────────────────────────────────
const inpStyle: React.CSSProperties = {
  width: '100%', padding: '8px 12px', borderRadius: 8,
  border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
  color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
  boxSizing: 'border-box', outline: 'none',
}
const inpReadonly: React.CSSProperties = {
  ...inpStyle,
  background: 'var(--tw-card)', color: 'var(--tw-text-muted)', cursor: 'not-allowed',
}
const lbl: React.CSSProperties = {
  fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)',
  textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
}
const sectionTitle: React.CSSProperties = {
  fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontWeight: 700,
  color: 'var(--tw-text)', marginBottom: 10, paddingBottom: 6,
  borderBottom: '1px solid var(--tw-border)',
}

// ─── Componente: fila de estado del perfil ────────────────────────────────────
const EstadoRow: React.FC<{ ico: string; titulo: string; sub: string }> = ({ ico, titulo, sub }) => (
  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
    <span style={{ fontSize: 16, flexShrink: 0 }}>{ico}</span>
    <div>
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text)' }}>{titulo}</div>
      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{sub}</div>
    </div>
  </div>
)

// ─── Vista principal ──────────────────────────────────────────────────────────
const CuentaView: React.FC = () => {
  const { caficultor, caficultorId, perfilFiscal, estadoKyc, toast, setCaficultor } = useCaficultorContext()
  const [usuario, setUsuario] = useState<UsuarioONE | null>(null)
  const fotoInputRef = useRef<HTMLInputElement>(null)
  const [subiendoFoto, setSubiendoFoto] = useState(false)

  useEffect(() => {
    getDoc(doc(db, 'one_usuarios', caficultorId))
      .then(snap => { if (snap.exists()) setUsuario(snap.data() as UsuarioONE) })
      .catch(() => {})
  }, [caficultorId])

  // Datos personales editables
  const [fNombre,    setFNombre]    = useState('')
  const [fTelefono,  setFTelefono]  = useState('')
  const [fEmail,     setFEmail]     = useState('')
  // Datos de productor editables
  const [fRegion,    setFRegion]    = useState('')
  const [fProvincia, setFProvincia] = useState('')
  const [fHistoria,  setFHistoria]  = useState('')
  const [guardando,  setGuardando]  = useState(false)
  const [inicializado, setInicializado] = useState(false)

  // Inicializar formulario cuando lleguen los datos
  useEffect(() => {
    if (!inicializado && (caficultor || usuario)) {
      setFNombre(usuario?.nombre ?? caficultor?.nombre ?? '')
      setFTelefono(usuario?.telefono ?? '')
      setFEmail(usuario?.email ?? '')
      setFRegion(caficultor?.region ?? '')
      setFProvincia(caficultor?.distrito ?? '')
      setFHistoria(caficultor?.historia ?? '')
      setInicializado(true)
    }
  }, [caficultor, usuario, inicializado])

  // Campos inmutables
  const dni               = perfilFiscal?.dni ?? '—'
  const modalidadTrib     = perfilFiscal?.tipoRegistroCaficultor ?? 'No registrada'
  const ruc               = perfilFiscal?.ruc ?? perfilFiscal?.rucCooperativa ?? '—'

  // Calcular % completo
  const checks = [
    estadoKyc === 'ACTIVO',
    Boolean(caficultor?.region),
    Boolean(caficultor?.foto),
  ]
  const pct = Math.round((checks.filter(Boolean).length / checks.length) * 100)

  async function subirFotoPerfil(file: File) {
    setSubiendoFoto(true)
    try {
      const path = `caficultores/${caficultorId}/foto_perfil_${Date.now()}`
      const snap = await uploadBytes(storageRef(storage, path), file)
      const url = await getDownloadURL(snap.ref)
      await updateDoc(doc(db, 'one_usuarios', caficultorId), { 'caficultor.foto': url })
      if (caficultor) setCaficultor({ ...caficultor, foto: url })
      toast('Foto de perfil actualizada ✓', 'ok')
    } catch {
      toast('Error al subir la foto', 'error')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function guardar() {
    setGuardando(true)
    try {
      await updateDoc(doc(db, 'one_usuarios', caficultorId), {
        nombre: fNombre || undefined,
        telefono: fTelefono || undefined,
        'caficultor.region':  fRegion,
        'caficultor.distrito': fProvincia,
        'caficultor.historia': fHistoria,
      })
      toast('Cambios guardados', 'ok')
    } catch {
      toast('Error al guardar', 'error')
    } finally {
      setGuardando(false)
    }
  }

  function cancelar() {
    setFNombre(usuario?.nombre ?? caficultor?.nombre ?? '')
    setFTelefono(usuario?.telefono ?? '')
    setFEmail(usuario?.email ?? '')
    setFRegion(caficultor?.region ?? '')
    setFProvincia(caficultor?.distrito ?? '')
    setFHistoria(caficultor?.historia ?? '')
  }

  return (
    <div style={{ display: 'flex', gap: 24, alignItems: 'flex-start' }}>

      {/* ── Formulario ── */}
      <div style={{ flex: 1, maxWidth: 520 }}>

        {/* Datos personales */}
        <div style={{ marginBottom: 20 }}>
          <div style={sectionTitle}>Datos personales</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={lbl}>Nombre completo</label>
              <input style={inpStyle} value={fNombre} onChange={e => setFNombre(e.target.value)} placeholder="Tu nombre" />
            </div>
            <div>
              <label style={lbl}>DNI</label>
              <input style={inpReadonly} value={dni} readOnly tabIndex={-1} />
            </div>
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Modalidad tributaria</label>
            <input style={inpReadonly} value={modalidadTrib} readOnly tabIndex={-1} />
          </div>

          {ruc !== '—' && (
            <div style={{ marginBottom: 10 }}>
              <label style={lbl}>RUC</label>
              <input style={inpReadonly} value={ruc} readOnly tabIndex={-1} />
            </div>
          )}

          <div style={{
            padding: '8px 12px', borderRadius: 8,
            background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)',
            fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 10,
          }}>
            DNI, modalidad y RUC están vinculados a tu cuenta. Para cambiarlos escribe a{' '}
            <strong style={{ color: 'var(--tw-terra)' }}>tunaywasi@gmail.com</strong>.
          </div>

          <div style={{ marginBottom: 10 }}>
            <label style={lbl}>Teléfono / WhatsApp</label>
            <input style={inpStyle} value={fTelefono} onChange={e => setFTelefono(e.target.value)} placeholder="+51 9xx xxx xxx" />
          </div>

          <div>
            <label style={lbl}>Correo electrónico</label>
            <input style={inpStyle} type="email" value={fEmail} onChange={e => setFEmail(e.target.value)} placeholder="correo@ejemplo.com" />
          </div>
        </div>

        {/* Datos de productor */}
        <div style={{ marginBottom: 20 }}>
          <div style={sectionTitle}>Datos de productor</div>

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div>
              <label style={lbl}>Región</label>
              <select
                style={{ ...inpStyle, cursor: 'pointer' } as React.CSSProperties}
                value={fRegion}
                onChange={e => setFRegion(e.target.value)}
              >
                <option value="">Seleccionar</option>
                {['Amazonas','Ayacucho','Cajamarca','Cusco','Huánuco','Junín','Puno','San Martín','Ucayali'].map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={lbl}>Provincia</label>
              <input style={inpStyle} value={fProvincia} onChange={e => setFProvincia(e.target.value)} placeholder="Provincia" />
            </div>
          </div>

          <div>
            <label style={lbl}>Descripción del productor</label>
            <textarea
              style={{ ...inpStyle, resize: 'vertical', minHeight: 72 } as React.CSSProperties}
              value={fHistoria}
              onChange={e => setFHistoria(e.target.value)}
              placeholder="Cuéntanos sobre ti y tu finca..."
              rows={3}
            />
          </div>
        </div>

        {/* Botones */}
        <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
          <button
            onClick={cancelar}
            style={{
              padding: '8px 16px', borderRadius: 8,
              border: '1px solid var(--tw-border)', background: 'transparent',
              color: 'var(--tw-text)', fontSize: 11, fontWeight: 600,
              cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
            }}
          >
            Cancelar
          </button>
          <button
            onClick={guardar}
            disabled={guardando}
            style={{
              padding: '8px 16px', borderRadius: 8, border: 'none',
              background: 'var(--tw-sage)', color: '#fff',
              fontSize: 11, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer',
              fontFamily: 'Montserrat, sans-serif', opacity: guardando ? .6 : 1,
            }}
          >
            {guardando ? 'Guardando...' : 'Guardar cambios'}
          </button>
        </div>
      </div>

      {/* ── Tarjeta: Estado del perfil ── */}
      <div style={{
        width: 220, flexShrink: 0,
        background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
        borderRadius: 14, padding: 16,
      }}>
        <div style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontWeight: 700,
          color: 'var(--tw-text)', marginBottom: 12,
        }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 6 }}><NavIcon name="plant" size={13} />Estado del perfil</span>
        </div>

        {/* Avatar + subir foto */}
        <input
          ref={fotoInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          style={{ display: 'none' }}
          onChange={e => { if (e.target.files?.[0]) subirFotoPerfil(e.target.files[0]); e.target.value = '' }}
        />
        <div
          onClick={() => fotoInputRef.current?.click()}
          style={{
            width: 72, height: 72, borderRadius: '50%', margin: '0 auto 12px',
            overflow: 'hidden', cursor: 'pointer', position: 'relative',
            border: `2px solid ${caficultor?.foto ? 'var(--tw-sage)' : 'var(--tw-border)'}`,
            background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          {caficultor?.foto ? (
            <img src={caficultor.foto} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
          ) : (
            <span style={{ fontSize: 28 }}>👤</span>
          )}
          <div style={{
            position: 'absolute', bottom: 0, left: 0, right: 0,
            background: 'rgba(0,0,0,.45)', padding: '3px 0',
            textAlign: 'center', fontSize: 8, fontWeight: 700, color: '#fff',
          }}>{subiendoFoto ? '...' : 'Cambiar'}</div>
        </div>

        <EstadoRow
          ico={estadoKyc === 'ACTIVO' ? '✅' : '⏳'}
          titulo="Perfil verificado"
          sub="TunayWasi confirma tu identidad"
        />
        <EstadoRow
          ico={caficultor?.region ? '✅' : '⚠️'}
          titulo="Finca registrada"
          sub={caficultor?.nombre ?? 'Tu finca'}
        />
        <EstadoRow
          ico={caficultor?.foto ? '✅' : '⚠️'}
          titulo={caficultor?.foto ? 'Foto de perfil' : 'Foto pendiente'}
          sub={caficultor?.foto ? 'Toca el avatar para cambiarla' : 'Toca el avatar para subir'}
        />

        <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px solid var(--tw-border)' }}>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 4 }}>Completado</div>
          <div style={{ height: 6, background: 'var(--tw-border)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: `${pct}%`, height: '100%', background: 'var(--tw-sage)', borderRadius: 3, transition: 'width .3s' }} />
          </div>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-sage)', marginTop: 4 }}>
            {pct}% completo
          </div>
        </div>
      </div>

    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiCuenta: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="mi_cuenta">
      <CuentaView />
    </CafLayout>
  )
}

export default CafMiCuenta

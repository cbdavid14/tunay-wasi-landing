import React, { useState } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { db } from '../../../shared/firebase'
import { doc, updateDoc } from 'firebase/firestore'

// ─── Tipos locales ────────────────────────────────────────────────────────────
interface Parcela {
  nombre: string
  ha: number
  variedades: string
  activa: boolean
}

// ─── Sub-componente: tarjeta de dato ─────────────────────────────────────────
const FincaCard: React.FC<{ ico: React.ReactNode; val: string; lbl: string }> = ({ ico, val, lbl }) => (
  <div style={{
    background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
    borderRadius: 12, padding: '16px 18px',
  }}>
    <div style={{ marginBottom: 8, color: 'var(--tw-terra)', display: 'flex' }}>{ico}</div>
    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{val || '—'}</div>
    <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em' }}>{lbl}</div>
  </div>
)

// ─── Sub-componente: fila de parcela ─────────────────────────────────────────
const ParcelaRow: React.FC<{ parcela: Parcela }> = ({ parcela }) => (
  <div style={{
    display: 'flex', alignItems: 'center', gap: 14,
    padding: '14px 16px', background: 'var(--tw-card)',
    border: '1px solid var(--tw-border)', borderRadius: 14, marginBottom: 10,
  }}>
    <div style={{
      width: 52, height: 52, borderRadius: 10,
      background: 'rgba(201,110,75,.12)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: 24, flexShrink: 0,
    }}>🗺️</div>
    <div style={{ flex: 1 }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>{parcela.nombre}</div>
      <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{parcela.ha} ha · {parcela.variedades}</div>
    </div>
    <span style={{
      padding: '3px 10px', borderRadius: 10, fontSize: 9, fontWeight: 700,
      background: 'rgba(37,211,102,.12)', border: '1px solid rgba(37,211,102,.3)', color: '#25a855',
      whiteSpace: 'nowrap',
    }}>
      {parcela.activa ? 'Activa' : 'Inactiva'}
    </span>
  </div>
)

const CERTIFICACIONES: Record<string, string> = {
  organico: 'Orgánico · SENASA',
  comercio_justo: 'Comercio Justo · FLO',
  rainforest: 'Rainforest Alliance',
  utz: 'UTZ Certified',
}

// ─── Vista principal ──────────────────────────────────────────────────────────
const FincaView: React.FC = () => {
  const { caficultor, setCaficultor, caficultorId, toast } = useCaficultorContext()
  const [editando, setEditando] = useState(false)

  // Leer datos existentes del caficultor
  const regionActual    = caficultor?.region ?? ''
  const distritoActual  = caficultor?.distrito ?? ''
  const altitudActual   = caficultor?.altitudMsnm ?? 0
  const historiaActual  = caficultor?.historia ?? ''

  // Formulario local
  const [fNombre,     setFNombre]     = useState(caficultor?.nombreFinca ?? '')
  const [fRegion,     setFRegion]     = useState(regionActual)
  const [fDistrito,   setFDistrito]   = useState(distritoActual)
  const [fAltitud,    setFAltitud]    = useState(String(altitudActual || ''))
  const [fVariedades, setFVariedades] = useState(caficultor?.variedades ?? '')
  const [fHectareas,  setFHectareas]  = useState(caficultor?.hectareas ? String(caficultor.hectareas) : '')
  const [fCertif,     setFCertif]     = useState(caficultor?.certificacion ?? '')
  const [fDescripcion,setFDescripcion]= useState(historiaActual)
  const [guardando,   setGuardando]   = useState(false)

  // Parcelas: aún no se guardan en Firestore; antes se mostraban dos de ejemplo a todos los caficultores.
  const parcelas: Parcela[] = []

  const ubicacion = [regionActual, distritoActual].filter(Boolean).join(' · ') || '—'
  const altitudStr = altitudActual ? `${altitudActual.toLocaleString()} msnm` : '—'

  async function guardarFinca() {
    setGuardando(true)
    try {
      // El nombre de la finca va en caficultor.nombreFinca: antes sobrescribía el nombre de la persona
      // y, si quedaba vacío, Firestore rechazaba el guardado por el valor undefined.
      const cambios = {
        region: fRegion,
        distrito: fDistrito.trim(),
        altitudMsnm: Number(fAltitud) || 0,
        historia: fDescripcion.trim(),
        nombreFinca: fNombre.trim(),
        variedades: fVariedades.trim(),
        hectareas: Number(fHectareas) || 0,
        certificacion: fCertif,
      }
      await updateDoc(doc(db, 'one_usuarios', caficultorId), Object.fromEntries(
        Object.entries(cambios).map(([k, v]) => [`caficultor.${k}`, v])))
      setCaficultor(prev => prev ? { ...prev, ...cambios } : prev)
      toast('Datos de la finca guardados', 'ok')
      setEditando(false)
    } catch (e) {
      console.error('guardarFinca', e)
      toast('No se pudieron guardar los datos de la finca', 'error')
    } finally {
      setGuardando(false)
    }
  }

  const inpStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', borderRadius: 9,
    border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
    color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
    boxSizing: 'border-box', outline: 'none', marginBottom: 10,
  }
  const inpLabel: React.CSSProperties = {
    fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)',
    textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
  }
  const selectStyle: React.CSSProperties = { ...inpStyle, cursor: 'pointer' }

  return (
    <div style={{ maxWidth: 680 }}>
      {/* Cabecera */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
          Mi Finca
        </h2>
        <button
          onClick={() => setEditando(!editando)}
          style={{
            display: 'flex', alignItems: 'center', gap: 8,
            padding: '9px 16px', borderRadius: 11, border: 'none',
            background: editando ? 'rgba(201,110,75,.12)' : 'var(--tw-terra)',
            color: editando ? 'var(--tw-terra)' : '#fff',
            fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
          }}
        >
          {editando ? '✕ Cancelar' : '✏️ Editar datos'}
        </button>
      </div>

      {/* Formulario de edición */}
      {editando && (
        <div style={{
          background: 'var(--tw-card)', border: '1.5px solid var(--tw-terra)',
          borderRadius: 14, padding: 20, marginBottom: 20,
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--tw-border)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><NavIcon name="wheat" size={18} /> Datos de mi finca</span>
          </div>

          <label style={inpLabel}>Nombre de la finca</label>
          <input style={inpStyle} value={fNombre} onChange={e => setFNombre(e.target.value)} placeholder="Ej: Finca El Mirador" />

          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 0 }}>
            <div>
              <label style={inpLabel}>Región</label>
              <select style={selectStyle} value={fRegion} onChange={e => setFRegion(e.target.value)}>
                <option value="">Seleccionar</option>
                {['Amazonas','Ayacucho','Cajamarca','Cusco','Huánuco','Junín','Puno','San Martín','Ucayali'].map(r => (
                  <option key={r} value={r}>{r}</option>
                ))}
              </select>
            </div>
            <div>
              <label style={inpLabel}>Altitud (msnm)</label>
              <input style={inpStyle} type="number" value={fAltitud} onChange={e => setFAltitud(e.target.value)} placeholder="Ej: 1900" />
            </div>
          </div>

          <label style={inpLabel}>Distrito</label>
          <input style={inpStyle} value={fDistrito} onChange={e => setFDistrito(e.target.value)} placeholder="Ej: San Gabán" />

          <label style={inpLabel}>Área cultivada (hectáreas)</label>
          <input style={inpStyle} type="number" step="0.1" value={fHectareas} onChange={e => setFHectareas(e.target.value)} placeholder="Ej: 4.5" />

          <label style={inpLabel}>Variedades principales</label>
          <input style={inpStyle} value={fVariedades} onChange={e => setFVariedades(e.target.value)} placeholder="Ej: Caturra, Bourbon, Geisha" />

          <label style={inpLabel}>Certificaciones (opcional)</label>
          <select style={selectStyle} value={fCertif} onChange={e => setFCertif(e.target.value)}>
            <option value="">Sin certificación aún</option>
            <option value="organico">Orgánico · SENASA</option>
            <option value="comercio_justo">Comercio Justo · FLO</option>
            <option value="rainforest">Rainforest Alliance</option>
            <option value="utz">UTZ Certified</option>
          </select>

          <label style={inpLabel}>Descripción breve (para tu perfil)</label>
          <textarea
            style={{ ...inpStyle, resize: 'vertical', minHeight: 70 } as React.CSSProperties}
            value={fDescripcion}
            onChange={e => setFDescripcion(e.target.value)}
            placeholder="Cuéntale a los compradores sobre tu finca y tu café..."
            rows={3}
          />

          <button
            onClick={guardarFinca}
            disabled={guardando}
            style={{
              width: '100%', padding: '11px 20px', borderRadius: 11, border: 'none',
              background: 'var(--tw-terra)', color: '#fff',
              fontSize: 12, fontWeight: 700, cursor: guardando ? 'not-allowed' : 'pointer',
              fontFamily: 'Montserrat, sans-serif', opacity: guardando ? .6 : 1, marginTop: 4,
            }}
          >
            {guardando ? 'Guardando...' : 'Guardar datos de finca'}
          </button>
        </div>
      )}

      {/* Grid de tarjetas de datos */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
        <FincaCard ico={<NavIcon name="plant" size={18} />}    val={caficultor?.nombreFinca || '—'} lbl="Nombre de la finca" />
        <FincaCard ico={<NavIcon name="pin" size={18} />}      val={ubicacion} lbl="Región · Distrito" />
        <FincaCard ico={<NavIcon name="mountain" size={18} />} val={altitudStr} lbl="Altitud promedio" />
        <FincaCard ico={<NavIcon name="coffee" size={18} />}   val={caficultor?.variedades || '—'} lbl="Variedades cultivadas" />
        <FincaCard ico={<NavIcon name="wheat" size={18} />}    val={caficultor?.hectareas ? `${caficultor.hectareas} ha` : '—'} lbl="Área cultivada" />
        <FincaCard ico={<NavIcon name="star" size={18} />}     val={CERTIFICACIONES[caficultor?.certificacion ?? ''] ?? 'No certificada aún'} lbl="Certificaciones" />
      </div>

      {/* Parcelas: se mostrarán cuando se guarden en Firestore */}
      {parcelas.length > 0 && (
        <>
          <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 12 }}>
            Parcelas registradas
          </div>
          {parcelas.map((p, i) => <ParcelaRow key={i} parcela={p} />)}
        </>
      )}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMiFinca: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="perfil">
      <FincaView />
    </CafLayout>
  )
}

export default CafMiFinca

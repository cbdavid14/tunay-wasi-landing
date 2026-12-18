import React, { useState } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { FormFinca, CERTIFICACIONES } from './_shared/FormFinca'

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


// ─── Vista principal ──────────────────────────────────────────────────────────
const FincaView: React.FC = () => {
  const { caficultor } = useCaficultorContext()
  const [editando, setEditando] = useState(false)

  const regionActual    = caficultor?.region ?? ''
  const distritoActual  = caficultor?.distrito ?? ''
  const altitudActual   = caficultor?.altitudMsnm ?? 0

  // Parcelas: aún no se guardan en Firestore; antes se mostraban dos de ejemplo a todos los caficultores.
  const parcelas: Parcela[] = []

  const ubicacion = [regionActual, distritoActual].filter(Boolean).join(' · ') || '—'
  const altitudStr = altitudActual ? `${altitudActual.toLocaleString()} msnm` : '—'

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

      {/* Formulario de edición (el mismo que el drawer de Inicio) */}
      {editando && (
        <div style={{
          background: 'var(--tw-card)', border: '1.5px solid var(--tw-terra)',
          borderRadius: 14, padding: 20, marginBottom: 20,
        }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--tw-border)' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7 }}><NavIcon name="wheat" size={18} /> Datos de mi finca</span>
          </div>
          <FormFinca onGuardado={() => setEditando(false)} />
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

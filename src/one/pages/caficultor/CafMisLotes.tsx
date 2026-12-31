import React, { useState } from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import type { ProductoONE, StatusProductoONE } from '../../types'
import { navigate } from '@/router'
import { useLoteAcciones } from './_shared/useLoteAcciones'
import { claseTipo, FotoLote, TipoCafe } from './_shared/tipoCafe'
import { SelloNivel } from '../../components/EvidenciasLote'
import { nivelDelLote } from '../../evidencias'

// ─── Status helpers ───────────────────────────────────────────────────────────

type FiltroLote = 'todos' | 'activos' | 'en_revision' | 'pausados' | 'borradores' | 'agotados' | 'rechazados'

const STATUS_LABEL: Record<StatusProductoONE, string> = {
  activo:       '● Activo',
  pausado:      '⏸ Pausado',
  en_revision:  '⏳ En revisión',
  rechazado:    '✗ Rechazado',
  borrador:     '○ Borrador',
  agotado:      '⬛ Agotado',
}

const STATUS_STYLE: Record<StatusProductoONE, React.CSSProperties> = {
  activo:      { background: 'rgba(143,175,138,.15)', color: '#8faf8a',  border: '1px solid rgba(143,175,138,.35)' },
  pausado:     { background: 'rgba(201,110,75,.12)',  color: '#c96e4b',  border: '1px solid rgba(201,110,75,.3)' },
  en_revision: { background: 'rgba(255,183,77,.12)',  color: '#ca8a04',  border: '1px solid rgba(255,183,77,.35)' },
  rechazado:   { background: 'rgba(239,68,68,.1)',    color: '#ef4444',  border: '1px solid rgba(239,68,68,.3)' },
  borrador:    { background: 'rgba(120,120,120,.1)',  color: '#888',     border: '1px solid rgba(120,120,120,.2)' },
  agotado:     { background: 'rgba(100,100,100,.1)',  color: '#888',     border: '1px solid rgba(100,100,100,.2)' },
}

const FILTROS: { key: FiltroLote; label: string }[] = [
  { key: 'todos',       label: 'Todos' },
  { key: 'activos',     label: 'Activos' },
  { key: 'en_revision', label: 'En revisión' },
  { key: 'pausados',    label: 'Pausados' },
  { key: 'borradores',  label: 'Borradores' },
  { key: 'agotados',    label: 'Agotados' },
  { key: 'rechazados',  label: 'Rechazados' },
]

function matchFiltro(p: ProductoONE, f: FiltroLote): boolean {
  if (f === 'todos')       return true
  if (f === 'rechazados')  return p.status === 'rechazado'
  if (f === 'activos')     return p.status === 'activo'
  if (f === 'en_revision') return p.status === 'en_revision'
  if (f === 'pausados')    return p.status === 'pausado'
  if (f === 'borradores')  return p.status === 'borrador'
  if (f === 'agotados')    return p.status === 'agotado'
  return true
}

function precioDisplay(p: ProductoONE): string {
  if (!p.precioBaseKgCents) return '—'
  return `S/ ${(p.precioBaseKgCents / 100).toFixed(2)}/kg`
}

// ─── Tarjeta de lote ──────────────────────────────────────────────────────────

const LoteCard: React.FC<{ producto: ProductoONE }> = ({ producto: p }) => {
  const { cambiarEstado, ocupado } = useLoteAcciones()
  const s = p.status

  const pill: React.CSSProperties = {
    display: 'inline-flex', alignItems: 'center',
    padding: '3px 9px', borderRadius: 10,
    fontSize: 9, fontWeight: 700, whiteSpace: 'nowrap', flexShrink: 0,
    ...STATUS_STYLE[s],
  }

  const actBtn: React.CSSProperties = {
    padding: '5px 11px', borderRadius: 7,
    border: '1px solid var(--tw-border)',
    background: 'transparent', color: 'var(--tw-text-muted)',
    fontSize: 10, fontWeight: 700,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  }

  const handleCardClick = () => navigate(`/mis-lotes/${p.id}`)

  return (
    <div
      className={`po-lote ${claseTipo(p)}`}
      onClick={handleCardClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 12,
        padding: '12px 14px', background: 'var(--tw-card)',
        border: `1px solid ${s === 'rechazado' ? 'rgba(239,68,68,.3)' : 'var(--tw-border)'}`,
        borderRadius: 12, marginBottom: 8, cursor: 'pointer',
      }}
    >
      <FotoLote producto={p} lado={44} radio={10} />

      {/* Info */}
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{
          fontSize: 13, fontWeight: 700, marginBottom: 2,
          color: s === 'agotado' ? 'var(--tw-text-muted)' : 'var(--tw-text)',
        }}>{p.nombre}</div>

        {/* Rejection reason */}
        {s === 'rechazado' && p.rejectionReason && (
          <div style={{ fontSize: 10, color: '#ef4444', marginBottom: 3, fontStyle: 'italic' }}>
            ✗ "{p.rejectionReason}"
          </div>
        )}

        {/* PENDING_REVIEW hint */}
        {s === 'en_revision' && (
          <div style={{ fontSize: 10, color: '#ca8a04', marginBottom: 3 }}>
            Lo estamos revisando. Todavía no se puede editar.
          </div>
        )}

        <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
          {p.kgDisponibles} kg · <b style={{ color: 'var(--tw-terra)' }}>{precioDisplay(p)}</b>
          {p.caficultorRegion ? ` · ${p.caficultorRegion}` : ''}
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 }}>
          <TipoCafe producto={p} />
          {nivelDelLote(p) !== 'N1' && <SelloNivel nivel={nivelDelLote(p)} />}
        </div>
      </div>

      {/* CTAs */}
      <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }} onClick={e => e.stopPropagation()}>
        {s === 'activo' && (
          <>
            <button style={{ ...actBtn, opacity: ocupado === p.id ? 0.6 : 1 }} disabled={ocupado === p.id}
              onClick={() => void cambiarEstado(p, 'pausar')}>⏸ Pausar</button>
            <button style={{ ...actBtn, color: 'var(--tw-terra)', borderColor: 'color-mix(in srgb, var(--tw-terra) 40%, transparent)' }}
              onClick={() => navigate(`/mis-lotes/${p.id}`)}>Gestionar →</button>
          </>
        )}
        {s === 'pausado' && (
          <>
            <button style={{ ...actBtn, background: 'var(--tw-terra)', color: '#fff', border: 'none', opacity: ocupado === p.id ? 0.6 : 1 }}
              disabled={ocupado === p.id} onClick={() => void cambiarEstado(p, 'reactivar')}>▶ Volver a vender</button>
            <button style={{ ...actBtn, color: 'var(--tw-terra)', borderColor: 'color-mix(in srgb, var(--tw-terra) 40%, transparent)' }}
              onClick={() => navigate(`/mis-lotes/${p.id}`)}>Gestionar →</button>
          </>
        )}
        {s === 'en_revision' && (
          <button style={{ ...actBtn, color: 'var(--tw-text-muted)' }}
            onClick={() => navigate(`/mis-lotes/${p.id}`)}>Ver estado →</button>
        )}
        {s === 'rechazado' && (
          <button style={{ ...actBtn, color: '#ef4444', borderColor: 'rgba(239,68,68,.35)' }}
            onClick={() => navigate(`/mis-lotes/${p.id}/editar`)}>✏️ Editar y corregir →</button>
        )}
        {s === 'agotado' && (
          <button style={{ ...actBtn, color: 'var(--tw-terra)', borderColor: 'color-mix(in srgb, var(--tw-terra) 40%, transparent)' }}
            onClick={() => navigate(`/mis-lotes/${p.id}`)}>Agregar kilos →</button>
        )}
        {s === 'borrador' && (
          <>
            <button style={{ ...actBtn, color: 'var(--tw-terra)', borderColor: 'color-mix(in srgb, var(--tw-terra) 40%, transparent)' }}
              onClick={() => navigate(`/mis-lotes/${p.id}/editar`)}>📋 Enviar a revisión</button>
            <button style={actBtn} onClick={() => navigate(`/mis-lotes/${p.id}/editar`)}>✏️ Editar</button>
          </>
        )}
      </div>

      <span style={pill}>{STATUS_LABEL[s]}</span>
    </div>
  )
}

// ─── Vista principal ──────────────────────────────────────────────────────────

const LotesView: React.FC = () => {
  const { productos, loading } = useCaficultorContext()
  const [filtro, setFiltro] = useState<FiltroLote>('todos')

  if (loading) {
    return (
      <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin .8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    )
  }

  const filtrados = productos.filter(p => matchFiltro(p, filtro))

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: '5px 12px', borderRadius: 20, fontSize: 10, fontWeight: 700,
    cursor: 'pointer', border: `1px solid ${active ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
    background: active ? 'var(--tw-terra)' : 'transparent',
    color: active ? '#fff' : 'var(--tw-text-muted)',
    fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap', transition: 'all .15s',
  })

  return (
    <div className="po-sin-marco" style={{ maxWidth: 740, padding: '20px 16px' }}>

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
          Mis Lotes
        </h2>
        <button onClick={() => navigate('/mis-lotes/nuevo')} style={{
          display: 'flex', alignItems: 'center', gap: 6,
          padding: '8px 14px', borderRadius: 9, border: 'none',
          background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700,
          cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
        }}>
          + Nuevo lote
        </button>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 16, flexWrap: 'wrap' }}>
        {FILTROS.map(f => (
          <button key={f.key} style={tabStyle(filtro === f.key)} onClick={() => setFiltro(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <div style={{
          padding: '48px 20px', textAlign: 'center',
          color: 'var(--tw-text-muted)', fontSize: 12,
          background: 'var(--tw-card)', borderRadius: 12,
          border: '1px solid var(--tw-border)',
        }}>
          {filtro === 'todos'
            ? <>No tienes lotes aún. <span style={{ color: 'var(--tw-terra)', cursor: 'pointer', fontWeight: 700 }} onClick={() => navigate('/mis-lotes/nuevo')}>+ Crear primer lote</span></>
            : `No hay lotes en "${FILTROS.find(f => f.key === filtro)?.label ?? filtro}".`
          }
        </div>
      ) : (
        filtrados.map(p => <LoteCard key={p.id} producto={p} />)
      )}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMisLotes: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="productos">
      <LotesView />
    </CafLayout>
  )
}

export default CafMisLotes

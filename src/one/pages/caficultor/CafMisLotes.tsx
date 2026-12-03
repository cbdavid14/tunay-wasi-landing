import React, { useState } from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import type { ProductoONE } from '../../types'
import { navigate } from '@/router'
import { NavIcon } from '@/shared/NavIcon'

// ─── Helpers de estado ────────────────────────────────────────────────────────
type FiltroLote = 'todos' | 'publicados' | 'en_revision' | 'vendidos' | 'borradores'

function statusLabel(p: ProductoONE): string {
  if (p.status === 'agotado') return '🔵 Vendido'
  if (p.status === 'pausado') return '⚫ Borrador'
  return '🟢 Publicado'
}

function statusClass(p: ProductoONE): React.CSSProperties {
  if (p.status === 'agotado')
    return { background: 'rgba(37,113,255,.1)', color: '#5e8fff', border: '1px solid rgba(37,113,255,.25)' }
  if (p.status === 'pausado')
    return { background: 'rgba(120,120,120,.1)', color: '#888', border: '1px solid rgba(120,120,120,.2)' }
  return { background: 'rgba(37,168,85,.1)', color: '#25a855', border: '1px solid rgba(37,168,85,.2)' }
}

function precioDisplay(p: ProductoONE): string {
  const kgCents = p.precioBaseKgCents
  if (!kgCents) return '—'
  const qqPrice = Math.round(kgCents * 46 / 100)
  return `S/. ${qqPrice.toLocaleString()}/qq`
}

function metaDisplay(p: ProductoONE): string {
  const qty = p.kgDisponibles ? `${Math.round(p.kgDisponibles / 46)} qq` : '—'
  const precio = precioDisplay(p)
  const region = (p as ProductoONE & { caficultorRegion?: string }).caficultorRegion ?? '—'
  return `${qty} · ${precio} · ${region}`
}

function productoIco(p: ProductoONE): string {
  const v = p.variedad?.toLowerCase() ?? ''
  if (v.includes('geisha') || v.includes('gesha')) return '🌿'
  if (v.includes('bourbon')) return '☕'
  return '☕'
}

// ─── Tarjeta de lote ──────────────────────────────────────────────────────────
const LoteCard: React.FC<{ producto: ProductoONE; enRevision: boolean }> = ({ producto: p, enRevision }) => {
  const pillStyle: React.CSSProperties = {
    padding: '3px 10px', borderRadius: 10, fontSize: 9, fontWeight: 700, whiteSpace: 'nowrap',
    ...statusClass(p),
  }
  const actBtn: React.CSSProperties = {
    padding: '4px 10px', borderRadius: 7, border: '1px solid var(--tw-border)',
    background: 'transparent', color: 'var(--tw-text)', fontSize: 10, fontWeight: 600,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  }

  return (
    <div style={{
      display: 'flex', alignItems: 'center', gap: 12,
      padding: '12px 14px', background: 'var(--tw-card)',
      border: '1px solid var(--tw-border)', borderRadius: 12, marginBottom: 8,
      cursor: 'pointer',
    }}>
      <div style={{
        width: 44, height: 44, borderRadius: 10, background: 'rgba(201,110,75,.1)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: 20, flexShrink: 0,
      }}>{productoIco(p)}</div>

      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>
          {p.nombre}
        </div>
        <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{metaDisplay(p)}</div>
      </div>

      {/* Acciones */}
      <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }}>
        {enRevision ? (
          p.status === 'pausado' && (
            <button style={actBtn} onClick={e => { e.stopPropagation(); navigate('/mis-lotes/editar') }}>✏️ Preparar</button>
          )
        ) : (
          <>
            {p.status !== 'agotado' && <button style={actBtn}>✏️ Stock</button>}
            {p.status === 'activo' && <button style={actBtn}>⏸ Pausar</button>}
            <button style={actBtn}>👁 Ver</button>
          </>
        )}
      </div>

      <span style={pillStyle}>{statusLabel(p)}</span>
    </div>
  )
}

// ─── Vista en revisión ────────────────────────────────────────────────────────
const LotesRevision: React.FC<{ productos: ProductoONE[] }> = ({ productos }) => {
  const borradores = productos.filter(p => p.status === 'pausado')

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
          Mis Lotes
        </h2>
        <button onClick={() => navigate('/mis-lotes/nuevo')} style={{
          padding: '8px 14px', borderRadius: 9, border: 'none',
          background: '#25D366', color: '#fff', fontSize: 11, fontWeight: 700,
          cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
        }}>
          + Crear borrador
        </button>
      </div>

      {/* Aviso */}
      <div style={{
        display: 'flex', alignItems: 'flex-start', gap: 8,
        padding: '10px 13px', borderRadius: 9,
        background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)',
        marginBottom: 16,
      }}>
        <span style={{ flexShrink: 0, color: 'var(--tw-terra)' }}><NavIcon name="lock" size={14} /></span>
        <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>
          Para publicar en el catálogo, primero completa <strong style={{ color: 'var(--tw-text)' }}>Identidad</strong> y obtén aprobación del Admin.
        </div>
      </div>

      {/* Lista de borradores */}
      {borradores.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--tw-text-muted)', fontSize: 12 }}>
          Todavía no tienes borradores.<br />
          <span
            style={{ color: 'var(--tw-terra)', cursor: 'pointer', fontWeight: 700 }}
            onClick={() => navigate('/mis-lotes/nuevo')}
          >
            + Crear primer lote
          </span>
        </div>
      ) : (
        borradores.map(p => <LoteCard key={p.id} producto={p} enRevision={true} />)
      )}
    </div>
  )
}

// ─── Vista activo ────────────────────────────────────────────────────────────
const LotesActivo: React.FC<{ productos: ProductoONE[] }> = ({ productos }) => {
  const [filtro, setFiltro] = useState<FiltroLote>('todos')

  const filtrados = productos.filter(p => {
    if (filtro === 'publicados')   return p.status === 'activo'
    if (filtro === 'en_revision')  return false // no hay estado intermedio en el tipo actual
    if (filtro === 'vendidos')     return p.status === 'agotado'
    if (filtro === 'borradores')   return p.status === 'pausado'
    return true
  })

  const filtros: { key: FiltroLote; label: string }[] = [
    { key: 'todos',       label: 'Todos' },
    { key: 'publicados',  label: 'Publicados' },
    { key: 'en_revision', label: 'En revisión' },
    { key: 'vendidos',    label: 'Vendidos' },
    { key: 'borradores',  label: 'Borradores' },
  ]

  const tabStyle = (active: boolean): React.CSSProperties => ({
    padding: '5px 12px', borderRadius: 8, fontSize: 10, fontWeight: 600,
    cursor: 'pointer', border: 'none', fontFamily: 'Montserrat, sans-serif',
    background: active ? 'var(--tw-terra)' : 'transparent',
    color: active ? '#fff' : 'var(--tw-text-muted)',
    transition: 'background .15s, color .15s',
  })

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <h2 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
          Mis Lotes
        </h2>
        <button onClick={() => navigate('/mis-lotes/nuevo')} style={{
          padding: '8px 14px', borderRadius: 9, border: 'none',
          background: '#25D366', color: '#fff', fontSize: 11, fontWeight: 700,
          cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
        }}>
          + Publicar nuevo lote
        </button>
      </div>

      {/* Filtros */}
      <div style={{ display: 'flex', gap: 4, marginBottom: 16, flexWrap: 'wrap' }}>
        {filtros.map(f => (
          <button key={f.key} style={tabStyle(filtro === f.key)} onClick={() => setFiltro(f.key)}>
            {f.label}
          </button>
        ))}
      </div>

      {/* Lista */}
      {filtrados.length === 0 ? (
        <div style={{ padding: '40px 20px', textAlign: 'center', color: 'var(--tw-text-muted)', fontSize: 12 }}>
          No hay lotes con este filtro.
        </div>
      ) : (
        filtrados.map(p => <LoteCard key={p.id} producto={p} enRevision={false} />)
      )}
    </div>
  )
}

// ─── Vista principal ──────────────────────────────────────────────────────────
const LotesView: React.FC = () => {
  const { productos, estadoKyc, loading } = useCaficultorContext()

  if (loading) {
    return (
      <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
        <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
      </div>
    )
  }

  if (estadoKyc !== 'ACTIVO') return <LotesRevision productos={productos} />
  return <LotesActivo productos={productos} />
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

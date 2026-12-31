import React, { useState } from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import type { ProductoONE, StatusProductoONE } from '../../types'
import { navigate } from '@/router'
import { Money } from '@/shared/money'
import { useLoteAcciones } from './_shared/useLoteAcciones'

// ─── Helpers ──────────────────────────────────────────────────────────────────

const STATUS_LABEL: Record<StatusProductoONE, string> = {
  activo:       '● Activo',
  pausado:      '⏸ Pausado',
  en_revision:  '⏳ En revisión',
  rechazado:    '✗ Rechazado',
  borrador:     '○ Borrador',
  agotado:      '⬛ Agotado',
}

const STATUS_PILL: Record<StatusProductoONE, React.CSSProperties> = {
  activo:      { background: 'rgba(143,175,138,.15)', color: '#8faf8a',  border: '1px solid rgba(143,175,138,.35)' },
  pausado:     { background: 'rgba(201,110,75,.12)',  color: '#c96e4b',  border: '1px solid rgba(201,110,75,.3)'  },
  en_revision: { background: 'rgba(255,183,77,.12)',  color: '#ca8a04',  border: '1px solid rgba(255,183,77,.35)' },
  rechazado:   { background: 'rgba(239,68,68,.1)',    color: '#ef4444',  border: '1px solid rgba(239,68,68,.3)'   },
  borrador:    { background: 'rgba(120,120,120,.1)',  color: '#888',     border: '1px solid rgba(120,120,120,.2)' },
  agotado:     { background: 'rgba(100,100,100,.1)',  color: '#888',     border: '1px solid rgba(100,100,100,.2)' },
}

// ─── Sub-componentes ──────────────────────────────────────────────────────────

const KpiBox: React.FC<{ val: string; label: string }> = ({ val, label }) => (
  <div style={{
    flex: 1, background: 'var(--tw-card)', borderRadius: 10,
    padding: '10px 12px', border: '1px solid var(--tw-border)', textAlign: 'center',
  }}>
    <div style={{ fontSize: 20, fontWeight: 900, color: 'var(--tw-terra)', fontFamily: 'Cormorant Garamond, serif' }}>{val}</div>
    <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.05em', marginTop: 2 }}>{label}</div>
  </div>
)

const InfoRow: React.FC<{ label: string; value: string }> = ({ label, value }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '9px 13px', borderBottom: '1px solid var(--tw-border)' }}>
    <span style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontWeight: 600 }}>{label}</span>
    <span style={{ fontSize: 11, color: 'var(--tw-text)', fontWeight: 700 }}>{value}</span>
  </div>
)

// ─── Paneles de estado ────────────────────────────────────────────────────────

const EstadoPanel: React.FC<{ producto: ProductoONE }> = ({ producto: p }) => {
  const s = p.status
  const [stockInput, setStockInput] = useState('')
  const { cambiarEstado, reponerStock, ocupado } = useLoteAcciones()
  const enCurso = ocupado === p.id

  const btn: React.CSSProperties = {
    width: '100%', padding: '11px 14px', borderRadius: 9, fontSize: 12,
    fontWeight: 800, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
    letterSpacing: '.03em', marginBottom: 8,
  }

  if (s === 'activo') return (
    <div>
      <button
        disabled={enCurso}
        onClick={() => void cambiarEstado(p, 'pausar')}
        style={{ ...btn, background: 'transparent', color: 'var(--tw-terra)', border: '1px solid var(--tw-terra)', opacity: enCurso ? 0.6 : 1 }}
      >
        {enCurso ? 'Pausando…' : '⏸ Pausar lote'}
      </button>

      {/* Qué puedes editar */}
      <div style={{ marginTop: 4, marginBottom: 12 }}>
        <div style={{ fontSize: 9, fontWeight: 800, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>
          Qué puedes editar
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
          <div style={{ background: 'rgba(143,175,138,.07)', border: '1px solid rgba(143,175,138,.2)', borderRadius: 9, padding: '9px 10px' }}>
            <div style={{ fontSize: 9, fontWeight: 800, color: '#8faf8a', marginBottom: 5 }}>✓ Sin re-revisión</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text)', lineHeight: 1.9 }}>Stock · Precio<br />Presentaciones<br />Toggle muestras</div>
          </div>
          <div style={{ background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 9, padding: '9px 10px' }}>
            <div style={{ fontSize: 9, fontWeight: 800, color: 'var(--tw-terra)', marginBottom: 5 }}>⚠ Re-revisión</div>
            <div style={{ fontSize: 9, color: 'var(--tw-text)', lineHeight: 1.9 }}>Nombre · Variedad<br />Fotos · Proceso<br />Evidencias · SCA</div>
          </div>
        </div>
        <div style={{ marginTop: 8, fontSize: 9, color: 'var(--tw-text-muted)', padding: '7px 9px', background: 'rgba(201,110,75,.05)', border: '1px solid rgba(201,110,75,.15)', borderRadius: 8, lineHeight: 1.5 }}>
          ⚠ Al guardar un campo marcado verás: <em>"Este cambio retirará temporalmente tu lote del catálogo para revisión"</em>
        </div>
      </div>
    </div>
  )

  if (s === 'pausado') return (
    <div>
      <div style={{ background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, padding: '11px 13px', marginBottom: 10 }}>
        <div style={{ fontSize: 10, fontWeight: 800, color: 'var(--tw-terra)', marginBottom: 3 }}>⏸ Oculto en búsquedas</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>La ficha sigue accesible por URL directa. Los pedidos en curso no se cancelan.</div>
      </div>
      <button
        disabled={enCurso}
        onClick={() => void cambiarEstado(p, 'reactivar')}
        style={{ ...btn, background: 'var(--tw-terra)', color: '#fff', border: 'none', opacity: enCurso ? 0.6 : 1 }}
      >
        {enCurso ? 'Reactivando…' : '▶ Reactivar · sin re-revisión'}
      </button>
      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', textAlign: 'center', marginTop: -4, marginBottom: 8 }}>
        Reactivación directa · stock = {p.kgDisponibles} kg &gt; 0
      </div>
    </div>
  )

  if (s === 'en_revision') return (
    <div style={{ background: 'rgba(255,183,77,.07)', border: '1px solid rgba(255,183,77,.3)', borderRadius: 10, padding: '12px 13px' }}>
      <div style={{ fontSize: 11, fontWeight: 800, color: '#ca8a04', marginBottom: 4 }}>⏳ Solo lectura · En revisión</div>
      <div style={{ fontSize: 10, color: 'var(--tw-text)', lineHeight: 1.5, marginBottom: 6 }}>
        El equipo TunayWasi revisa tu lote · resultado en 1–2 días hábiles.
      </div>
      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', padding: '5px 8px', background: 'rgba(255,183,77,.07)', borderRadius: 6 }}>
        Las cotizaciones existentes continúan · no se pueden crear nuevas hasta volver a Activo.
      </div>
    </div>
  )

  if (s === 'rechazado') return (
    <div>
      <div style={{ background: 'rgba(239,68,68,.06)', border: '1px solid rgba(239,68,68,.25)', borderRadius: 10, padding: '12px 13px', marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: '#ef4444', marginBottom: 4 }}>✗ Lote rechazado</div>
        {p.rejectionReason && (
          <div style={{ fontSize: 10, color: 'var(--tw-text)', lineHeight: 1.5, fontStyle: 'italic', marginBottom: 4 }}>
            "{p.rejectionReason}"
          </div>
        )}
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Solo aparece si fraud: false</div>
      </div>
      <button
        onClick={() => navigate('/mis-lotes/nuevo')}
        style={{ ...btn, background: 'transparent', color: '#ef4444', border: '1.5px solid #ef4444' }}
      >
        ✏️ Editar y corregir →
      </button>
    </div>
  )

  if (s === 'agotado') return (
    <div>
      <div style={{ background: 'rgba(100,100,100,.08)', border: '1px solid rgba(100,100,100,.2)', borderRadius: 10, padding: '11px 13px', marginBottom: 10 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--tw-text-muted)', marginBottom: 3 }}>⬛ Stock = 0 kg</div>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>Al ingresar stock &gt; 0, el lote vuelve a Activo automáticamente (INV-20).</div>
      </div>
      <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
        <input
          type="number"
          placeholder="kg disponibles"
          min={1}
          value={stockInput}
          onChange={e => setStockInput(e.target.value)}
          style={{
            flex: 1, padding: '9px 12px', borderRadius: 8,
            border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
            color: 'var(--tw-text)', fontSize: 12, outline: 'none',
            fontFamily: 'Montserrat, sans-serif',
          }}
        />
        <button
          disabled={enCurso}
          onClick={() => void reponerStock(p, stockInput)}
          style={{ padding: '9px 14px', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap', opacity: enCurso ? 0.6 : 1 }}
        >
          {enCurso ? 'Guardando…' : 'Actualizar →'}
        </button>
      </div>
    </div>
  )

  if (s === 'borrador') return (
    <div>
      <button onClick={() => navigate('/mis-lotes/nuevo')} style={{ ...btn, background: 'var(--tw-terra)', color: '#fff', border: 'none' }}>
        📋 Enviar a revisión
      </button>
      <button onClick={() => navigate('/mis-lotes/nuevo')} style={{ ...btn, background: 'transparent', color: 'var(--tw-text-muted)', border: '1px solid var(--tw-border)' }}>
        ✏️ Continuar editando
      </button>
    </div>
  )

  return null
}

// ─── Vista principal ──────────────────────────────────────────────────────────

const DetalleView: React.FC<{ productoId: string }> = ({ productoId }) => {
  const { productos, loading } = useCaficultorContext()

  if (loading) {
    return (
      <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin .8s linear infinite' }} />
        <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
      </div>
    )
  }

  const p = productos.find(x => x.id === productoId)

  if (!p) return (
    <div style={{ padding: '48px 20px', textAlign: 'center' }}>
      <div style={{ fontSize: 32, marginBottom: 12 }}>☕</div>
      <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 6 }}>Lote no encontrado</div>
      <button onClick={() => navigate('/mis-lotes')} style={{ padding: '9px 16px', borderRadius: 9, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
        ← Volver a Mis Lotes
      </button>
    </div>
  )

  const s = p.status
  const stock = p.kgDisponibles

  return (
    <div className="po-sin-marco" style={{ maxWidth: 900, padding: '20px 16px' }}>

      {/* Breadcrumb */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 16, fontFamily: 'Montserrat, sans-serif', fontSize: 11 }}>
        <button onClick={() => navigate('/mis-lotes')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--tw-terra)', fontWeight: 700, fontFamily: 'Montserrat, sans-serif', fontSize: 11, padding: 0 }}>
          ← Mis Lotes
        </button>
        <span style={{ color: 'var(--tw-border)' }}>/</span>
        <span style={{ color: 'var(--tw-text-muted)' }}>{p.nombre}</span>
      </div>

      {/* Layout dos columnas */}
      <div className="po-cols" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20, alignItems: 'start' }}>

        {/* Columna principal */}
        <div>
          {/* Hero */}
          <div style={{ display: 'flex', gap: 16, marginBottom: 16 }}>
            <div style={{
              width: 120, height: 120, borderRadius: 11, flexShrink: 0,
              background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 44,
              filter: (s === 'agotado' || s === 'pausado') ? 'grayscale(.5)' : undefined,
            }}>☕</div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <div style={{ fontSize: 18, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{p.nombre}</div>
                <span style={{ display: 'inline-flex', alignItems: 'center', padding: '3px 9px', borderRadius: 10, fontSize: 9, fontWeight: 700, whiteSpace: 'nowrap', ...STATUS_PILL[s] }}>
                  {STATUS_LABEL[s]}
                </span>
              </div>
              <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 10 }}>
                {p.variedad} · {p.proceso} · {p.altitudMsnm} msnm
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                <span style={{ padding: '3px 9px', borderRadius: 10, fontSize: 10, fontWeight: 700, background: 'rgba(201,110,75,.1)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.25)' }}>
                  {p.tipoCafe ?? 'Tostado'}
                </span>
                <span style={{ padding: '3px 9px', borderRadius: 10, fontSize: 10, fontWeight: 700, background: 'var(--tw-card)', color: 'var(--tw-text-muted)', border: '1px solid var(--tw-border)' }}>
                  {p.precioBaseKgCents ? Money.formatPEN(p.precioBaseKgCents) + '/kg' : '—'}
                </span>
              </div>
            </div>
          </div>

          {/* KPIs */}
          <div className="po-kpis" style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
            <KpiBox val={s === 'agotado' ? '0' : String(stock)} label="Stock kg" />
            <KpiBox val="3" label="Pedidos activos" />
            <KpiBox val={s === 'agotado' ? '0' : '12'} label="Visitas hoy" />
            <KpiBox val={Money.formatPEN(43200)} label="Ventas totales" />
          </div>

          {/* Evidencias */}
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, overflow: 'hidden', marginBottom: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '12px 14px', borderBottom: '1px solid var(--tw-border)' }}>
              <div style={{ fontSize: 12, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>Evidencias del lote</div>
              <span style={{ padding: '2px 8px', borderRadius: 5, fontSize: 9, fontWeight: 800, background: 'rgba(100,149,237,.1)', color: '#6495ED', border: '1px solid rgba(100,149,237,.25)' }}>Nivel N1</span>
            </div>

            {/* Fila DNI */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderBottom: '1px solid var(--tw-border)' }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>🪪</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>DNI · Foto del caficultor</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2 }}>Verificación automática</div>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <span style={{ padding: '2px 7px', borderRadius: 4, fontSize: 8, fontWeight: 800, background: 'rgba(100,149,237,.1)', color: '#6495ED', border: '1px solid rgba(100,149,237,.25)' }}>N1</span>
                <span style={{ padding: '2px 7px', borderRadius: 4, fontSize: 8, fontWeight: 800, background: 'rgba(143,175,138,.1)', color: '#8faf8a', border: '1px solid rgba(143,175,138,.25)' }}>✓ Verificado</span>
              </div>
            </div>

            {/* Fila Padrón */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px' }}>
              <div style={{ width: 34, height: 34, borderRadius: 8, background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>📋</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Padrón Rural MIDAGRI</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2 }}>En revisión por equipo TunayWasi</div>
              </div>
              <div style={{ display: 'flex', gap: 5 }}>
                <span style={{ padding: '2px 7px', borderRadius: 4, fontSize: 8, fontWeight: 800, background: 'rgba(74,144,196,.12)', color: '#5090c0', border: '1px solid rgba(74,144,196,.25)' }}>N2</span>
                <span style={{ padding: '2px 7px', borderRadius: 4, fontSize: 8, fontWeight: 800, background: 'rgba(243,156,18,.1)', color: '#ca8a04', border: '1px solid rgba(243,156,18,.25)' }}>⏳ Revisando</span>
              </div>
            </div>
          </div>

          {/* Botón agregar evidencia */}
          {(s === 'activo' || s === 'pausado' || s === 'borrador' || s === 'rechazado') && (
            <button style={{
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              width: '100%', padding: '11px', borderRadius: 11,
              border: '2px dashed var(--tw-terra)', background: 'transparent',
              color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700,
              cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', marginBottom: 16,
            }}>
              ＋ Agregar evidencia N2 / N3
            </button>
          )}

          {/* Datos del lote */}
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, overflow: 'hidden' }}>
            <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--tw-border)', fontSize: 12, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>
              Datos del lote
            </div>
            <InfoRow label="Variedad" value={p.variedad} />
            <InfoRow label="Proceso" value={p.proceso} />
            <InfoRow label="Altitud" value={`${p.altitudMsnm} msnm`} />
            <InfoRow label="Cosecha" value={p.cosecha ?? '—'} />
            <InfoRow label="Stock" value={`${p.kgDisponibles} kg`} />
            <InfoRow label="Precio base" value={p.precioBaseKgCents ? Money.formatPEN(p.precioBaseKgCents) + '/kg' : '—'} />
          </div>
        </div>

        {/* Panel lateral */}
        <div style={{ position: 'sticky', top: 80 }}>
          <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px' }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: 'var(--tw-text)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12, fontFamily: 'Montserrat, sans-serif' }}>
              Estado del lote
            </div>
            <EstadoPanel producto={p} />
          </div>
        </div>
      </div>
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

interface Props {
  caficultorId: string
  productoId: string
  isDemo?: boolean
}

const CafLoteDetalle: React.FC<Props> = ({ caficultorId, productoId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="productos">
      <DetalleView productoId={productoId} />
    </CafLayout>
  )
}

export default CafLoteDetalle

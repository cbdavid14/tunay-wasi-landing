// Admin → Lotes: lotes que esperan revisión antes de salir al catálogo.
// Aprobar los pone a la venta (o agotados si no tienen stock libre); rechazar exige el motivo,
// que el caficultor ve en Mis lotes. Solo el admin puede hacer este paso (reglas de Firestore).
import React, { useCallback, useEffect, useState } from 'react'
import { aprobarLote, fetchLotesEnRevision, rechazarLote } from '../service'
import type { ProductoONE } from '../types'
import { Money } from '@/shared/money'

const caja: React.CSSProperties = { background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12 }
const tenue: React.CSSProperties = { margin: '2px 0 0', fontSize: 11, color: 'var(--tw-text-muted)' }
const fecha = (v: unknown) => {
  const d = typeof v === 'string' ? new Date(v) : null
  return d && !isNaN(d.getTime()) ? d.toLocaleString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—'
}

const LoteEnRevision: React.FC<{
  lote: ProductoONE
  ocupado: boolean
  onAprobar: () => void
  onRechazar: (motivo: string) => void
}> = ({ lote, ocupado, onAprobar, onRechazar }) => {
  const [rechazando, setRechazando] = useState(false)
  const [motivo, setMotivo] = useState('')
  const fotos = (lote.fotos?.length ? lote.fotos : lote.foto ? [lote.foto] : []).slice(0, 5)
  const libre = (lote.kgDisponibles ?? 0) - (lote.kgReservados ?? 0)
  return (
    <div style={caja}>
      <div style={{ display: 'flex', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontSize: 14, fontWeight: 700, color: 'var(--tw-text)' }}>{lote.nombre || 'Lote sin nombre'}</p>
          <p style={tenue}>{lote.caficultorNombre || lote.caficultorId} · enviado {fecha(lote.updatedAt)}</p>
          <p style={tenue}>
            {[lote.tipoCafe, lote.variedad, lote.proceso, lote.altitudMsnm ? `${lote.altitudMsnm} msnm` : ''].filter(Boolean).join(' · ')}
          </p>
          <p style={tenue}>
            {lote.precioBaseKgCents ? `${Money.formatPEN(lote.precioBaseKgCents)}/kg` : 'Sin precio'} · {lote.kgDisponibles ?? 0} kg
            {libre <= 0 ? ' · sin stock libre: quedará agotado' : ''}
          </p>
        </div>
      </div>

      {lote.descripcion && <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--tw-text)', lineHeight: 1.5 }}>{lote.descripcion}</p>}

      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
        {fotos.length === 0
          ? <span style={{ fontSize: 11, color: '#d97706' }}>Sin fotos</span>
          : fotos.map((url, i) => (
            <a key={url + i} href={url} target="_blank" rel="noopener noreferrer">
              <img src={url} alt={`Foto ${i + 1} de ${lote.nombre}`} style={{ width: 96, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--tw-border)', display: 'block' }} />
            </a>
          ))}
      </div>

      <div style={{ marginTop: 12, borderTop: '1px solid var(--tw-border)', paddingTop: 12 }}>
        {rechazando ? (
          <>
            <label style={{ display: 'block', fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 4 }}>
              Motivo del rechazo (lo verá el caficultor)
            </label>
            <textarea aria-label={`Motivo del rechazo de ${lote.nombre}`} value={motivo} onChange={e => setMotivo(e.target.value)} rows={2}
              style={{ width: '100%', boxSizing: 'border-box', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', padding: 8, fontSize: 12, fontFamily: 'inherit', marginBottom: 8 }} />
            <div style={{ display: 'flex', gap: 8 }}>
              <button onClick={() => onRechazar(motivo)} disabled={ocupado || motivo.trim().length < 5}
                style={{ padding: '7px 16px', borderRadius: 8, border: '1px solid #ef4444', background: '#ef4444', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', opacity: ocupado || motivo.trim().length < 5 ? 0.5 : 1 }}>
                Rechazar lote
              </button>
              <button onClick={() => { setRechazando(false); setMotivo('') }} disabled={ocupado}
                style={{ padding: '7px 16px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'none', color: 'var(--tw-text)', fontSize: 12, cursor: 'pointer' }}>
                Cancelar
              </button>
            </div>
          </>
        ) : (
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button onClick={onAprobar} disabled={ocupado}
              style={{ padding: '7px 16px', borderRadius: 8, border: '1px solid var(--tw-sage)', background: 'var(--tw-sage)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', opacity: ocupado ? 0.5 : 1 }}>
              Aprobar y publicar
            </button>
            <button onClick={() => setRechazando(true)} disabled={ocupado}
              style={{ padding: '7px 16px', borderRadius: 8, border: '1px solid #ef4444', background: 'none', color: '#ef4444', fontSize: 12, fontWeight: 700, cursor: 'pointer', opacity: ocupado ? 0.5 : 1 }}>
              Rechazar
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const AdminLotesRevision: React.FC<{ onToast: (msg: string, tipo?: 'ok' | 'error' | 'info') => void; onCambio?: (pendientes: number) => void }> = ({ onToast, onCambio }) => {
  const [lotes, setLotes] = useState<ProductoONE[]>([])
  const [cargando, setCargando] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)

  const cargar = useCallback(async () => {
    setCargando(true); setError(null)
    try {
      const l = await fetchLotesEnRevision()
      setLotes(l); onCambio?.(l.length)
    } catch {
      setError('No se pudieron cargar los lotes en revisión.')
    } finally { setCargando(false) }
  }, [onCambio])

  useEffect(() => { void cargar() }, [cargar])

  function quitar(id: string) {
    setLotes(prev => {
      const resto = prev.filter(l => l.id !== id)
      onCambio?.(resto.length)
      return resto
    })
  }

  async function aprobar(lote: ProductoONE) {
    setOcupado(lote.id)
    try {
      const status = await aprobarLote(lote)
      quitar(lote.id)
      onToast(status === 'activo' ? `"${lote.nombre}" aprobado y publicado` : `"${lote.nombre}" aprobado, sin stock libre: quedó agotado`, 'ok')
    } catch {
      onToast('No se pudo aprobar el lote', 'error')
    } finally { setOcupado(null) }
  }

  async function rechazar(lote: ProductoONE, motivo: string) {
    setOcupado(lote.id)
    try {
      await rechazarLote(lote.id, motivo)
      quitar(lote.id)
      onToast(`"${lote.nombre}" rechazado`, 'ok')
    } catch {
      onToast('No se pudo rechazar el lote', 'error')
    } finally { setOcupado(null) }
  }

  return (
    <div>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14, gap: 12 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--tw-text)' }}>Lotes en revisión</h2>
          <p style={tenue}>Revisa fotos, datos y precio antes de que el lote salga al catálogo.</p>
        </div>
        <button onClick={() => void cargar()} disabled={cargando}
          style={{ padding: '7px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'none', color: 'var(--tw-text)', fontSize: 12, cursor: 'pointer' }}>
          {cargando ? 'Cargando…' : 'Actualizar'}
        </button>
      </div>
      {error && <p style={{ fontSize: 12, color: '#ef4444' }}>{error}</p>}
      {!cargando && !error && lotes.length === 0 && (
        <div style={{ ...caja, textAlign: 'center', color: 'var(--tw-text-muted)', fontSize: 13 }}>No hay lotes esperando revisión.</div>
      )}
      {lotes.map(l => (
        <LoteEnRevision key={l.id} lote={l} ocupado={ocupado === l.id}
          onAprobar={() => void aprobar(l)} onRechazar={m => void rechazar(l, m)} />
      ))}
    </div>
  )
}

export default AdminLotesRevision

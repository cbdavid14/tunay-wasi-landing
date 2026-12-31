import React, { useState, useEffect } from 'react'
import { Ayuda } from '../../components/Ayuda'
import { fetchPagosByCaficultor } from '../../service'
import { EnlaceArchivo } from '../../components/EnlaceArchivo'
import type { PagoCaficultorONE } from '../../types'
import { CafLayout, useCaficultorContext, useDrawer } from './_shared/CafLayout'
import { NavIcon } from '@/shared/NavIcon'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmtMonto(cents: number) {
  return `S/. ${(cents / 100).toFixed(2)}`
}

function fmtFechaPago(iso: string | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (isNaN(d.getTime())) return ''
  return d.toLocaleDateString('es-PE', { weekday: 'short', day: 'numeric', month: 'short' })
}

function estadoLabel(p: PagoCaficultorONE): { label: string; color: string; bg: string; border: string } {
  if (p.estado === 'LIBERADO')  return { label: '✅ Recibido',   color: 'var(--tw-sage)',  bg: 'rgba(143,175,138,.1)', border: 'rgba(143,175,138,.25)' }
  if (p.estado === 'RETENIDO')  return { label: '⏳ Por recibir', color: 'var(--tw-terra)', bg: 'rgba(201,110,75,.08)', border: 'rgba(201,110,75,.2)' }
  if (p.estado === 'ANULADO')   return { label: '✕ Anulado por reclamo', color: '#ef4444', bg: 'rgba(239,68,68,.08)', border: 'rgba(239,68,68,.25)' }
  return                               { label: '🕐 En cola',    color: '#c8960a',          bg: 'rgba(200,150,10,.08)', border: 'rgba(200,150,10,.2)' }
}

type Filtro = 'todos' | 'PENDIENTE' | 'RETENIDO' | 'LIBERADO'

// ─── Drawer detalle ───────────────────────────────────────────────────────────

const DetallePago: React.FC<{ pago: PagoCaficultorONE }> = ({ pago }) => {
  const est = estadoLabel(pago)
  const candadoLogistico = Boolean(pago.fechaPagoPrometida) || pago.estado === "LIBERADO"
  const candadoBancario  = true  // pago existe → el bancario ya fue verificado

  const row = (label: string, val: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', flexShrink: 0 }}>{label}</div>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)', textAlign: 'right', maxWidth: '65%' }}>{val}</div>
    </div>
  )

  return (
    <div>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        marginBottom: 16, paddingBottom: 14, borderBottom: '1px solid var(--tw-border)',
      }}>
        <div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 2 }}>Pedido</div>
          <div style={{ fontSize: 15, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'monospace' }}>
            {pago.pedidoRef}
          </div>
        </div>
        <span style={{
          padding: '4px 11px', borderRadius: 10, fontSize: 10, fontWeight: 700,
          color: est.color, background: est.bg, border: `1px solid ${est.border}`,
        }}>
          {est.label}
        </span>
      </div>

      {row('Negocio', pago.negocioNombre)}
      {row('Monto bruto', fmtMonto(pago.montoBrutoCents))}
      {row('Tu ganancia neta', (
        <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--tw-sage)' }}>
          {fmtMonto(pago.montoNetoCents)}
        </span>
      ))}
      {pago.tipoPago && row('Tipo', (
        <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 8px', borderRadius: 7, background: 'rgba(201,110,75,.08)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.15)' }}>
          {pago.tipoPago}
        </span>
      ))}
      {pago.cuentaDestino && row('CCI destino', (
        <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10 }}>{pago.cuentaDestino}</span>
      ))}

      {/* Candados */}
      {pago.estado !== 'LIBERADO' && (
        <div style={{
          marginTop: 12, padding: '10px 12px',
          background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
          borderRadius: 10,
        }}>
          <div style={{ fontSize: 9, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '.08em', color: 'var(--tw-text-muted)', marginBottom: 8 }}>
            Regla de los Dos Candados
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <div style={{ flex: 1, padding: '8px 10px', borderRadius: 8, background: candadoBancario ? 'rgba(143,175,138,.08)' : 'var(--tw-card)', border: `1px solid ${candadoBancario ? 'rgba(143,175,138,.2)' : 'var(--tw-border)'}` }}>
              <div style={{ fontSize: 15 }}>{candadoBancario ? '🔓' : '🔒'}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: candadoBancario ? 'var(--tw-sage)' : 'var(--tw-text-muted)', marginTop: 4 }}>Pago</div>
              <div style={{ fontSize: 8, color: 'var(--tw-text-muted)' }}>{candadoBancario ? 'verificado' : 'pendiente'}</div>
            </div>
            <div style={{ flex: 1, padding: '8px 10px', borderRadius: 8, background: candadoLogistico ? 'rgba(143,175,138,.08)' : 'var(--tw-card)', border: `1px solid ${candadoLogistico ? 'rgba(143,175,138,.2)' : 'var(--tw-border)'}` }}>
              <div style={{ fontSize: 15 }}>{candadoLogistico ? '🔓' : '🔒'}</div>
              <div style={{ fontSize: 9, fontWeight: 700, color: candadoLogistico ? 'var(--tw-sage)' : 'var(--tw-text-muted)', marginTop: 4 }}>Entrega</div>
              <div style={{ fontSize: 8, color: 'var(--tw-text-muted)' }}>{candadoLogistico ? 'confirmada' : 'pendiente'}</div>
            </div>
          </div>
        </div>
      )}

      {/* Fecha prometida */}
      {(pago.fechaPagoPrometida || pago.fechaPagoEstimada) && pago.estado !== 'LIBERADO' && (() => {
        const iso = pago.fechaPagoPrometida ?? pago.fechaPagoEstimada
        const isB2B = pago.tipoPago === 'B2B'
        return (
          <div style={{
            marginTop: 12, padding: '10px 12px', borderRadius: 10,
            background: isB2B ? 'rgba(143,175,138,.06)' : 'rgba(201,110,75,.06)',
            border: `1px solid ${isB2B ? 'rgba(143,175,138,.2)' : 'rgba(201,110,75,.15)'}`,
          }}>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 3 }}>
              {pago.fechaPagoPrometida ? 'Pago prometido' : 'Pago estimado'}
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: isB2B ? 'var(--tw-sage)' : 'var(--tw-terra)' }}>
              {isB2B ? '⚡' : '📅'} {fmtFechaPago(iso)}
            </div>
            {!pago.fechaPagoPrometida && (
              <div style={{ fontSize: 8, color: 'var(--tw-text-muted)', marginTop: 3 }}>
                Fecha definitiva se confirma al entregar
              </div>
            )}
          </div>
        )
      })()}

      {pago.estado === 'LIBERADO' && pago.liberadoAt && row('Liberado el', fmtFechaPago(pago.liberadoAt))}
      {pago.estado === 'LIBERADO' && pago.numeroOperacion && row('N.º de operación', (
        <span style={{ fontFamily: 'JetBrains Mono, monospace' }}>{pago.numeroOperacion}</span>
      ))}
      {pago.estado === 'LIBERADO' && pago.constanciaUrl && row('Constancia', (
        <EnlaceArchivo url={pago.constanciaUrl} style={{ color: 'var(--tw-terra)' }}>Ver constancia</EnlaceArchivo>
      ))}
      {pago.reembolsoCents ? row('Reembolso al comprador (reclamo)', `− ${fmtMonto(pago.reembolsoCents)}`) : null}
      {pago.seguroCargaCents ? row('Seguro de carga',
        pago.seguroCargaEstado === 'ABONADO' ? `+ ${fmtMonto(pago.seguroCargaCents)} (incluido)`
        : pago.seguroCargaEstado === 'DEVUELTO_COMPRADOR' ? 'Devuelto al comprador'
        : `+ ${fmtMonto(pago.seguroCargaCents)} si declaraste el valor`) : null}
    </div>
  )
}

// ─── Tarjeta de pago ──────────────────────────────────────────────────────────

const PagoCard: React.FC<{ pago: PagoCaficultorONE; onClick: () => void }> = ({ pago, onClick }) => {
  const [hovered, setHovered] = useState(false)
  const est = estadoLabel(pago)
  const candadoLogistico = Boolean(pago.fechaPagoPrometida) || pago.estado === "LIBERADO"
  const isB2B = pago.tipoPago === 'B2B'
  const fechaIso = pago.fechaPagoPrometida ?? pago.fechaPagoEstimada

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: 'var(--tw-card)',
        border: `1px solid ${hovered ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
        borderRadius: 14, padding: '14px 16px', marginBottom: 10, cursor: 'pointer',
        transition: 'border-color .15s, box-shadow .15s',
        boxShadow: hovered ? '0 2px 12px rgba(201,110,75,.1)' : undefined,
      }}
    >
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'monospace' }}>
          {pago.pedidoRef}
        </span>
        {pago.tipoPago && (
          <span style={{ fontSize: 8, fontWeight: 700, padding: '2px 7px', borderRadius: 7, background: 'rgba(201,110,75,.08)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.15)' }}>
            {pago.tipoPago}
          </span>
        )}
        <span style={{
          marginLeft: 'auto', padding: '3px 9px', borderRadius: 10, fontSize: 9, fontWeight: 700,
          color: est.color, background: est.bg, border: `1px solid ${est.border}`,
        }}>
          {est.label}
        </span>
      </div>

      <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 8 }}>{pago.negocioNombre}</div>

      {/* Candados — solo si no liberado */}
      {pago.estado !== 'LIBERADO' && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8,
          padding: '6px 10px', borderRadius: 8, background: 'var(--tw-bg)', border: '1px solid var(--tw-border)',
        }}>
          <span style={{ fontSize: 11, color: 'var(--tw-sage)' }}>🔓 Pago OK</span>
          <span style={{ fontSize: 10, color: 'var(--tw-border)' }}>·</span>
          <span style={{ fontSize: 11, color: candadoLogistico ? 'var(--tw-sage)' : 'var(--tw-text-muted)' }}>
            {candadoLogistico ? '🔓 Entregado' : '🔒 Pend. entrega'}
          </span>
        </div>
      )}

      {/* Banner fecha */}
      {fechaIso && pago.estado !== 'LIBERADO' && (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8,
          padding: '7px 10px', borderRadius: 9,
          background: isB2B ? 'rgba(143,175,138,.06)' : 'rgba(201,110,75,.06)',
          border: `1px solid ${isB2B ? 'rgba(143,175,138,.2)' : 'rgba(201,110,75,.15)'}`,
        }}>
          <span style={{ fontSize: 14 }}>{isB2B ? '⚡' : '📅'}</span>
          <div>
            <div style={{ fontSize: 8, color: 'var(--tw-text-muted)' }}>
              {pago.fechaPagoPrometida ? 'Pago prometido' : 'Pago estimado'}
            </div>
            <div style={{ fontSize: 12, fontWeight: 800, color: isB2B ? 'var(--tw-sage)' : 'var(--tw-terra)' }}>
              {fmtFechaPago(fechaIso)}
            </div>
          </div>
        </div>
      )}

      {/* CCI + monto */}
      {pago.cuentaDestino && (
        <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 8, fontFamily: 'JetBrains Mono, monospace' }}>
          → {pago.cuentaDestino}
        </div>
      )}

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderTop: '1px solid var(--tw-border)', paddingTop: 10,
      }}>
        <div style={{ fontSize: 16, fontWeight: 800, color: pago.estado === 'LIBERADO' ? 'var(--tw-sage)' : 'var(--tw-terra)' }}>
          {fmtMonto(pago.montoNetoCents)}
        </div>
        {pago.estado === 'LIBERADO' && pago.liberadoAt && (
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>
            Recibido el {fmtFechaPago(pago.liberadoAt)}
          </div>
        )}
      </div>
    </div>
  )
}

// ─── Vista principal ──────────────────────────────────────────────────────────

const CafMisCobrosInner: React.FC<{ caficultorId: string; isDemo: boolean }> = ({ caficultorId, isDemo }) => {
  const { toast } = useCaficultorContext()
  const { openDrawer } = useDrawer()
  const [pagos, setPagos] = useState<PagoCaficultorONE[]>([])
  const [loading, setLoading] = useState(true)
  const [filtro, setFiltro] = useState<Filtro>('todos')

  useEffect(() => {
    if (isDemo) { setLoading(false); return }
    setLoading(true)
    fetchPagosByCaficultor(caficultorId).then(setPagos)
      .catch(() => toast('Error al cargar cobros', 'error'))
      .finally(() => setLoading(false))
  }, [caficultorId, isDemo]) // eslint-disable-line react-hooks/exhaustive-deps

  const filtrados = filtro === 'todos' ? pagos : pagos.filter(p => p.estado === filtro)

  const porRecibir = pagos
    .filter(p => p.estado !== 'LIBERADO')
    .reduce((s, p) => s + p.montoNetoCents, 0)
  const recibidos = pagos
    .filter(p => p.estado === 'LIBERADO')
    .reduce((s, p) => s + p.montoNetoCents, 0)
  const pendiente = pagos.filter(p => p.estado === 'PENDIENTE').length
  const retenido  = pagos.filter(p => p.estado === 'RETENIDO').length
  const liberado  = pagos.filter(p => p.estado === 'LIBERADO').length

  function abrirDetalle(pago: PagoCaficultorONE) {
    openDrawer(<DetallePago pago={pago} />, pago.pedidoRef, pago.negocioNombre)
  }

  const chips: { id: Filtro; label: string; count: number }[] = [
    { id: 'todos',     label: 'Todos',       count: pagos.length },
    { id: 'PENDIENTE', label: '🕐 En cola',  count: pendiente },
    { id: 'RETENIDO',  label: '⏳ Por pagarte', count: retenido },
    { id: 'LIBERADO',  label: '✅ Recibidos', count: liberado },
  ]

  return (
    <div>
      <h1 style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700,
        color: 'var(--tw-text)', marginBottom: 20, marginTop: 0,
        display: 'flex', alignItems: 'center', gap: 8,
      }}>
        <NavIcon name="card" size={20} /> Mis Cobros
      </h1>

      {/* KPI tiles */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginBottom: 18 }}>
        {[
          { label: 'Por recibir', val: fmtMonto(porRecibir), color: 'var(--tw-terra)', sub: `${pendiente + retenido} en proceso` },
          { label: 'Recibidos',   val: fmtMonto(recibidos),  color: 'var(--tw-sage)',  sub: `${liberado} pagos recibidos` },
        ].map(t => (
          <div key={t.label} style={{
            background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
            borderRadius: 12, padding: '12px 14px',
          }}>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginBottom: 4 }}>{t.label}</div>
            <div style={{ fontSize: 20, fontWeight: 800, fontFamily: 'Cormorant Garamond, serif', color: t.color }}>
              {t.val}
            </div>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 2 }}>{t.sub}</div>
          </div>
        ))}
      </div>

      <div style={{ margin: '-8px 0 12px' }}><Ayuda k="cobro" /></div>

      {/* Chips */}
      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 16 }}>
        {chips.map(c => (
          <button
            key={c.id}
            onClick={() => setFiltro(c.id)}
            style={{
              padding: '5px 12px', borderRadius: 20, fontSize: 10, fontWeight: 600,
              cursor: 'pointer', userSelect: 'none', transition: 'all .15s',
              fontFamily: 'Montserrat, sans-serif',
              background: filtro === c.id ? 'var(--tw-terra)' : 'transparent',
              color: filtro === c.id ? '#fff' : 'var(--tw-text-muted)',
              border: filtro === c.id ? '1px solid var(--tw-terra)' : '1px solid var(--tw-border)',
            }}
          >
            {c.label} ({c.count})
          </button>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: '40px 0', color: 'var(--tw-text-muted)' }}>
          <div style={{ fontSize: 11 }}>Cargando cobros...</div>
        </div>
      ) : filtrados.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '40px 0' }}>
          <div style={{ fontSize: 24, marginBottom: 10 }}>💰</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
            {pagos.length === 0
              ? 'Tus cobros aparecerán aquí cuando se realice una venta'
              : 'Sin cobros en este estado'
            }
          </div>
        </div>
      ) : (
        filtrados.map(p => (
          <PagoCard key={p.id} pago={p} onClick={() => abrirDetalle(p)} />
        ))
      )}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMisCobros: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="cobros">
      <CafMisCobrosInner caficultorId={caficultorId} isDemo={isDemo} />
    </CafLayout>
  )
}

export default CafMisCobros

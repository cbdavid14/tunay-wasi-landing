import React, { useEffect, useState } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { fetchCotizacionesCaficultor } from '../../service'
import type { CotizacionONE } from '../../types'

const ACTIVAS: CotizacionONE['estado'][] = ['ENVIADA', 'CONTRAOFERTA', 'RESPONDIDA']

function formatCents(cents: number) {
  return `S/ ${(cents / 100).toFixed(2)}`
}

function estadoBadge(e: CotizacionONE['estado']) {
  const map: Record<string, { label: string; bg: string; color: string }> = {
    ENVIADA:      { label: 'Pendiente respuesta', bg: 'rgba(232,184,75,.15)',  color: '#d4a017' },
    RESPONDIDA:   { label: 'Respondida',          bg: 'rgba(143,175,138,.15)', color: 'var(--tw-sage)' },
    CONTRAOFERTA: { label: 'Contraoferta',        bg: 'rgba(201,110,75,.15)',  color: 'var(--tw-terra)' },
    ACEPTADA:     { label: 'Aceptada',            bg: 'rgba(143,175,138,.15)', color: 'var(--tw-sage)' },
    RECHAZADA:    { label: 'Rechazada',           bg: 'rgba(239,68,68,.1)',    color: '#ef4444' },
    EXPIRADA:     { label: 'Expirada',            bg: 'rgba(100,100,100,.1)', color: 'var(--tw-text-muted)' },
  }
  const s = map[e] ?? map.EXPIRADA
  return (
    <span style={{ fontSize: 9, fontWeight: 700, padding: '2px 7px', borderRadius: 5, background: s.bg, color: s.color }}>
      {s.label}
    </span>
  )
}

const CotizCard: React.FC<{ c: CotizacionONE }> = ({ c }) => {
  const ultimaRonda = c.rondas[c.rondas.length - 1]
  return (
    <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 2 }}>
            {c.productoNombre}
          </div>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{c.negocioNombre}</div>
        </div>
        {estadoBadge(c.estado)}
      </div>
      {ultimaRonda && (
        <div style={{ display: 'flex', gap: 16, fontSize: 11, color: 'var(--tw-text-muted)' }}>
          <span><strong style={{ color: 'var(--tw-text)' }}>{formatCents(ultimaRonda.precioOfertadoCents)}/kg</strong></span>
          <span><strong style={{ color: 'var(--tw-text)' }}>{ultimaRonda.kgSolicitados} kg</strong></span>
          <span>{ultimaRonda.plazoEntrega}</span>
        </div>
      )}
      <div style={{ marginTop: 6, fontSize: 9, color: 'var(--tw-text-muted)' }}>
        Ronda {c.rondaActual}/3 · {new Date(c.updatedAt).toLocaleDateString('es-PE')}
      </div>
    </div>
  )
}

const OfertasView: React.FC = () => {
  const { caficultorId } = useCaficultorContext()
  const [cotizaciones, setCotizaciones] = useState<CotizacionONE[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!caficultorId) return
    fetchCotizacionesCaficultor(caficultorId)
      .then(setCotizaciones)
      .finally(() => setLoading(false))
  }, [caficultorId])

  const activas   = cotizaciones.filter(c => ACTIVAS.includes(c.estado))
  const historial = cotizaciones.filter(c => !ACTIVAS.includes(c.estado))

  return (
    <div>
      <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20, marginTop: 0 }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}><NavIcon name="handshake" size={20} /> Ofertas B2B</span>
      </h1>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 32, color: 'var(--tw-text-muted)', fontSize: 12 }}>Cargando ofertas...</div>
      ) : cotizaciones.length === 0 ? (
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 14, padding: 32, textAlign: 'center' }}>
          <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 12, color: 'var(--tw-text-muted)' }}><NavIcon name="handshake" size={32} /></div>
          <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8, fontFamily: 'Cormorant Garamond, serif' }}>Sin ofertas por ahora</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Los negocios B2B enviarán sus propuestas aquí</div>
        </div>
      ) : (
        <>
          {activas.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                En negociación ({activas.length})
              </div>
              {activas.map(c => <CotizCard key={c.id} c={c} />)}
            </div>
          )}
          {historial.length > 0 && (
            <div>
              <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 10 }}>
                Historial ({historial.length})
              </div>
              {historial.map(c => <CotizCard key={c.id} c={c} />)}
            </div>
          )}
        </>
      )}
    </div>
  )
}

interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMisOfertas: React.FC<Props> = ({ caficultorId, isDemo = false }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="ofertas">
    <OfertasView />
  </CafLayout>
)

export default CafMisOfertas

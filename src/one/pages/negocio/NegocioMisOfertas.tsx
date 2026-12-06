import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { fetchCotizacionesNegocio } from '../../service'
import type { CotizacionONE } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

function formatCents(cents: number): string {
  const val = cents / 100
  return `S/ ${Number.isInteger(val) ? val.toString() : val.toFixed(2)}`
}

function estadoCotizacion(c: CotizacionONE): { label: string; color: string } {
  if (c.estado === 'ACEPTADA') return { label: 'Aceptada', color: '#5a9e6e' }
  if (c.estado === 'RECHAZADA') return { label: 'Rechazada', color: '#c95a4b' }
  if (c.estado === 'EXPIRADA') return { label: 'Expirada', color: '#888' }
  if (c.estado === 'CONTRAOFERTA') return { label: `Ronda ${c.rondaActual}/3 · Contraoferta`, color: '#e8b84b' }
  if (c.estado === 'RESPONDIDA') return { label: `Ronda ${c.rondaActual}/3 · Respondida`, color: '#4a90c4' }
  return { label: `Ronda ${c.rondaActual}/3 · Enviada`, color: '#e8b84b' }
}

const NegocioMisOfertasContent: React.FC = () => {
  const { usuario, isDemo, toast } = useNegocioContext()
  const [cotizaciones, setCotizaciones] = useState<CotizacionONE[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!usuario?.uid) return
    if (isDemo) { setLoading(false); return }
    fetchCotizacionesNegocio(usuario.uid)
      .then(setCotizaciones)
      .catch((e) => { console.error('[NegocioMisOfertas] Error al cargar ofertas', e); toast('No se pudieron cargar las ofertas', 'error') })
      .finally(() => setLoading(false))
  }, [usuario?.uid, isDemo])

  const activas = cotizaciones.filter(c => c.estado === 'ENVIADA' || c.estado === 'CONTRAOFERTA' || c.estado === 'RESPONDIDA')
  const cerradas = cotizaciones.filter(c => c.estado === 'ACEPTADA' || c.estado === 'RECHAZADA' || c.estado === 'EXPIRADA')

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
          Mis Ofertas
        </h1>
        <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: 0 }}>
          Negociaciones y cotizaciones con caficultores (máx. 3 rondas por cotización)
        </p>
      </div>

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 160 }}>
          <div style={{ width: 24, height: 24, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : cotizaciones.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 12 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🤝</div>
          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13 }}>Sin negociaciones activas</div>
          <div>Desde el catálogo puedes enviar una oferta al caficultor para negociar el precio</div>
          <button onClick={() => navigate('/')} style={{
            marginTop: 16, padding: '9px 22px', background: 'var(--tw-terra)', color: '#fff',
            border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
          }}>Ver catálogo</button>
        </div>
      ) : (
        <>
          {activas.length > 0 && (
            <div style={{ marginBottom: 24 }}>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>
                En negociación ({activas.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {activas.map(c => {
                  const { label, color } = estadoCotizacion(c)
                  const ultimaRonda = c.rondas[c.rondas.length - 1]
                  const fecha = c.updatedAt ? new Date(c.updatedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                  return (
                    <div key={c.id} style={{
                      background: 'var(--tw-card)', border: '1px solid var(--tw-terra)44',
                      borderRadius: 10, padding: '14px 16px',
                      display: 'flex', alignItems: 'center', gap: 14,
                    }}>
                      <span style={{ fontSize: 22, flexShrink: 0 }}>🤝</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                          {c.productoNombre}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                          {fecha} · {c.caficultorNombre}
                          {ultimaRonda ? ` · Oferta: ${formatCents(ultimaRonda.precioOfertadoCents)} /kg` : ''}
                        </div>
                      </div>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, flexShrink: 0,
                        background: `${color}22`, color, fontFamily: 'Montserrat, sans-serif',
                      }}>{label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {cerradas.length > 0 && (
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '0.08em', textTransform: 'uppercase', fontFamily: 'Montserrat, sans-serif', marginBottom: 10 }}>
                Historial ({cerradas.length})
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, opacity: 0.65 }}>
                {cerradas.map(c => {
                  const { label, color } = estadoCotizacion(c)
                  const fecha = c.updatedAt ? new Date(c.updatedAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
                  return (
                    <div key={c.id} style={{
                      background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
                      borderRadius: 10, padding: '14px 16px',
                      display: 'flex', alignItems: 'center', gap: 14,
                    }}>
                      <span style={{ fontSize: 22, flexShrink: 0 }}>🤝</span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                          {c.productoNombre}
                        </div>
                        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                          {fecha} · {c.caficultorNombre}
                        </div>
                      </div>
                      <span style={{
                        fontSize: 10, fontWeight: 700, padding: '3px 10px', borderRadius: 20, flexShrink: 0,
                        background: `${color}22`, color, fontFamily: 'Montserrat, sans-serif',
                      }}>{label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  )
}

const NegocioMisOfertas: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioMisOfertasContent />
  </NegocioLayout>
)

export default NegocioMisOfertas

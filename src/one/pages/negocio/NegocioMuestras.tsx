import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import { getMuestrasByNegocio } from '../../service'
import type { Muestra } from '../../types'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const ESTADOS_ACTIVOS = ['solicitada', 'preparando', 'enviada', 'en_camino', 'recibida']
const MAX_MUESTRAS_ACTIVAS = 2

function estadoMuestra(m: Muestra): { label: string; color: string } {
  if ((m as any).estado === 'entregada' || (m as any).estado === 'recibida') return { label: 'Entregada', color: '#5a9e6e' }
  if ((m as any).estado === 'en_camino') return { label: 'En camino', color: '#4a90c4' }
  if ((m as any).estado === 'rechazada') return { label: 'Rechazada', color: '#c95a4b' }
  return { label: 'Solicitada', color: '#e8b84b' }
}

const NegocioMuestrasContent: React.FC = () => {
  const { usuario, isDemo, toast } = useNegocioContext()
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!usuario?.uid) return
    if (isDemo) { setLoading(false); return }
    getMuestrasByNegocio(usuario.uid)
      .then(setMuestras)
      .catch((e) => { console.error('[NegocioMuestras] Error al cargar muestras', e); toast('No se pudieron cargar las muestras', 'error') })
      .finally(() => setLoading(false))
  }, [usuario?.uid, isDemo])

  const muestrasActivas = muestras.filter(m => ESTADOS_ACTIVOS.includes((m as any).estado)).length
  const limiteAlcanzado = muestrasActivas >= MAX_MUESTRAS_ACTIVAS

  return (
    <div style={{ maxWidth: 900 }}>
      <div style={{ marginBottom: 20 }}>
        <h1 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
          Muestras
        </h1>
        <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: 0 }}>
          Solicita hasta 2 muestras activas para evaluar antes de comprar
          {!loading && muestrasActivas > 0 && (
            <span style={{ marginLeft: 8, fontWeight: 700, color: limiteAlcanzado ? 'var(--tw-terra)' : 'var(--tw-sage)' }}>
              ({muestrasActivas}/{MAX_MUESTRAS_ACTIVAS} activas)
            </span>
          )}
        </p>
      </div>

      {!loading && limiteAlcanzado && (
        <div style={{
          background: 'rgba(245,158,11,.08)', border: '1px solid rgba(245,158,11,.3)',
          borderRadius: 10, padding: '12px 16px', marginBottom: 16,
          fontSize: 12, color: '#f59e0b', fontWeight: 600, fontFamily: 'Montserrat, sans-serif',
        }}>
          ⚠️ Tienes {muestrasActivas} muestras activas. Espera a recibir una antes de solicitar otra desde el catálogo.
        </div>
      )}

      {loading ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: 160 }}>
          <div style={{ width: 24, height: 24, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      ) : muestras.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '48px 20px', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 12 }}>
          <div style={{ fontSize: 36, marginBottom: 12 }}>🧪</div>
          <div style={{ fontWeight: 700, marginBottom: 6, fontSize: 13 }}>Sin muestras solicitadas</div>
          <div>Desde el catálogo puedes solicitar muestras gratuitas de los lotes que te interesan</div>
          <button onClick={() => navigate('/')} style={{
            marginTop: 16, padding: '9px 22px', background: 'var(--tw-terra)', color: '#fff',
            border: 'none', borderRadius: 8, fontSize: 11, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
          }}>Ver catálogo</button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {muestras.map(m => {
            const { label, color } = estadoMuestra(m)
            const fecha = (m as any).createdAt ? new Date((m as any).createdAt).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'
            return (
              <div key={(m as any).id ?? Math.random()} style={{
                background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
                borderRadius: 10, padding: '14px 16px',
                display: 'flex', alignItems: 'center', gap: 14,
              }}>
                <span style={{ fontSize: 22, flexShrink: 0 }}>🧪</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>
                    {(m as any).productoNombre ?? (m as any).nombreProducto ?? 'Muestra'}
                  </div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                    {fecha}{(m as any).caficultorNombre ? ` · ${(m as any).caficultorNombre}` : ''}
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
      )}
    </div>
  )
}

const NegocioMuestras: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <NegocioMuestrasContent />
  </NegocioLayout>
)

export default NegocioMuestras

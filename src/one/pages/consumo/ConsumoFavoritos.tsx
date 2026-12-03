import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { fetchProductosByIds, toggleFavoritoConsumidor } from '../../service'
import type { ProductoONE } from '../../types'

function formatPrecio(cents: number) {
  return `S/ ${(cents / 100).toFixed(2)}`
}

const ConsumoFavoritosContent: React.FC = () => {
  const { usuario, usuarioId, toast } = useConsumoContext()
  const [productos, setProductos] = useState<ProductoONE[]>([])
  const [loading, setLoading] = useState(true)

  const favIds: string[] = (usuario?.consumidor as any)?.favoritosIds ?? []

  useEffect(() => {
    if (!favIds.length) { setLoading(false); return }
    fetchProductosByIds(favIds)
      .then(setProductos)
      .finally(() => setLoading(false))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favIds.join(',')])

  async function quitar(productoId: string) {
    setProductos(prev => prev.filter(p => p.id !== productoId))
    try {
      await toggleFavoritoConsumidor(usuarioId, productoId, false)
      toast('Quitado de favoritos', 'ok')
    } catch {
      toast('Error al quitar favorito', 'error')
    }
  }

  return (
    <div style={{ maxWidth: 640 }}>
      <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 20, marginTop: 0 }}>
        ❤️ Mis Favoritos
      </h2>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 32, color: 'var(--tw-text-muted)', fontSize: 12 }}>Cargando...</div>
      ) : productos.length === 0 ? (
        <div style={{ textAlign: 'center', padding: '56px 24px', background: 'var(--tw-card)', borderRadius: 14, border: '1px solid var(--tw-border)' }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🤍</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 8 }}>
            Aún no tienes favoritos
          </div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', maxWidth: 300, margin: '0 auto', marginBottom: 24 }}>
            Entra al detalle de cualquier café y toca ❤️ para guardarlo aquí.
          </div>
          <button
            onClick={() => navigate('/')}
            style={{ padding: '12px 24px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
          >
            ☕ Explorar catálogo
          </button>
        </div>
      ) : (
        <div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginBottom: 14 }}>
            {productos.length} {productos.length === 1 ? 'café guardado' : 'cafés guardados'}
          </div>
          {productos.map(p => (
            <div
              key={p.id}
              style={{ display: 'flex', alignItems: 'center', gap: 14, background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '12px 14px', marginBottom: 10 }}
            >
              {p.fotos?.[0] ? (
                <img src={p.fotos[0]} alt={p.nombre} style={{ width: 56, height: 56, borderRadius: 10, objectFit: 'cover', flexShrink: 0 }} />
              ) : (
                <div style={{ width: 56, height: 56, borderRadius: 10, background: 'rgba(201,110,75,.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, flexShrink: 0 }}>☕</div>
              )}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {p.nombre}
                </div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{p.caficultorNombre}{p.caficultorRegion ? ` · ${p.caficultorRegion}` : ''}</div>
                <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-terra)', marginTop: 3 }}>
                  {formatPrecio(p.precioBaseKgCents)}/kg
                </div>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flexShrink: 0 }}>
                <button
                  onClick={() => navigate('/')}
                  style={{ padding: '5px 10px', borderRadius: 7, border: '1.5px solid var(--tw-terra)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
                >
                  Ver
                </button>
                <button
                  onClick={() => quitar(p.id)}
                  title="Quitar de favoritos"
                  style={{ padding: '5px 10px', borderRadius: 7, border: '1.5px solid rgba(239,68,68,.3)', background: 'transparent', color: '#ef4444', fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
                >
                  ✕
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const ConsumoFavoritos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoFavoritosContent />
  </ConsumoLayout>
)

export default ConsumoFavoritos

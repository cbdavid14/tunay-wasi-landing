import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import { ConsumoLayout, useConsumoContext } from './_shared/ConsumoLayout'
import { fetchProductos } from '../../service'
import type { ProductoONE } from '../../types'
import { LotCard, packsParaProducto } from '../../components/CatalogoPublicoV2'

// Mapea --ed-* (tokens de CatalogoV2) a --tw-* (tokens globales del portal)
const ED_VARS: React.CSSProperties = {
  '--ed-card-bg':   'var(--tw-card)',
  '--ed-border':    'var(--tw-border)',
  '--ed-ink':       'var(--tw-text)',
  '--ed-ink-muted': 'var(--tw-text-muted)',
  '--ed-terra':     'var(--tw-terra)',
  '--ed-sage':      'var(--tw-sage)',
} as React.CSSProperties

const CatalogSection: React.FC<{ titulo: string; productos: ProductoONE[]; onVerTodos?: () => void }> = ({ titulo, productos, onVerTodos }) => {
  if (productos.length === 0) return null
  return (
    <div style={{ marginBottom: 32 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
        <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 17, fontWeight: 700, color: 'var(--tw-text)' }}>{titulo}</div>
        {onVerTodos && (
          <button onClick={onVerTodos} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 11, color: 'var(--tw-terra)', fontWeight: 600, fontFamily: 'Montserrat, sans-serif', padding: 0 }}>Ver todos →</button>
        )}
      </div>
      <div style={{ ...ED_VARS, display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 12 }}>
        {productos.map(p => {
          const packs = packsParaProducto(p)
          return (
            <LotCard
              key={p.id}
              producto={p}
              caf={undefined}
              inCart={false}
              qty={0}
              selectedPack={packs[0]}
              onSelectPack={() => {}}
              onAgregar={() => {}}
              onQuitar={() => {}}
              onVerDetalle={() => navigate('/')}
              variant="compact"
            />
          )
        })}
      </div>
    </div>
  )
}

// ── Skeleton loader ──────────────────────────────────────────────────────────

const SkeletonCards: React.FC = () => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 12, marginBottom: 32 }}>
    {[1, 2, 3].map(i => (
      <div key={i} style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px', height: 140, animation: 'tw-skeleton-pulse 1.5s ease-in-out infinite' }} />
    ))}
  </div>
)

// ── Contenido principal ──────────────────────────────────────────────────────

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const ConsumoInicioContent: React.FC = () => {
  const { usuario, pedidos, carritoCount } = useConsumoContext()
  const nombre    = usuario?.nombre?.split(' ')[0] ?? 'bienvenido'
  const favCount  = (usuario?.consumidor as any)?.favoritosIds?.length ?? 0

  const [productos, setProductos]   = useState<ProductoONE[]>([])
  const [cargando, setCargando]     = useState(true)

  useEffect(() => {
    fetchProductos()
      .then(lista => setProductos(lista.filter(p => p.status === 'activo' || (p as any).status === undefined)))
      .catch(() => {/* silent — mostrar vacío */})
      .finally(() => setCargando(false))
  }, [])

  // Destacados: mayor puntaje referencial, top 3
  const destacados = [...productos]
    .sort((a, b) => (b.puntajeReferencial ?? 0) - (a.puntajeReferencial ?? 0))
    .slice(0, 3)

  // Nuevos: más recientes por createdAt, excluyendo los ya destacados
  const destacadosIds = new Set(destacados.map(p => p.id))
  const nuevos = [...productos]
    .filter(p => !destacadosIds.has(p.id))
    .sort((a, b) => (b.createdAt > a.createdAt ? 1 : -1))
    .slice(0, 3)

  return (
    <div style={{ maxWidth: 820 }}>
      {/* Bienvenida */}
      <div style={{
        background: 'linear-gradient(135deg,rgba(201,110,75,.12),rgba(143,175,138,.08))',
        border: '1px solid rgba(201,110,75,.25)', borderRadius: 14, padding: '20px 24px',
        marginBottom: 24, display: 'flex', gap: 16, alignItems: 'center',
      }}>
        <span style={{ fontSize: 36, flexShrink: 0 }}>☕</span>
        <div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 4 }}>
            Hola, {nombre} 👋
          </div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
            Descubre los mejores cafés directamente del productor.
          </div>
        </div>
      </div>

      {/* KPIs */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
        {[
          { emoji: '📦', label: 'Mis Pedidos', value: pedidos.length.toString(),  sub: 'pedidos realizados',   href: '/consumo/mis-pedidos' },
          { emoji: '🛒', label: 'Mi Carrito',  value: carritoCount.toString(),    sub: carritoCount > 0 ? `${carritoCount} producto${carritoCount !== 1 ? 's' : ''} pendiente${carritoCount !== 1 ? 's' : ''}` : 'carrito vacío', href: '/carrito' },
          { emoji: '❤️', label: 'Favoritos',   value: favCount > 0 ? favCount.toString() : '—', sub: favCount > 0 ? 'cafés guardados' : 'guarda tus preferidos', href: '/consumo/favoritos' },
        ].map(k => (
          <div
            key={k.label}
            onClick={() => navigate(k.href)}
            style={{
              flex: '1 1 140px', background: 'var(--tw-card)', border: `1px solid ${k.label === 'Mi Carrito' && carritoCount > 0 ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
              borderRadius: 12, padding: '14px 16px', cursor: 'pointer', transition: 'border-color .15s',
            }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
            onMouseLeave={e => (e.currentTarget.style.borderColor = k.label === 'Mi Carrito' && carritoCount > 0 ? 'var(--tw-terra)' : 'var(--tw-border)')}
          >
            <div style={{ fontSize: 20, marginBottom: 6 }}>{k.emoji}</div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.04em', fontFamily: 'Montserrat, sans-serif', marginBottom: 2 }}>{k.label}</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: k.label === 'Mi Carrito' && carritoCount > 0 ? 'var(--tw-terra)' : 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{k.value}</div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', marginTop: 2 }}>{k.sub}</div>
          </div>
        ))}
      </div>

      {/* CTAs — carrito pendiente toma prioridad */}
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 36 }}>
        {carritoCount > 0 && (
          <button
            onClick={() => navigate('/checkout')}
            style={{ padding: '12px 24px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
          >
            🛒 Completar mi compra ({carritoCount})
          </button>
        )}
        <button
          onClick={() => navigate('/consumo/mis-pedidos')}
          style={{ padding: '12px 24px', borderRadius: 10, background: carritoCount > 0 ? 'transparent' : 'var(--tw-terra)', border: carritoCount > 0 ? '1px solid var(--tw-border)' : 'none', color: carritoCount > 0 ? 'var(--tw-text-muted)' : '#fff', fontWeight: carritoCount > 0 ? 600 : 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          📦 Ver mis pedidos
        </button>
        <button
          onClick={() => navigate('/')}
          style={{ padding: '12px 24px', borderRadius: 10, background: 'transparent', border: '1px solid var(--tw-border)', color: 'var(--tw-text-muted)', fontWeight: 600, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
        >
          ☕ Explorar catálogo
        </button>
      </div>

      {/* Catálogo — real desde Firestore */}
      {cargando ? (
        <>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 17, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 14 }}>Destacados del catálogo</div>
          <SkeletonCards />
        </>
      ) : (
        <>
          <CatalogSection titulo="Destacados del catálogo" productos={destacados} onVerTodos={() => navigate('/')} />
          <CatalogSection titulo="Nuevos lotes esta semana"  productos={nuevos} />
        </>
      )}
    </div>
  )
}

const ConsumoInicio: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoInicioContent />
  </ConsumoLayout>
)

export default ConsumoInicio

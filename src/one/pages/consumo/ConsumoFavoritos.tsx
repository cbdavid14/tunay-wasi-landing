import React from 'react'
import { navigate } from '@/router'
import { ConsumoLayout } from './_shared/ConsumoLayout'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const ConsumoFavoritosContent: React.FC = () => (
  <div style={{ maxWidth: 600 }}>
    <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 6 }}>
      Mis Favoritos
    </h2>
    <div style={{ textAlign: 'center', padding: '56px 24px', background: 'var(--tw-card)', borderRadius: 14, border: '1px solid var(--tw-border)' }}>
      <div style={{ fontSize: 48, marginBottom: 16 }}>❤️</div>
      <div style={{ fontSize: 13, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', maxWidth: 320, margin: '0 auto' }}>
        Guarda tus cafés preferidos desde el catálogo para encontrarlos fácilmente.
      </div>
      <button
        onClick={() => navigate('/')}
        style={{ marginTop: 24, padding: '12px 24px', borderRadius: 10, background: 'var(--tw-terra)', border: 'none', color: '#fff', fontWeight: 700, fontSize: 14, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}
      >
        ☕ Explorar catálogo
      </button>
    </div>
  </div>
)

const ConsumoFavoritos: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <ConsumoLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <ConsumoFavoritosContent />
  </ConsumoLayout>
)

export default ConsumoFavoritos

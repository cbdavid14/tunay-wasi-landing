// Mientras las compras no abren, en vez del botón de compra se invita a la lista.
import React from 'react'
import { BotonIngreso } from '../../publicas/Marco'

export const AvisarCompra: React.FC<{ rol?: 'buyer_b2c' | 'buyer_b2b' }> = ({ rol = 'buyer_b2c' }) => (
  <div>
    <BotonIngreso rol={rol} className="" style={{ width: '100%', minHeight: 46, padding: '12px 16px', borderRadius: 10, border: 'none', background: '#b85c3a', color: '#fff', fontSize: 14, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>Avísame cuando pueda comprar</BotonIngreso>
    <p style={{ margin: '8px 0 0', fontSize: 12, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>Abriremos las compras pronto. Mientras tanto, conoce el café y la finca.</p>
  </div>
)

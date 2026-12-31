// Tipo de café del lote: el grano verde va en verde; el tostado o molido, en terracota (igual que en el catálogo).
import React from 'react'
import type { ProductoONE } from '../../../types'
import { esVerde } from '../../negocio/_shared/resumenNegocio'
import { miniatura } from '../../../imagenes'

const esMolido = (p: ProductoONE) => p.presentacion === 'tostado_molido' || !!p.tipoCafe?.includes('molido')
/** Los lotes antiguos guardan el molido en `presentacion` y no en `tipoCafe`. */
const nombreTipoCafe = (p: ProductoONE) =>
  esVerde(p) ? 'Café verde' : esMolido(p) ? 'Tostado molido' : p.tipoCafe === 'tostado_grano' || p.presentacion === 'tostado_grano' ? 'Tostado en grano' : 'Tostado'

/** Clase que pone en verde los precios y botones de un lote de café verde (portales.css). */
export const claseTipo = (p: ProductoONE) => esVerde(p) ? 'po-verde' : ''

export const TipoCafe: React.FC<{ producto: ProductoONE }> = ({ producto: p }) => (
  <span style={{
    display: 'inline-flex', alignItems: 'center', padding: '3px 9px', borderRadius: 10, fontSize: 10, fontWeight: 700, whiteSpace: 'nowrap',
    ...(esVerde(p) ? { background: '#1f3028', color: '#a8c8a3' } : { background: '#533b22', color: '#f0b79f' }),
  }}>{esVerde(p) ? '🌿' : esMolido(p) ? '🫘' : '☕'} {nombreTipoCafe(p)}</span>
)

/** Foto del lote; si no tiene, un ícono según el tipo. */
export const FotoLote: React.FC<{ producto: ProductoONE; lado: number; radio: number }> = ({ producto: p, lado, radio }) => {
  const [rota, setRota] = React.useState(false)
  const foto = !rota && miniatura(p.fotos?.[0] || p.foto, lado)
  return (
    <div style={{
      width: lado, height: lado, borderRadius: radio, flexShrink: 0, overflow: 'hidden', boxSizing: 'border-box',
      background: esVerde(p) ? 'rgba(143,175,138,.28)' : 'rgba(201,110,75,.08)', border: '1px solid var(--tw-border)',
      display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: lado * 0.4,
      filter: (p.status === 'agotado' || p.status === 'pausado') ? 'grayscale(.5)' : undefined,
    }}>{foto ? <img src={foto} alt="" loading="lazy" onError={() => setRota(true)} style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : esVerde(p) ? '🌿' : '☕'}</div>
  )
}

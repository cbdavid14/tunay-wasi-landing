import React from 'react'
import { navigate } from '@/router'
import type { CotizacionONE, ProductoONE } from '../../../types'
import { soles } from '../../../negociacion'
import { kgLibres } from '../_shared/resumenNegocio'
import { RUTA_OFERTAS_NEGOCIO, rutaOferta, rutaOfertarLote } from '../_shared/rutas'
import { caficultorTxt, Dato, procesoTxt, Sellos } from './piezas'

const NuevaNegociacion: React.FC<{
  lotes: ProductoONE[]
  abiertaDe: (productoId: string) => CotizacionONE | undefined
  onFicha: (p: ProductoONE) => void
}> = ({ lotes, abiertaDe, onFicha }) => (
  <>
    <button type="button" className="nx-back" onClick={() => navigate(RUTA_OFERTAS_NEGOCIO)}>← Negociaciones</button>
    <div className="nx-head"><div><h2>Elige un lote para negociar</h2><p>Lotes de café verde con precio negociable.</p></div></div>
    {!lotes.length ? (
      <div className="nx-vacio">Por ahora no hay lotes con precio negociable.<br /><button type="button" className="nx-btn" onClick={() => navigate('/')}>Ver catálogo</button></div>
    ) : (
      <div className="nx-lotes">
        {lotes.map(p => {
          const abierta = abiertaDe(p.id)
          return (
            <div key={p.id} className="nx-card">
              <div className="nx-lote">{p.nombre}</div>
              <div className="nx-s">{caficultorTxt(p.caficultorNombre, p)}</div>
              <Sellos p={p} />
              <Dato k="Proceso">{[procesoTxt(p), p.altitudMsnm ? `${p.altitudMsnm.toLocaleString('en-US')} msnm` : ''].filter(Boolean).join(' · ')}</Dato>
              {!!p.notasSabor?.length && <Dato k="Notas de taza">{p.notasSabor.join(', ')}</Dato>}
              <Dato k="Disponible">{kgLibres(p)} kg</Dato>
              <div className="pie nx-fila"><span className="nx-s">Precio de lista</span><b className="nx-num" style={{ fontSize: 17, color: 'var(--tw-terra)' }}>{soles(p.precioBaseKgCents)}/kg</b></div>
              <div className="nx-dos">
                <button type="button" className="nx-btn" onClick={() => onFicha(p)}>Ver ficha</button>
                {abierta
                  ? <button type="button" className="nx-btn" onClick={() => navigate(rutaOferta(abierta.id))}>Ver negociación</button>
                  : <button type="button" className="nx-btn pri" onClick={() => navigate(rutaOfertarLote(p.id))}>Negociar</button>}
              </div>
            </div>
          )
        })}
      </div>
    )}
  </>
)

export default NuevaNegociacion

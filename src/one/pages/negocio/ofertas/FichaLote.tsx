import React from 'react'
import type { Muestra, ProductoONE } from '../../../types'
import { soles } from '../../../negociacion'
import { activaDelLote, configMuestra, etiquetaMuestra, pesoTxt } from '../../../muestras'
import { kgLibres } from '../_shared/resumenNegocio'
import { EvidenciasNegocio } from '../../../components/EvidenciasLote'
import { useFeatures } from '../../../features'
import { rutaMuestra, rutaNuevaMuestra } from '../_shared/rutas'
import { Capa, caficultorTxt, Dato, procesoTxt, Sellos } from './piezas'

/**
 * Ficha del lote: panel lateral sobre la negociación, no cambia de página ni borra lo escrito.
 * CAL-02 / INV-04: puntaje, humedad y rendimiento solo se muestran a empresas aprobadas y si un documento verificado los confirma.
 */
const FichaLote: React.FC<{
  p: ProductoONE
  aprobada: boolean
  precio?: { label: string; cents: number }
  muestras: Muestra[]
  pie: React.ReactNode
  onCerrar: () => void
}> = ({ p, aprobada, precio, muestras, pie, onCerrar }) => {
  const features = useFeatures()
  const config = configMuestra(p)
  const activa = activaDelLote(muestras, p.id)
  const foto = p.fotos?.[0] || p.foto
  return (
    <Capa titulo={`Ficha del lote ${p.nombre}`} lado onCerrar={onCerrar}>
      <div className="nx-ficha-c">
        <div className="nx-foto">
          {foto ? <img src={foto} alt="" /> : <span aria-hidden="true">🌿</span>}
          <button type="button" className="nx-x" aria-label="Cerrar ficha" onClick={onCerrar}>✕</button>
        </div>
        <div className="nx-lote">{p.nombre}</div>
        <div className="nx-s">{caficultorTxt(p.caficultorNombre, p)}</div>
        {!aprobada ? null : <Sellos p={p} />}
        <div className="nx-ficha-p">
          <div><span>Precio de lista</span><b>{soles(p.precioBaseKgCents)}/kg</b></div>
          {precio && <div className="fuerte"><span>{precio.label}</span><b>{soles(precio.cents)}/kg</b></div>}
          <div><span>Disponible</span><b>{kgLibres(p)} kg</b></div>
        </div>
        {!!p.notasSabor?.length && <><h4>Notas de taza</h4><div className="nx-taza">{p.notasSabor.map(n => <span key={n}>{n}</span>)}</div></>}
        <h4>Evidencias del lote</h4>
        {aprobada ? <EvidenciasNegocio producto={p} sinTitulo /> : <p className="nx-falta">Las verás cuando aprobemos tu empresa.</p>}
        <h4>Origen y proceso</h4>
        {p.variedad && <Dato k="Variedad">{p.variedad}</Dato>}
        {p.proceso && <Dato k="Proceso">{procesoTxt(p)}</Dato>}
        {!!p.altitudMsnm && <Dato k="Altitud">{p.altitudMsnm.toLocaleString('en-US')} msnm</Dato>}
        {p.cosecha && <Dato k="Cosecha">{p.cosecha}</Dato>}
        {p.descripcion && <p className="nx-s">{p.descripcion}</p>}
        <h4>Muestra</h4>
        <p className="nx-s">
          {activa ? <>Ya tienes una muestra de este lote: {etiquetaMuestra(activa, 'neg').label.toLowerCase()}. <a className="nx-link" href={rutaMuestra(activa.id)}>Ver mi muestra</a></>
            : config && config.stock > 0 ? <>
              Muestra de {pesoTxt(config.pesoGramos)} · {config.costoCents ? soles(config.costoCents) : 'Gratis'}. El envío se paga aparte.
              {aprobada && features.muestras && <> <a className="nx-link" href={rutaNuevaMuestra(p.id)}>Solicitar muestra</a></>}
            </>
            : config ? 'No quedan muestras de este lote.' : 'El caficultor no ofrece muestras de este lote.'}
        </p>
      </div>
      <div className="nx-ficha-pie">{pie}</div>
    </Capa>
  )
}

export default FichaLote

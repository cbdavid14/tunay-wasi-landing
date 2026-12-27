import React from 'react'
import type { ProductoONE } from '../../../types'
import { soles } from '../../../negociacion'
import { kgLibres } from '../_shared/resumenNegocio'
import { Capa, caficultorTxt, Dato, evidenciaDe, procesoTxt, Sellos } from './piezas'

/** Campos que el formulario de lotes guarda y el tipo ProductoONE aún no declara. */
type DatosTecnicos = { humedad?: number | null; rendimiento?: number | null; criba?: string | null; muestras?: { on?: boolean; stock?: number } | null }

/**
 * Ficha del lote: panel lateral sobre la negociación, no cambia de página ni borra lo escrito.
 * CAL-02 / INV-04: puntaje SCA, humedad y rendimiento solo se ven aquí, para empresas aprobadas y con evidencia N2 o N3.
 */
const FichaLote: React.FC<{
  p: ProductoONE
  aprobada: boolean
  precio?: { label: string; cents: number }
  pie: React.ReactNode
  onCerrar: () => void
}> = ({ p, aprobada, precio, pie, onCerrar }) => {
  const t = p as ProductoONE & DatosTecnicos
  const ev = evidenciaDe(p)
  const foto = p.fotos?.[0] || p.foto
  const tecnica = [
    ['Puntaje SCA', p.puntajeReferencial && `${p.puntajeReferencial.toFixed(1)} pts`],
    ['Humedad', t.humedad && `${t.humedad} %`],
    ['Rendimiento físico', t.rendimiento && `${t.rendimiento} %`],
    ['Malla', t.criba],
  ].filter((x): x is [string, string] => !!x[1])
  return (
    <Capa titulo={`Ficha del lote ${p.nombre}`} lado onCerrar={onCerrar}>
      <div className="nx-ficha-c">
        <div className="nx-foto">
          {foto ? <img src={foto} alt="" /> : <span aria-hidden="true">🌿</span>}
          <button type="button" className="nx-x" aria-label="Cerrar ficha" onClick={onCerrar}>✕</button>
        </div>
        <div className="nx-lote">{p.nombre}</div>
        <div className="nx-s">{caficultorTxt(p.caficultorNombre, p)}</div>
        <Sellos p={p} />
        <div className="nx-ficha-p">
          <div><span>Precio de lista</span><b>{soles(p.precioBaseKgCents)}/kg</b></div>
          {precio && <div className="fuerte"><span>{precio.label}</span><b>{soles(precio.cents)}/kg</b></div>}
          <div><span>Disponible</span><b>{kgLibres(p)} kg</b></div>
        </div>
        {!!p.notasSabor?.length && <><h4>Notas de taza</h4><div className="nx-taza">{p.notasSabor.map(n => <span key={n}>{n}</span>)}</div></>}
        <h4>Ficha técnica</h4>
        {!aprobada ? <p className="nx-falta">Los datos técnicos se muestran cuando aprobemos tu empresa.</p>
          : ev.verificada && tecnica.length ? <>
            {tecnica.map(([k, v]) => <Dato key={k} k={k}>{v}</Dato>)}
            <p className="nx-s">{ev.nivel === 'N3' ? 'TunayWasi verificó que el informe lo emitió un catador o laboratorio acreditado.' : 'TunayWasi verificó que el documento del análisis es auténtico.'}</p>
          </> : <p className="nx-falta">Este lote no tiene un análisis verificado, por eso no mostramos puntaje, humedad ni rendimiento. Puedes pedirle el informe al caficultor en tu oferta.</p>}
        <h4>Origen y proceso</h4>
        {p.variedad && <Dato k="Variedad">{p.variedad}</Dato>}
        {p.proceso && <Dato k="Proceso">{procesoTxt(p)}</Dato>}
        {!!p.altitudMsnm && <Dato k="Altitud">{p.altitudMsnm.toLocaleString('en-US')} msnm</Dato>}
        {p.cosecha && <Dato k="Cosecha">{p.cosecha}</Dato>}
        {p.descripcion && <p className="nx-s">{p.descripcion}</p>}
        <h4>Muestra</h4>
        <p className="nx-s">
          {t.muestras?.on && (t.muestras.stock ?? 0) > 0
            ? <>El caficultor ofrece muestras de este lote. <a className="nx-link" href={`/?detalle=${encodeURIComponent(p.id)}`} target="_blank" rel="noopener noreferrer">Pedirla en otra pestaña ↗</a></>
            : 'El caficultor no ofrece muestras de este lote.'}
        </p>
      </div>
      <div className="nx-ficha-pie">{pie}</div>
    </Capa>
  )
}

export default FichaLote

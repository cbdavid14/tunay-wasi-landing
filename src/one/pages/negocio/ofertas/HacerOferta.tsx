import React from 'react'
import { navigate } from '@/router'
import type { LogisticaCaficultorONE, Muestra, ProductoONE, UsuarioONE } from '../../../types'
import { contraListaTxt, errorOferta, HORAS_PAGO, HORAS_RESPUESTA, MAX_RONDAS, soles, type Condiciones } from '../../../negociacion'
import { kgLibres, kgMinimo } from '../_shared/resumenNegocio'
import { codigoMuestra, etiquetaMuestra, FALTA_CATA } from '../../../muestras'
import { RUTA_NUEVA_OFERTA, rutaMuestra } from '../_shared/rutas'
import { CampoEnvio, CampoKg, CampoMensaje, CampoPago, CampoPrecio, useFormOferta } from './CamposOferta'
import { caficultorTxt, Desglose } from './piezas'

const VOLUMENES = [30, 60, 90]

const HacerOferta: React.FC<{
  lote: ProductoONE
  usuario: UsuarioONE | null
  log: LogisticaCaficultorONE | null | undefined
  aprobada: boolean
  kgInicial?: number
  enviando: boolean
  /** MUE-08: muestra activa del lote que aún no se cata. */
  porCatar?: Muestra
  onFicha: () => void
  onEnviar: (o: Condiciones) => void
}> = ({ lote, usuario, log, aprobada, kgInicial, enviando, porCatar, onFicha, onEnviar }) => {
  const lista = lote.precioBaseKgCents
  const disponible = kgLibres(lote)
  const minimo = kgMinimo(lote) ?? 1
  const f = useFormOferta({ usuario, log, listaCents: lista, kgInicial: kgInicial ?? Math.max(minimo, Math.min(30, disponible)) })
  const error = errorOferta(f.oferta, { listaCents: lista, disponibleKg: disponible, minimoKg: minimo })
  return (
    <>
      <div className="nx-fila">
        <button type="button" className="nx-back" onClick={() => navigate(`/?detalle=${encodeURIComponent(lote.id)}`)}>← Volver al lote en el catálogo</button>
        <button type="button" className="nx-back" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>Elegir otro lote</button>
      </div>
      <div className="nx-head"><div>
        <h2>Hacer oferta</h2>
        <p>{lote.nombre} · {caficultorTxt(lote.caficultorNombre, lote)}</p>
        <button type="button" className="nx-link" onClick={onFicha}>Ver ficha del lote</button>
      </div></div>
      {porCatar ? (
        <div className="nx-aviso">
          <b>Primero cata tu muestra</b>
          <div className="nx-s">{FALTA_CATA} Tu muestra {codigoMuestra(porCatar.id)} está en estado «{etiquetaMuestra(porCatar, 'neg').label}».</div>
          <div className="nx-acc"><button type="button" className="nx-btn pri" onClick={() => navigate(rutaMuestra(porCatar.id))}>Ver mi muestra</button></div>
        </div>
      ) : <div className="nx-2">
        <div>
          <div className="nx-card">
            <h3>1. Cantidad a negociar</h3>
            <div className="nx-vols">
              {VOLUMENES.map(k => {
                const on = f.oferta.kgSolicitados === k
                return (
                  <button key={k} type="button" className={`nx-op${on ? ' on' : ''}`} aria-pressed={on} disabled={k > disponible || k < minimo} onClick={() => f.set({ kg: String(k) })}>
                    {k} kg<small>{k > disponible ? 'Sin stock suficiente' : k < minimo ? `Mínimo ${minimo} kg` : `Lista ${soles(k * lista)}`}</small>
                  </button>
                )
              })}
            </div>
            <CampoKg f={f} />
            <p className="nx-s">Disponible: {disponible} kg · mínimo {minimo} kg</p>
          </div>
          <div className="nx-card"><h3>2. Tu precio</h3><CampoPrecio f={f} /></div>
          <div className="nx-card"><h3>3. Envío</h3><CampoEnvio f={f} /></div>
          <div className="nx-card"><h3>4. Pago</h3><CampoPago f={f} /><p className="nx-s">Pagas en un máximo de {HORAS_PAGO} h desde el acuerdo.</p></div>
          <div className="nx-card"><CampoMensaje f={f} /></div>
        </div>
        <div className="nx-card nx-pega">
          <h3>Resumen de tu oferta</h3>
          <Desglose r={f.oferta} />
          <div className={`nx-s${error ? ' nx-rojo' : ''}`} role="status">{error || contraListaTxt(f.oferta.precioOfertadoCents, lista)}</div>
          {!aprobada && <div className="nx-s nx-rojo">Podrás enviar ofertas cuando aprobemos tu empresa.</div>}
          <button type="button" className="nx-btn pri full" disabled={!!error || !aprobada || enviando || log === undefined} onClick={() => onEnviar(f.oferta)}>
            {enviando ? 'Enviando…' : 'Enviar oferta'}
          </button>
          <p className="nx-s" style={{ marginTop: 12 }}>
            Inicia la ronda 1 de {MAX_RONDAS}. El caficultor tiene {HORAS_RESPUESTA} h para responder. Si acepta, el trato te obliga con estas condiciones y se crea el pedido. Si no responde, la oferta expira y no debes nada.
          </p>
        </div>
      </div>}
    </>
  )
}

export default HacerOferta

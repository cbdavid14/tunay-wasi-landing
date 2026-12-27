import React from 'react'
import type { CotizacionONE, LogisticaCaficultorONE, ProductoONE, UsuarioONE } from '../../../types'
import { contraListaTxt, errorOferta, HORAS_PAGO, MAX_RONDAS, soles, ultimaRonda, type Condiciones } from '../../../negociacion'
import { kgLibres, kgMinimo } from '../_shared/resumenNegocio'
import { CampoEnvio, CampoKg, CampoMensaje, CampoPago, CampoPrecio, useFormOferta } from './CamposOferta'
import { Capa, CondicionesTrato, Desglose, loteTxt } from './piezas'

export type Accion = 'aceptar' | 'rechazar' | 'contraofertar'

interface Props {
  c: CotizacionONE
  lote?: ProductoONE
  usuario: UsuarioONE | null
  log: LogisticaCaficultorONE | null | undefined
  accion: Accion
  enviando: boolean
  onCerrar: () => void
  onFicha?: () => void
  onConfirmar: (o?: Condiciones) => void
}

const Contraoferta: React.FC<Props> = ({ c, lote, usuario, log, enviando, onCerrar, onFicha, onConfirmar }) => {
  const previa = ultimaRonda(c)
  const lista = c.precioListaCents ?? lote?.precioBaseKgCents ?? 0
  const f = useFormOferta({ usuario, log, listaCents: lista, previa })
  const error = errorOferta(f.oferta, { listaCents: lista, disponibleKg: lote ? kgLibres(lote) : null, minimoKg: (lote && kgMinimo(lote)) ?? 1 }, previa)
  const ronda = c.rondas.length + 1
  return (
    <>
      <h3>Tu contraoferta</h3>
      <p className="nx-s">
        Ronda {ronda} de {MAX_RONDAS} · {c.caficultorNombre} pide {soles(previa.precioOfertadoCents)}/kg por {previa.kgSolicitados} kg.
        {ronda === MAX_RONDAS && ' Es la última: después solo podrá aceptar o rechazar.'}
      </p>
      {onFicha && <button type="button" className="nx-link" onClick={onFicha}>Ver ficha del lote</button>}
      <div className="nx-2c"><CampoPrecio f={f} /><CampoKg f={f} /></div>
      <CampoEnvio f={f} />
      <CampoPago f={f} />
      <CampoMensaje f={f} />
      <Desglose r={f.oferta} />
      <div className={`nx-s${error ? ' nx-rojo' : ''}`} role="status">{error || contraListaTxt(f.oferta.precioOfertadoCents, lista)}</div>
      <div className="nx-acc">
        <button type="button" className="nx-btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="nx-btn pri" disabled={!!error || enviando || log === undefined} onClick={() => onConfirmar(f.oferta)}>{enviando ? 'Enviando…' : 'Enviar contraoferta'}</button>
      </div>
    </>
  )
}

const DialogoOferta: React.FC<Props> = props => {
  const { c, lote, accion, enviando, onCerrar, onFicha, onConfirmar } = props
  const r = ultimaRonda(c)
  return (
    <Capa titulo="Responder oferta" onCerrar={onCerrar}>
      {accion === 'contraofertar' ? <Contraoferta {...props} /> : accion === 'aceptar' ? (
        <>
          <h3>¿Aceptar estas condiciones?</h3>
          <p className="nx-s">{c.productoNombre} · {c.caficultorNombre}</p>
          {onFicha && <button type="button" className="nx-link" onClick={onFicha}>Ver ficha del lote</button>}
          <CondicionesTrato r={r} lote={loteTxt(c, lote)} />
          <div style={{ height: 12 }} />
          <Desglose r={r} />
          <p className="nx-s">Se crea el pedido con estas condiciones y ya no se pueden cambiar. Tienes {HORAS_PAGO} h para pagarlo.</p>
          <div className="nx-acc">
            <button type="button" className="nx-btn" onClick={onCerrar}>Cancelar</button>
            <button type="button" className="nx-btn pri" disabled={enviando} onClick={() => onConfirmar()}>{enviando ? 'Aceptando…' : 'Aceptar condiciones'}</button>
          </div>
        </>
      ) : (
        <>
          <h3>¿Rechazar esta oferta?</h3>
          <p className="nx-s">La negociación con {c.caficultorNombre} se cierra sin compra y no se puede reabrir.</p>
          <div className="nx-acc">
            <button type="button" className="nx-btn" onClick={onCerrar}>Volver</button>
            <button type="button" className="nx-btn no" disabled={enviando} onClick={() => onConfirmar()}>{enviando ? 'Rechazando…' : 'Rechazar oferta'}</button>
          </div>
        </>
      )}
    </Capa>
  )
}

export default DialogoOferta

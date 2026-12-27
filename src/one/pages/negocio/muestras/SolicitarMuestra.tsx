// Solicitar la muestra de un lote: Envío → Pago (MUE-04). Aquí no se cobra nada.
import React, { useState } from 'react'
import { navigate } from '@/router'
import type { EnvioRonda, LogisticaCaficultorONE, MetodoPagoTrato, Muestra, ProductoONE, UsuarioONE } from '../../../types'
import { activaDelLote, configMuestra, entregaCompleta, envioMuestra, errorSolicitud, HORAS_RESPUESTA_MUESTRA, llega, pesoTxt } from '../../../muestras'
import { agenciasDe, costoTxt, entregaTxt, soles, type Entrega } from '../../../negociacion'
import { direccionesDe, Opcion, SelectorMetodo } from '../ofertas/CamposOferta'
import { caficultorTxt, Dato } from '../ofertas/piezas'
import { RUTA_MUESTRAS_NEGOCIO, rutaMuestra } from '../_shared/rutas'
import { precioTxt } from './piezas'

export interface Solicitud { envio: EnvioRonda; metodoPago: MetodoPagoTrato; nota: string }

const SolicitarMuestra: React.FC<{
  lote: ProductoONE
  muestras: Muestra[]
  usuario: UsuarioONE | null
  usuarioId: string
  /** undefined mientras carga */
  log: LogisticaCaficultorONE | null | undefined
  enviando: boolean
  onEnviar: (s: Solicitud) => void
}> = ({ lote, muestras, usuario, usuarioId, log, enviando, onEnviar }) => {
  const direcciones = direccionesDe(usuario)
  const agencias = agenciasDe(log)
  const [elegida, setElegida] = useState<Entrega | null>(null)
  const [otra, setOtra] = useState(false)
  const [metodo, setMetodo] = useState<MetodoPagoTrato>('transferencia')
  const [nota, setNota] = useState('')
  const [paso, setPaso] = useState<1 | 2>(1)

  const config = configMuestra(lote)
  const error = errorSolicitud(lote, muestras, usuarioId)
  const cabecera = <>
    <button type="button" className="nx-back" onClick={() => navigate(`/?detalle=${encodeURIComponent(lote.id)}`)}>← Volver al lote</button>
    <div className="nx-head"><div><h2>Solicitar muestra</h2><p>{lote.nombre} · {caficultorTxt(lote.caficultorNombre, lote)}</p></div></div>
  </>
  if (error || !config) {
    const ya = activaDelLote(muestras, lote.id)
    return <>{cabecera}<div className="nx-vacio">{error}<br />
      <button type="button" className="nx-btn pri" onClick={() => navigate(ya ? rutaMuestra(ya.id) : RUTA_MUESTRAS_NEGOCIO)}>{ya ? 'Ver mi muestra' : 'Ver mis muestras'}</button>
    </div></>
  }
  if (log === undefined) return <>{cabecera}<div className="nx-vacio" role="status">Cargando las opciones de envío del caficultor…</div></>

  const aAgencia = llega(log, 'agencia') && agencias.length > 0
  const aDomicilio = llega(log, 'domicilio')
  if (!aAgencia && !aDomicilio) {
    return <>{cabecera}<div className="nx-vacio">El caficultor aún no publicó su tarifa de envío, así que no se puede pedir esta muestra.<br />
      <button type="button" className="nx-btn" onClick={() => navigate(RUTA_MUESTRAS_NEGOCIO)}>Ver mis muestras</button></div></>
  }
  const entrega: Entrega = elegida ?? (aAgencia
    ? { modo: 'agencia', agenciaId: agencias[0].id, agenciaNombre: agencias[0].nombre }
    : { modo: 'domicilio', direccion: direcciones[0] ?? '' })
  const costo = envioMuestra(log, entrega.modo)
  const envio: EnvioRonda = {
    modo: entrega.modo,
    ...(entrega.modo === 'agencia' ? { agenciaId: entrega.agenciaId ?? '', agenciaNombre: entrega.agenciaNombre ?? '' } : { direccion: entrega.direccion?.trim() ?? '' }),
    costoCents: costo.costoCents, estado: costo.estado,
  }
  const lista = entregaCompleta(entrega)
  const precioDe = (modo: 'agencia' | 'domicilio') => costoTxt(envioMuestra(log, modo))
  const escribir = otra || !direcciones.length

  return (
    <>
      {cabecera}
      <ol className="nx-pasos">
        {['Envío', 'Pago'].map((x, i) => <li key={x} className={i + 1 < paso ? 'ok' : i + 1 === paso ? 'on' : ''} aria-current={i + 1 === paso ? 'step' : undefined}>{i + 1 < paso ? '✓' : `${i + 1}.`} {x}</li>)}
      </ol>
      <div className="mu-2c">
        {paso === 1 ? (
          <div className="nx-card">
            <h3>¿Cómo quieres recibirla?</h3>
            {agencias.map(a => (
              <div key={a.id} className={`nx-env${entrega.modo === 'agencia' && entrega.agenciaId === a.id ? ' on' : ''}`}>
                <Opcion on={entrega.modo === 'agencia' && entrega.agenciaId === a.id} ico="📦" t={`Agencia ${a.nombre}`} der={aAgencia ? precioDe('agencia') : 'No disponible'} disabled={!aAgencia}
                  onClick={() => setElegida({ modo: 'agencia', agenciaId: a.id, agenciaNombre: a.nombre })} />
              </div>
            ))}
            {direcciones.map(d => {
              const on = entrega.modo === 'domicilio' && !otra && entrega.direccion === d
              return (
                <div key={d} className={`nx-env${on ? ' on' : ''}`}>
                  <Opcion on={on} ico="🚚" t={d} der={aDomicilio ? precioDe('domicilio') : 'No llega'} disabled={!aDomicilio}
                    onClick={() => { setOtra(false); setElegida({ modo: 'domicilio', direccion: d }) }} />
                </div>
              )
            })}
            <div className={`nx-env${entrega.modo === 'domicilio' && escribir ? ' on' : ''}`}>
              <Opcion on={entrega.modo === 'domicilio' && escribir} ico="🚚" t={direcciones.length ? 'Otra dirección' : 'Entrega a domicilio'} der={aDomicilio ? precioDe('domicilio') : 'No llega'} disabled={!aDomicilio}
                onClick={() => { setOtra(true); setElegida({ modo: 'domicilio', direccion: '' }) }} />
              {entrega.modo === 'domicilio' && escribir && (
                <div className="nx-sub">
                  <input className="nx-sel" style={{ marginTop: 0 }} aria-label="Dirección de entrega" maxLength={200} placeholder="Calle y número, distrito, provincia"
                    value={entrega.direccion ?? ''} onChange={e => setElegida({ modo: 'domicilio', direccion: e.target.value })} />
                </div>
              )}
            </div>
            <label className="nx-campo" style={{ marginTop: 14 }}>Mensaje al caficultor (opcional)
              <textarea className="nx-area" maxLength={300} value={nota} onChange={e => setNota(e.target.value)} />
            </label>
          </div>
        ) : (
          <div className="nx-card">
            <h3>¿Cómo quieres pagar?</h3>
            <SelectorMetodo valor={metodo} onCambio={setMetodo} />
            <p className="nx-s" style={{ marginTop: 10 }}>Podrás cambiarlo al momento de pagar.</p>
          </div>
        )}
        <div className="nx-card">
          <h3>Resumen</h3>
          <Dato k={`Muestra de ${pesoTxt(config.pesoGramos)}`}>{precioTxt(config.costoCents)}</Dato>
          {paso === 2 && <Dato k="Entrega">{entregaTxt(entrega)}</Dato>}
          <Dato k="Envío">{costoTxt(envio)}</Dato>
          <Dato k="Total" clase="tot">{soles(config.costoCents + envio.costoCents)}</Dato>
          {paso === 1
            ? <button type="button" className="nx-btn pri full" disabled={!lista} onClick={() => { setPaso(2); window.scrollTo({ top: 0 }) }}>{lista ? 'Continuar' : 'Escribe la dirección'}</button>
            : <>
              <button type="button" className="nx-btn pri full" disabled={enviando || !lista} onClick={() => onEnviar({ envio, metodoPago: metodo, nota })}>{enviando ? 'Enviando…' : 'Enviar solicitud'}</button>
              <button type="button" className="nx-btn full" disabled={enviando} onClick={() => setPaso(1)}>Volver a envío</button>
            </>}
          <p className="nx-s" style={{ marginTop: 12 }}>Todavía no pagas nada. Te cobramos solo si el caficultor acepta. Responde en un máximo de {HORAS_RESPUESTA_MUESTRA} h.</p>
        </div>
      </div>
    </>
  )
}

export default SolicitarMuestra

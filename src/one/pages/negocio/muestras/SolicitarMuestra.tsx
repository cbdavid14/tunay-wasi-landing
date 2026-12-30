// Solicitar la muestra de un lote: Envío → Pago (MUE-04). Aquí no se cobra nada.
import { useMediosPago } from '../../../mediosPago'
import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import type { EnvioRonda, LogisticaCaficultorONE, MetodoPagoTrato, Muestra, ProductoONE, UsuarioONE } from '../../../types'
import { activaDelLote, configMuestra, entregaCompleta, envioMuestra, errorSolicitud, HORAS_RESPUESTA_MUESTRA, pesoTxt } from '../../../muestras'
import { agenciasDe, entregaTxt, soles, type Entrega } from '../../../negociacion'
import { direccionesDe, Opcion, SelectorMetodo } from '../ofertas/CamposOferta'
import { caficultorTxt, Dato } from '../ofertas/piezas'
import { RUTA_MUESTRAS_NEGOCIO, rutaMuestra } from '../_shared/rutas'
import { precioTxt } from './piezas'
import { DestinoEnvio, type DestinoEnvioONE } from '../../../components/DestinoEnvio'
import { cotizarFlete } from '../../../cotizarFlete'
import { aprox, PLAZO_ENTREGA, type CotizacionFlete, type EnvioCalculado, type ModoEnvio } from '../../../envio'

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
  const agencias = agenciasDe(log)
  const [elegida, setElegida] = useState<Entrega | null>(null)
  const [otra, setOtra] = useState(false)
  const [elegido, setMetodo] = useState<MetodoPagoTrato>()
  const metodo = useMediosPago('b2b').valido(elegido)
  const [nota, setNota] = useState('')
  const [paso, setPaso] = useState<1 | 2>(1)
  const [destino, setDestino] = useState<DestinoEnvioONE | undefined>()
  const [cot, setCot] = useState<CotizacionFlete | null | undefined>()   // undefined: consultando; null: no se pudo
  const [intento, setIntento] = useState(0)
  const ubigeo = destino?.ubigeo
  // Las direcciones guardadas de ese distrito: el precio a domicilio es solo para él
  const lugar = destino?.texto.split(', ').slice(0, 2).join(', ')
  const direcciones = direccionesDe(usuario).filter(d => !!lugar && d.includes(lugar))
  useEffect(() => {
    setCot(undefined)
    if (!ubigeo) return
    let vivo = true
    void cotizarFlete({ caficultorId: lote.caficultorId, destinoUbigeo: ubigeo, items: [{ productoId: lote.id, presentacion: 'muestra', qty: 1 }] })
      .then(c => { if (vivo) setCot(c) })
    return () => { vivo = false }
  }, [ubigeo, lote.id, lote.caficultorId, intento])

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

  if (!agencias.length) {
    return <>{cabecera}<div className="nx-vacio">El caficultor aún no configuró sus envíos, así que no se puede pedir esta muestra.<br />
      <button type="button" className="nx-btn" onClick={() => navigate(RUTA_MUESTRAS_NEGOCIO)}>Ver mis muestras</button></div></>
  }
  // Solo se puede pedir con el precio de la agencia o, si no lo tiene en línea, pagando al recoger
  const costoDe = (modo: ModoEnvio, agenciaId?: string) => envioMuestra(log, modo, config.pesoGramos, cot, agenciaId)
  const sirve = (e: EnvioCalculado) => !!cot && (e.estado === 'cotizado' || (e.estado === 'recoger' && !!e.referencialCents))
  const porAgencia = agencias.map(a => ({ ...a, e: costoDe('agencia', a.id) }))
    .sort((a, b) => Number(!sirve(a.e)) - Number(!sirve(b.e)) || Number(a.e.estado === 'recoger') - Number(b.e.estado === 'recoger') || a.e.costoCents - b.e.costoCents)
  const aDomicilio = sirve(costoDe('domicilio'))
  const falla = cot === null || (!!cot && (Object.values(cot.agencias).some(o => o.estado === 'sin_precio') || cot.domicilio?.estado === 'sin_precio'))
  const entrega: Entrega = elegida ?? { modo: 'agencia', agenciaId: porAgencia[0].id, agenciaNombre: porAgencia[0].nombre }
  const costo = costoDe(entrega.modo, entrega.agenciaId)
  const sede = entrega.modo === 'agencia' ? cot?.agencias[entrega.agenciaId ?? '']?.destino : undefined
  const calle = entrega.direccion?.trim() ?? ''
  const envio: EnvioRonda = {
    modo: entrega.modo,
    ...(entrega.modo === 'agencia'
      ? { agenciaId: entrega.agenciaId ?? '', agenciaNombre: entrega.agenciaNombre ?? '', destinoTexto: sede ? `${sede.nombre} (${sede.direccion})` : destino?.texto ?? '' }
      : { direccion: destino && lugar && !calle.includes(lugar) ? `${calle}, ${destino.texto}` : calle }),
    costoCents: costo.costoCents, estado: costo.estado === 'cotizado' ? 'tarifa' : 'recoger', cotizacionId: cot?.id ?? '',
  }
  const lista = !!destino && sirve(costo) && entregaCompleta(entrega)
  const costoTexto = (e: EnvioCalculado) => !sirve(e) ? (cot === undefined ? '…' : e.estado === 'no_disponible' ? 'No llega' : 'Sin precio')
    : e.estado === 'cotizado' ? soles(e.costoCents) : `${aprox(e.referencialCents!)}, al recoger`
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
            <DestinoEnvio destino={destino} onChange={d => { setDestino(d); setElegida(null); setOtra(false) }} titulo="¿A qué distrito la enviamos?" ayuda="Con tu distrito consultamos el precio del envío." />
            {destino && cot === undefined && <p className="nx-s" role="status">Consultando el precio del envío…</p>}
            {destino && falla && <p className="nx-s">No pudimos consultar todos los precios. <button type="button" className="nx-btn" onClick={() => setIntento(n => n + 1)}>Reintentar</button></p>}
            {destino && cot && <>
            {porAgencia.map(a => (
              <div key={a.id} className={`nx-env${entrega.modo === 'agencia' && entrega.agenciaId === a.id ? ' on' : ''}`}>
                <Opcion on={entrega.modo === 'agencia' && entrega.agenciaId === a.id} ico="📦" t={`Agencia ${a.nombre}`} sub={cot.agencias[a.id]?.destino ? `Recoges en ${cot.agencias[a.id].destino!.nombre}: ${cot.agencias[a.id].destino!.direccion}` : undefined} der={costoTexto(a.e)} disabled={!sirve(a.e)}
                  onClick={() => setElegida({ modo: 'agencia', agenciaId: a.id, agenciaNombre: a.nombre })} />
              </div>
            ))}
            {direcciones.map(d => {
              const on = entrega.modo === 'domicilio' && !otra && entrega.direccion === d
              return (
                <div key={d} className={`nx-env${on ? ' on' : ''}`}>
                  <Opcion on={on} ico="🚚" t={d} der={costoTexto(costoDe('domicilio'))} disabled={!aDomicilio}
                    onClick={() => { setOtra(false); setElegida({ modo: 'domicilio', direccion: d }) }} />
                </div>
              )
            })}
            <div className={`nx-env${entrega.modo === 'domicilio' && escribir ? ' on' : ''}`}>
              <Opcion on={entrega.modo === 'domicilio' && escribir} ico="🚚" t={direcciones.length ? 'Otra dirección' : 'Entrega a domicilio'} der={costoTexto(costoDe('domicilio'))} disabled={!aDomicilio}
                onClick={() => { setOtra(true); setElegida({ modo: 'domicilio', direccion: '' }) }} />
              {entrega.modo === 'domicilio' && escribir && (
                <div className="nx-sub">
                  <input className="nx-sel" style={{ marginTop: 0 }} aria-label="Dirección de entrega" maxLength={200} placeholder="Calle y número"
                    value={entrega.direccion ?? ''} onChange={e => setElegida({ modo: 'domicilio', direccion: e.target.value })} />
                </div>
              )}
            </div>
            <p className="nx-s">🕒 {PLAZO_ENTREGA}</p>
            </>}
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
          {paso === 2 && <Dato k="Entrega">{entregaTxt(envio)}</Dato>}
          <Dato k="Envío">{!destino ? 'Elige tu distrito' : costoTexto(costo)}</Dato>
          <Dato k="Total" clase="tot">{soles(config.costoCents + envio.costoCents)}</Dato>
          {paso === 1
            ? <button type="button" className="nx-btn pri full" disabled={!lista} onClick={() => { setPaso(2); window.scrollTo({ top: 0 }) }}>{lista ? 'Continuar' : !destino ? 'Elige tu distrito' : cot === undefined ? 'Consultando…' : !sirve(costo) ? 'Elige cómo recibirla' : 'Escribe la dirección'}</button>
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

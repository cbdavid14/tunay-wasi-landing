/**
 * Ofertas B2B que recibe el caficultor. Mockup: tunay-wasi-docs/static/mockups/screens/caficultor-ofertas.html
 * Ve las mismas condiciones que el negocio. La entrega y el método de pago los elige el negocio; el costo de
 * envío sale de su configuración y lo puede ajustar al contraofertar.
 */
import React, { useCallback, useEffect, useState } from 'react'
import { navigate } from '@/router'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { fetchCotizacionesCaficultor, fetchLogisticaCaficultor, fetchPedidosByCaficultor, responderCotizacion } from '../../service'
import { obtenerComisionPct } from '../../comision'
import { codigoMuestra, ofertasDe } from '../../muestras'
import { calcularComision } from '../../config'
import {
  cafeCents, contraListaTxt, entregaTxt, envioCents, envioTrato, errorOferta, estaAbierta, estaVencida, HORAS_URGENTE,
  horasRestantes, MAX_RONDAS, metodoTxt, PLAZOS_DESPACHO, ponerEnvio, soles, totalCents, ultimaRonda, type Condiciones,
} from '../../negociacion'
import type { CotizacionONE, EnvioRonda, LogisticaCaficultorONE, PedidoONE, ProductoONE } from '../../types'
import { kgLibres, kgMinimo } from '../negocio/_shared/resumenNegocio'
import { esSinPago, estadoPedido } from '../consumo/_shared/pedidoB2C'
import { OFERTAS_CSS } from '../negocio/ofertas/estilos'
import { Capa, CondicionesTrato, Dato, Desglose, loteTxt, pasaFiltro, TabsOfertas, vacioFiltro, type Filtro } from '../negocio/ofertas/piezas'

type Accion = 'aceptar' | 'rechazar' | 'contraofertar'
type Log = LogisticaCaficultorONE | null | undefined   // undefined mientras carga

const MAX_ENVIO_CENTS = 200000   // = maxDeliveryCents() en firestore.rules
const leToca = (c: CotizacionONE) => estaAbierta(c) && ultimaRonda(c).autorRol === 'buyer_b2b'
const empresa = (c: CotizacionONE) => c.negocioRazonSocial || c.negocioNombre

/** Lo que le queda al caficultor: café menos la parte del envío que asume y la comisión vigente. */
const Neto: React.FC<{ r: Condiciones; log: Log; pct: number }> = ({ r, log, pct }) => {
  if (!(r.kgSolicitados > 0) || !(r.precioOfertadoCents > 0)) return null
  const tarifa = r.envio && envioTrato(log, r.envio.modo, r.kgSolicitados, true)
  const sinTarifa = !tarifa || tarifa.estado === 'coordinar'
  const asume = tarifa && !sinTarifa ? Math.max(0, tarifa.costoCents - envioCents(r)) : 0
  const { comisionCents } = calcularComision(cafeCents(r) + envioCents(r), pct)
  const fleteAbierto = sinTarifa && !!r.envio
  return (
    <>
      {r.envio && (
        <Dato k="Envío que asumes">
          {asume ? soles(asume) : !fleteAbierto ? 'Nada, lo paga el negocio'
            : r.envio.ajustado ? (envioCents(r) ? `Lo que pase de ${soles(envioCents(r))}` : 'Todo el flete') : 'Por coordinar con el negocio'}
        </Dato>
      )}
      {comisionCents > 0 && <Dato k={`Comisión TunayWasi (${pct} %)`}>{soles(comisionCents)}</Dato>}
      <Dato k={fleteAbierto && r.envio?.ajustado ? 'Te queda por kg, antes del flete' : 'Te queda por kg'}>
        {soles(Math.round((cafeCents(r) - asume - comisionCents) / r.kgSolicitados))}
      </Dato>
    </>
  )
}

function textoPedido(p: PedidoONE, r: Condiciones): string {
  if (p.cancelado) return 'El pedido se canceló, no lo despaches.'
  if (p.logisticaStatus === 'en_agencia') return 'El negocio confirmará cuando lo reciba.'
  if (p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok') return 'El negocio confirmó la recepción.'
  if (p.logisticaStatus === 'en_disputa') return 'El negocio reportó un problema. Revísalo en el pedido.'
  if (p.pagoStatus === 'verificado') return `Ya puedes preparar el envío. Despacho acordado: ${r.plazoEntrega.toLowerCase()}.`
  if (!esSinPago(p)) return 'Todavía no despaches: estamos verificando el pago.'
  const h = horasRestantes(p.expiraAt ?? p.expiresAt)
  return h === 0 ? 'Todavía no despaches: venció el plazo del negocio para pagar.' : `Todavía no despaches: el negocio tiene ${h ?? 72} h para pagarlo.`
}

const Tarjeta: React.FC<{
  c: CotizacionONE; lote?: ProductoONE; pedido?: PedidoONE; log: Log; pct: number; onAccion: (a: Accion) => void
}> = ({ c, lote, pedido, log, pct, onAccion }) => {
  const r = ultimaRonda(c)
  const n = c.rondas.length
  const abierta = estaAbierta(c)
  const mio = leToca(c)
  const aceptada = c.estado === 'ACEPTADA'
  const vencida = estaVencida(c)
  const h = horasRestantes(c.expiraAt)
  const urgente = mio && h !== null && h <= HORAS_URGENTE
  const lista = c.precioListaCents ?? lote?.precioBaseKgCents ?? 0
  return (
    <article className="nx-card" style={urgente ? { borderColor: 'var(--tw-error)' } : undefined}>
      <div className="nx-fila" style={{ marginBottom: 6 }}>
        <div style={{ minWidth: 0 }}>
          <div className="nx-t">🏢 {empresa(c)}</div>
          {c.negocioRuc && <div className="nx-s">RUC {c.negocioRuc}</div>}
        </div>
        {aceptada ? <span className="nx-pill ok">Aceptada</span>
          : !abierta ? <span className="nx-pill mal">{vencida ? 'Vencida' : 'Rechazada'}</span>
          : mio ? <span className={`nx-pill ${urgente ? 'mal' : 'toca'}`}>{h === null ? 'Te toca responder' : `Vence en ${h} h`}</span>
          : <span className="nx-pill espera">Esperando al negocio</span>}
      </div>
      <div className="nx-s">
        Ronda {n} de {MAX_RONDAS} · {r.autorRol === 'buyer_b2b' ? 'Oferta del negocio' : 'Tu contraoferta'}
        {lista > 0 && <> · Precio de lista <s>{soles(lista)}</s></>}
      </div>
      <h3 style={{ margin: '12px 0 2px' }}>{aceptada ? 'Condiciones acordadas' : 'Condiciones del trato'}</h3>
      <CondicionesTrato r={r} previa={abierta ? c.rondas[n - 2] : undefined} lote={loteTxt(c, lote)} />
      <Dato k="Total que paga el negocio" clase="tot">{soles(totalCents(r))}</Dato>
      <Neto r={r} log={log} pct={pct} />
      {r.mensaje && <div className="nx-nota" style={{ marginTop: 8 }}>“{r.mensaje}”</div>}

      {mio ? (
        <>
          {n >= MAX_RONDAS && <div className="nx-s" style={{ marginTop: 12 }}>Es la última ronda: solo puedes aceptar o rechazar.</div>}
          <div className="nx-acc">
            <button type="button" className="nx-btn no" onClick={() => onAccion('rechazar')}>Rechazar</button>
            {n < MAX_RONDAS && <button type="button" className="nx-btn" onClick={() => onAccion('contraofertar')}>Contraofertar</button>}
            <button type="button" className="nx-btn pri" onClick={() => onAccion('aceptar')}>Aceptar condiciones</button>
          </div>
          {urgente && <div className="nx-s nx-rojo" style={{ marginTop: 8 }}>🔴 Si no respondes en {h} h, la oferta expira</div>}
        </>
      ) : abierta ? (
        <div className="nx-s" style={{ marginTop: 12 }}>{empresa(c)} tiene {h === null ? 'pendiente responder' : `${h} h para responder`}.</div>
      ) : aceptada ? (
        <div className="nx-fila" style={{ marginTop: 14, flexWrap: 'wrap' }}>
          <div className="nx-s" style={{ flex: '1 1 260px' }}>
            {pedido ? <><b>Pedido {pedido.id} · {estadoPedido(pedido).label}.</b> {textoPedido(pedido, r)}</> : 'El pedido se está creando.'}
          </div>
          {pedido && <button type="button" className="nx-btn" onClick={() => navigate(`/mis-pedidos?pedido=${encodeURIComponent(pedido.id)}`)}>Ver pedido</button>}
        </div>
      ) : (
        <div className="nx-s" style={{ marginTop: 12 }}>
          {vencida ? (r.autorRol === 'buyer_b2b' ? 'Venció sin tu respuesta' : 'Venció sin respuesta del negocio') : r.autorRol === 'buyer_b2b' ? 'La rechazaste tú' : 'La rechazó el negocio'}.
        </div>
      )}
    </article>
  )
}

const Contraoferta: React.FC<{
  c: CotizacionONE; lote?: ProductoONE; log: Log; pct: number; enviando: boolean; onCerrar: () => void; onConfirmar: (o: Condiciones) => void
}> = ({ c, lote, log, pct, enviando, onCerrar, onConfirmar }) => {
  const previa = ultimaRonda(c)
  const lista = c.precioListaCents ?? lote?.precioBaseKgCents ?? 0
  const [kgTxt, setKg] = useState(String(previa.kgSolicitados))
  const [precioTxt, setPrecio] = useState((previa.precioOfertadoCents / 100).toFixed(2))
  const [plazo, setPlazo] = useState(previa.plazoEntrega || PLAZOS_DESPACHO[1])
  const [mensaje, setMensaje] = useState('')
  /** null: sigue el costo que toca; texto: lo escribió el caficultor. */
  const [flete, setFlete] = useState<string | null>(null)
  const [usarTarifa, setUsarTarifa] = useState(false)

  const kg = Math.floor(Number(kgTxt)) || 0
  const precio = Math.round(Number(precioTxt) * 100) || 0
  const base = previa.envio && ponerEnvio(previa.envio, log, kg, precio, lista, usarTarifa ? undefined : previa)
  const fleteCents = flete === null ? base?.costoCents ?? 0 : flete.trim() === '' ? NaN : Math.round(Number(flete) * 100)
  // Escribir el mismo monto de su tarifa no cuenta como ajuste.
  const ajusta = flete !== null && !(base && base.estado !== 'coordinar' && fleteCents === base.costoCents)
  const envio: EnvioRonda | undefined = base && (ajusta
    ? { ...base, costoCents: fleteCents || 0, estado: fleteCents ? 'tarifa' : 'gratis', ajustado: true } : base)
  const o: Condiciones = {
    kgSolicitados: kg, precioOfertadoCents: precio, plazoEntrega: plazo, mensaje: mensaje.trim(),
    ...(envio ? { envio } : {}), ...(previa.metodoPago ? { metodoPago: previa.metodoPago } : {}),
  }
  const error = Number.isNaN(fleteCents) || fleteCents < 0 ? 'Escribe el costo de envío. Pon 0 si lo incluyes gratis.'
    : fleteCents > MAX_ENVIO_CENTS ? `El costo de envío no puede pasar de ${soles(MAX_ENVIO_CENTS)}.`
    : errorOferta(o, { listaCents: lista, disponibleKg: lote ? kgLibres(lote) : null, minimoKg: (lote && kgMinimo(lote)) ?? 1 }, previa)
  const porCoordinar = !ajusta && envio?.estado === 'coordinar'

  return (
    <>
      <h3>Tu contraoferta</h3>
      <p className="nx-s">Ronda {c.rondas.length + 1} de {MAX_RONDAS} · {empresa(c)} ofrece {soles(previa.precioOfertadoCents)}/kg por {previa.kgSolicitados} kg.</p>
      <div className="nx-2c">
        <label className="nx-campo">Precio por kg
          <span className="nx-in">S/ <input type="number" inputMode="decimal" min={0.5} step={0.5} value={precioTxt} onChange={e => setPrecio(e.target.value)} /></span>
        </label>
        <label className="nx-campo">Cantidad
          <span className="nx-in"><input type="number" inputMode="numeric" min={1} step={1} value={kgTxt} onChange={e => setKg(e.target.value)} /> kg</span>
        </label>
      </div>
      <Dato k="Entrega que pide el negocio">{entregaTxt(previa.envio)}</Dato>
      <Dato k="Método de pago del negocio">{metodoTxt(previa.metodoPago)}</Dato>
      <div style={{ height: 14 }} />
      {previa.envio && <>
        <label className="nx-campo" style={{ marginBottom: 8 }}>Costo de envío que paga el negocio
          <span className="nx-in">S/ <input type="number" inputMode="decimal" min={0} step={1} placeholder="Por coordinar"
            value={flete ?? (porCoordinar ? '' : String((base?.costoCents ?? 0) / 100))} onChange={e => setFlete(e.target.value)} /></span>
        </label>
        <div className="nx-acc" style={{ justifyContent: 'flex-start', margin: '0 0 14px' }}>
          <button type="button" className="nx-btn" onClick={() => setFlete('0')}>Incluirlo gratis</button>
          <button type="button" className="nx-btn" onClick={() => { setFlete(null); setUsarTarifa(true) }}>Usar mi tarifa</button>
        </div>
        {porCoordinar && <p className="nx-s" style={{ marginBottom: 12 }}>No tienes una tarifa fija para esta entrega: escribe un costo o queda por coordinar con el negocio.</p>}
      </>}
      <label className="nx-campo">Despacho
        <select className="nx-sel" value={plazo} onChange={e => setPlazo(e.target.value)}>
          {[...new Set([...PLAZOS_DESPACHO, previa.plazoEntrega || PLAZOS_DESPACHO[1]])].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
      <label className="nx-campo">Aclaración (opcional, no cambia las condiciones)
        <textarea className="nx-area" maxLength={300} value={mensaje} onChange={e => setMensaje(e.target.value)} />
      </label>
      {!Number.isNaN(fleteCents) && <><Desglose r={o} total="Total que paga el negocio" /><Neto r={o} log={log} pct={pct} /></>}
      <div className={`nx-s${error ? ' nx-rojo' : ''}`} role="status" style={{ marginTop: 8 }}>{error || contraListaTxt(precio, lista)}</div>
      <div className="nx-acc">
        <button type="button" className="nx-btn" onClick={onCerrar}>Cancelar</button>
        <button type="button" className="nx-btn pri" disabled={!!error || enviando || log === undefined} onClick={() => onConfirmar(o)}>{enviando ? 'Enviando…' : 'Enviar contraoferta'}</button>
      </div>
    </>
  )
}

const OfertasView: React.FC = () => {
  const { caficultorId, isDemo, productos, pedidos, setPedidos, muestras, toast } = useCaficultorContext()
  const [cotizaciones, setCotizaciones] = useState<CotizacionONE[] | null>(null)
  const [error, setError] = useState(false)
  const [log, setLog] = useState<Log>(undefined)
  const [pct, setPct] = useState(0)
  const [dialogo, setDialogo] = useState<{ id: string; accion: Accion } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('activas')
  const [, tic] = useState(0)

  const cargar = useCallback(async () => {
    const lista = isDemo ? [] : await fetchCotizacionesCaficultor(caficultorId)
    setCotizaciones(lista.filter(c => c.rondas?.length))
  }, [caficultorId, isDemo])

  useEffect(() => {
    if (!caficultorId) return
    cargar().catch(e => { console.error('[CafMisOfertas] cargar', e); setError(true) })
    fetchLogisticaCaficultor(caficultorId).then(setLog).catch(() => setLog(null))
    obtenerComisionPct().then(setPct).catch(() => { /* queda en 0 */ })
    // El negocio responde desde su cuenta: al volver a la pestaña se releen. Cada minuto se actualizan los plazos.
    const releer = () => { if (document.visibilityState === 'visible') cargar().catch(() => { /* queda lo que ya se veía */ }) }
    document.addEventListener('visibilitychange', releer)
    const reloj = setInterval(() => tic(n => n + 1), 60_000)
    return () => { document.removeEventListener('visibilitychange', releer); clearInterval(reloj) }
  }, [caficultorId, cargar])

  async function responder(c: CotizacionONE, accion: Accion, o?: Condiciones) {
    setEnviando(true)
    try {
      const pedidoId = await responderCotizacion({ cotizacionId: c.id, autorRol: 'seller', accion, ...o })
      setDialogo(null)
      toast(accion === 'aceptar' ? `Condiciones aceptadas. Se creó el pedido ${pedidoId}` : accion === 'rechazar' ? 'Oferta rechazada' : `Contraoferta enviada a ${empresa(c)}`)
      await cargar()
      // La oferta respondida sigue a la vista: se pasa al filtro donde quedó.
      setFiltro(accion === 'aceptar' ? 'aceptadas' : accion === 'rechazar' ? 'noconcretadas' : 'activas')
      if (pedidoId) setPedidos(await fetchPedidosByCaficultor(caficultorId))
    } catch (e) {
      console.error('[CafMisOfertas] responder', e)
      toast('No se pudo enviar tu respuesta. Revisa el estado de la oferta e inténtalo de nuevo.', 'error')
      cargar().catch(() => { /* ya se avisó */ })
    } finally { setEnviando(false) }
  }

  // Se abrió desde una muestra: solo sus ofertas, sin filtros, y flecha para volver a ella.
  const params = new URLSearchParams(window.location.search)
  const muestra = muestras.find(m => m.id === params.get('muestra'))
  const ofertaId = params.get('oferta')
  const lista = muestra ? ofertasDe(muestra, cotizaciones ?? []) : cotizaciones ?? []
  const loteDe = (c: CotizacionONE) => productos.find(p => p.id === c.productoId)
  const porResponder = lista.filter(leToca).sort((a, b) => (a.expiraAt ?? '').localeCompare(b.expiraAt ?? ''))
  const visibles = lista.filter(c => pasaFiltro(c, filtro, leToca))
  const grupos = (muestra ? [{ t: '', l: [...lista].sort((a, b) => Number(b.id === ofertaId) - Number(a.id === ofertaId)) }] : filtro === 'activas'
    ? [{ t: 'Requiere tu respuesta', l: porResponder }, { t: 'Esperando al negocio', l: visibles.filter(c => !leToca(c)) }]
    : [{ t: '', l: filtro === 'responder' ? porResponder : visibles }]).filter(g => g.l.length)

  const sel = dialogo ? lista.find(c => c.id === dialogo.id && leToca(c)) : undefined
  const r = sel && ultimaRonda(sel)
  const loteSel = sel && loteDe(sel)
  const sinStock = !!r && !!loteSel && kgLibres(loteSel) < r.kgSolicitados
  const cerrar = () => setDialogo(null)

  return (
    <div className="nx" style={{ maxWidth: 760, margin: 0 }}>
      <style>{OFERTAS_CSS}</style>
      {muestra && <button type="button" className="nx-back" onClick={() => navigate(`/mis-muestras/${encodeURIComponent(muestra.id)}`)}>← Volver a la muestra</button>}
      <div className="nx-head"><div>
        <h2>Ofertas B2B {porResponder.length > 0 && <span className="nx-pill toca" style={{ fontFamily: 'Montserrat, sans-serif', verticalAlign: 'middle' }}>{porResponder.length} por responder</span>}</h2>
        <p>Acuerda precio, cantidad y envío con el negocio, en un máximo de {MAX_RONDAS} rondas.</p>
      </div></div>
      {error ? <div className="nx-vacio">No se pudieron cargar tus ofertas. Recarga la página en un momento.</div>
        : cotizaciones === null ? <div className="nx-vacio" role="status">Cargando ofertas…</div>
        : !lista.length ? <div className="nx-vacio"><b>Sin ofertas por ahora</b><br />Los negocios enviarán aquí sus propuestas por tus lotes negociables.</div>
        : muestra ? (
          <div className="nx-aviso nx-fila">
            <span>Muestra {codigoMuestra(muestra.id)} · {lista.length} {lista.length === 1 ? 'oferta' : 'ofertas'} por esta muestra</span>
            <button type="button" className="nx-link" onClick={() => navigate('/mis-ofertas')}>Ver todas</button>
          </div>
        ) : <TabsOfertas cotizaciones={lista} filtro={filtro} onFiltro={setFiltro} toca={leToca} />}
      {!!lista.length && !grupos.length && <div className="nx-vacio">{vacioFiltro(filtro)}</div>}
      {grupos.map(g => (
          <div key={g.t}>
            {g.t && <div className="nx-sec" style={{ margin: '6px 0 8px' }}>{g.t}</div>}
            {g.l.map(c => (
              <Tarjeta key={c.id} c={c} lote={loteDe(c)} pedido={pedidos.find(p => p.id === c.pedidoId)} log={log} pct={pct}
                onAccion={accion => setDialogo({ id: c.id, accion })} />
            ))}
          </div>
        ))}

      {sel && r && dialogo && (
        <Capa key={`${sel.id}-${dialogo.accion}`} titulo="Responder oferta" onCerrar={cerrar}>
          {dialogo.accion === 'contraofertar' ? (
            <Contraoferta c={sel} lote={loteSel} log={log} pct={pct} enviando={enviando} onCerrar={cerrar} onConfirmar={o => void responder(sel, 'contraofertar', o)} />
          ) : dialogo.accion === 'aceptar' ? <>
            <h3>¿Aceptar estas condiciones?</h3>
            <p className="nx-s">{empresa(sel)}</p>
            <CondicionesTrato r={r} lote={loteTxt(sel, loteSel)} />
            <div style={{ height: 12 }} />
            <Desglose r={r} total="Total que paga el negocio" />
            <Neto r={r} log={log} pct={pct} />
            <p className="nx-s" style={{ marginTop: 10 }}>Se crea el pedido con estas condiciones y ya no se pueden cambiar. Te comprometes a separar {r.kgSolicitados} kg y a cumplir el despacho: {(r.plazoEntrega || 'por coordinar').toLowerCase()}.</p>
            {sinStock && <p className="nx-s nx-rojo" role="alert">Solo tienes {kgLibres(loteSel!)} kg disponibles en este lote. Contraoferta con menos kg o actualiza tu stock.</p>}
            <div className="nx-acc">
              <button type="button" className="nx-btn" onClick={cerrar}>Cancelar</button>
              <button type="button" className="nx-btn pri" disabled={enviando || sinStock} onClick={() => void responder(sel, 'aceptar')}>{enviando ? 'Aceptando…' : 'Aceptar condiciones'}</button>
            </div>
          </> : <>
            <h3>¿Rechazar esta oferta?</h3>
            <p className="nx-s">La negociación con {empresa(sel)} se cierra sin venta y no se puede reabrir.</p>
            <div className="nx-acc">
              <button type="button" className="nx-btn" onClick={cerrar}>Volver</button>
              <button type="button" className="nx-btn no" disabled={enviando} onClick={() => void responder(sel, 'rechazar')}>{enviando ? 'Rechazando…' : 'Rechazar oferta'}</button>
            </div>
          </>}
        </Capa>
      )}
    </div>
  )
}

const CafMisOfertas: React.FC<{ caficultorId: string; isDemo?: boolean }> = ({ caficultorId, isDemo = false }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="ofertas">
    <OfertasView />
  </CafLayout>
)

export default CafMisOfertas

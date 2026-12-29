// Bandeja de negociaciones: pestañas, lista y detalle de la negociación elegida.
import React from 'react'
import { navigate } from '@/router'
import type { CotizacionONE, Muestra, PedidoONE, ProductoONE } from '../../../types'
import { codigoMuestra } from '../../../muestras'
import {
  cafeCents, cambiosTrato, codigoOferta, contraListaTxt, estaAbierta, estaVencida, HORAS_URGENTE, horasRestantes,
  MAX_RONDAS, meToca, soles, totalCents, ultimaRonda,
} from '../../../negociacion'
import { estadoPedido, TONO_COLOR } from '../../consumo/_shared/pedidoB2C'
import { RUTA_NUEVA_OFERTA, RUTA_OFERTAS_NEGOCIO, RUTA_PEDIDOS_NEGOCIO, rutaMuestra, rutaOferta, rutaOfertarLote, rutaPagoOferta, rutaPedidoNegocio } from '../_shared/rutas'
import type { Accion } from './DialogoOferta'
import { caficultorTxt, CondicionesTrato, horasParaPagar, loteTxt, pasaFiltro, PillOferta, Plazo, Sellos, TabsOfertas, vacioFiltro, type Filtro } from './piezas'
import { useFeatures } from '../../../features'

interface Props {
  cotizaciones: CotizacionONE[]
  lotes: Record<string, ProductoONE>
  pedidoDe: (c: CotizacionONE) => PedidoONE | undefined
  filtro: Filtro
  onFiltro: (f: Filtro) => void
  /** Negociación de la URL; sin ella, en pantallas anchas se muestra la primera. */
  elegida?: CotizacionONE
  /** Se abrió desde una muestra: `cotizaciones` trae solo sus ofertas, sin filtros. */
  muestra?: Muestra
  onAccion: (c: CotizacionONE, a: Accion) => void
  onFicha: (c: CotizacionONE) => void
}

const Item: React.FC<{ c: CotizacionONE; sel: boolean; lote?: ProductoONE; pedido?: PedidoONE; muestra?: Muestra }> = ({ c, sel, lote, pedido, muestra }) => {
  const r = ultimaRonda(c)
  const urgente = estaAbierta(c) && (horasRestantes(c.expiraAt) ?? Infinity) <= HORAS_URGENTE
  return (
    <button type="button" className={`nx-item${sel ? ' on' : ''}${urgente ? ' urg' : ''}`} aria-current={sel || undefined} onClick={() => navigate(rutaOferta(c.id, muestra?.id))}>
      <div className="nx-fila"><span className="nx-t">{c.productoNombre}</span><PillOferta c={c} /></div>
      <div className="nx-s">{caficultorTxt(c.caficultorNombre, lote)}</div>
      <div className="nx-fila" style={{ marginTop: 6 }}>
        <span className="nx-s nx-num">{r.kgSolicitados} kg a {soles(r.precioOfertadoCents)}</span>
        <b className="nx-num">{soles(totalCents(r))}</b>
      </div>
      <Plazo c={c} pedido={pedido} />
    </button>
  )
}

const Detalle: React.FC<{ c: CotizacionONE; lote?: ProductoONE; pedido?: PedidoONE; onAccion: Props['onAccion']; onFicha: Props['onFicha'] }> = ({ c, lote, pedido, onAccion, onFicha }) => {
  const features = useFeatures()
  const r = ultimaRonda(c)
  const n = c.rondas.length
  const aceptada = c.estado === 'ACEPTADA'
  const abierta = estaAbierta(c)
  const mio = meToca(c)
  const lista = c.precioListaCents ?? lote?.precioBaseKgCents ?? 0
  const est = pedido && estadoPedido(pedido)
  return (
    <>
      <div className="nx-card">
        <div className="nx-fila" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="nx-lote">{c.productoNombre}</div>
            <div className="nx-s">{caficultorTxt(c.caficultorNombre, lote)} · {codigoOferta(c.id)}</div>
            {lote && <><Sellos p={lote} /><button type="button" className="nx-link" onClick={() => onFicha(c)}>Ver ficha del lote</button></>}
          </div>
          <PillOferta c={c} />
        </div>
        <div className="nx-cmp">
          {lista > 0 && <div className="previo"><span>Precio de lista</span><b>{soles(lista)}</b></div>}
          <div className="fuerte"><span>{aceptada ? 'Precio acordado' : r.autorRol === 'buyer_b2b' ? 'Tu oferta' : 'Pide el caficultor'} por kg</span><b>{soles(r.precioOfertadoCents)}</b></div>
          <div><span>Cantidad</span><b>{r.kgSolicitados} kg</b></div>
          <div><span>{aceptada ? 'Total acordado' : 'Total a pagar'}</span><b>{soles(totalCents(r))}</b></div>
        </div>
        <div className="nx-fila"><span className="nx-s">Ronda {n} de {MAX_RONDAS}</span><span className="nx-s">{contraListaTxt(r.precioOfertadoCents, lista)}</span></div>
        <div className="nx-rondas" aria-hidden="true">{Array.from({ length: MAX_RONDAS }, (_, i) => <i key={i} className={i < n ? 'on' : ''} />)}</div>
        {abierta && <Plazo c={c} />}
        <h3 style={{ margin: '18px 0 4px' }}>{aceptada ? 'Condiciones acordadas' : 'Condiciones del trato'}</h3>
        <CondicionesTrato r={r} previa={abierta ? c.rondas[n - 2] : undefined} lote={loteTxt(c, lote)} />

        {mio ? (
          <>
            {n >= MAX_RONDAS && <div className="nx-s" style={{ marginTop: 12 }}>Es la última ronda: solo puedes aceptar o rechazar.</div>}
            <div className="nx-acc">
              <button type="button" className="nx-btn no" onClick={() => onAccion(c, 'rechazar')}>Rechazar</button>
              {n < MAX_RONDAS && <button type="button" className="nx-btn" onClick={() => onAccion(c, 'contraofertar')}>Contraofertar</button>}
              <button type="button" className="nx-btn pri" onClick={() => onAccion(c, 'aceptar')}>Aceptar condiciones</button>
            </div>
          </>
        ) : abierta ? (
          <div className="nx-s" style={{ marginTop: 12 }}>
            Le toca responder a {c.caficultorNombre}.{n >= MAX_RONDAS ? ' Fue la última ronda: solo puede aceptar o rechazar.' : ' Verás aquí su respuesta.'}
          </div>
        ) : aceptada ? (
          <div className="nx-fila" style={{ marginTop: 14, flexWrap: 'wrap' }}>
            <div>
              <b>{pedido ? `Pedido ${pedido.id}` : 'Pedido en preparación'}</b>
              {est && <div className="nx-s"><span style={{ color: TONO_COLOR[est.tono], fontWeight: 700 }}>{est.label}.</span>{pedido?.cancelado ? '' : ' Síguelo en Pedidos.'}</div>}
            </div>
            {pedido && (
              <div className="nx-acc" style={{ marginTop: 0 }}>
                <button type="button" className="nx-btn" onClick={() => navigate(rutaPedidoNegocio(pedido.id))}>Ver pedido</button>
                {horasParaPagar(pedido) !== null && <button type="button" className="nx-btn pri" onClick={() => navigate(rutaPagoOferta(c.id))}>Pagar</button>}
                {pedido.cancelado && features.cotizaciones && <button type="button" className="nx-btn pri" onClick={() => navigate(rutaOfertarLote(c.productoId, r.kgSolicitados))}>Volver a ofertar</button>}
              </div>
            )}
          </div>
        ) : (
          <div className="nx-s" style={{ marginTop: 12 }}>{estaVencida(c) ? 'Venció sin respuesta' : 'La oferta fue rechazada'}. No se creó ningún pedido.</div>
        )}
      </div>

      <div className="nx-card">
        <h3>Historial de ofertas</h3>
        <div style={{ overflowX: 'auto' }}>
          <table className="nx-tabla">
            <thead><tr><th>Ronda</th><th>Quién</th><th className="d">Cantidad</th><th className="d">Precio/kg</th><th className="d">Café</th></tr></thead>
            <tbody>
              {c.rondas.map((x, i) => (
                <tr key={x.ronda}>
                  <td>{i + 1}</td>
                  <td>
                    <b>{x.autorRol === 'buyer_b2b' ? 'Tú' : c.caficultorNombre}</b>
                    {cambiosTrato(x, c.rondas[i - 1]).map(f => <div key={f.label} className="nx-nota"><b>{f.label}:</b> {f.antes} → {f.valor}</div>)}
                    {x.mensaje && <div className="nx-nota">“{x.mensaje}”</div>}
                  </td>
                  <td className="d">{x.kgSolicitados} kg</td>
                  <td className="d">{soles(x.precioOfertadoCents)}</td>
                  <td className="d"><b>{soles(cafeCents(x))}</b></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  )
}

const Bandeja: React.FC<Props> = ({ cotizaciones, lotes, pedidoDe, filtro, onFiltro, elegida, muestra, onAccion, onFicha }) => {
  const features = useFeatures()
  const visibles = muestra ? cotizaciones : cotizaciones.filter(c => pasaFiltro(c, filtro))
  const grupos = !muestra && filtro === 'activas'
    ? [{ t: 'Requiere tu respuesta', l: visibles.filter(meToca) }, { t: 'Esperando al caficultor', l: visibles.filter(c => !meToca(c)) }]
    : [{ t: '', l: visibles }]
  const sel = elegida ?? grupos.flatMap(g => g.l)[0]
  const porPagar = cotizaciones
    .map(c => ({ c, h: horasParaPagar(pedidoDe(c)) }))
    .filter((x): x is { c: CotizacionONE; h: number } => x.h !== null)
    .sort((a, b) => a.h - b.h)
  return (
    <>
      {muestra && <button type="button" className="nx-back" onClick={() => navigate(rutaMuestra(muestra.id))}>← Volver a la muestra</button>}
      <div className="nx-head">
        <div><h2>Ofertas y negociaciones</h2><p>Acuerda precio, cantidad, envío y pago con el caficultor, en un máximo de {MAX_RONDAS} rondas.</p></div>
        {features.cotizaciones && <button type="button" className="nx-btn pri" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>+ Nueva negociación</button>}
      </div>
      {!muestra && porPagar.length > 0 && (
        <div className="nx-aviso nx-fila">
          <div>
            <b>Tienes {porPagar.length} {porPagar.length > 1 ? 'pedidos' : 'pedido'} por pagar</b>
            <div className={`nx-s${porPagar[0].h <= HORAS_URGENTE ? ' nx-rojo' : ''}`}>{porPagar.length > 1 ? 'El primero vence' : 'Vence'} en {porPagar[0].h} h</div>
          </div>
          <button type="button" className="nx-btn pri" onClick={() => navigate(porPagar.length > 1 ? RUTA_PEDIDOS_NEGOCIO : rutaPagoOferta(porPagar[0].c.id))}>
            {porPagar.length > 1 ? 'Ver en Pedidos' : 'Ir a pagar'}
          </button>
        </div>
      )}
      {muestra ? (
        <div className="nx-aviso nx-fila">
          <span>Muestra {codigoMuestra(muestra.id)} · {cotizaciones.length} {cotizaciones.length === 1 ? 'oferta' : 'ofertas'} por esta muestra</span>
          <button type="button" className="nx-link" onClick={() => navigate(RUTA_OFERTAS_NEGOCIO)}>Ver todas</button>
        </div>
      ) : <TabsOfertas cotizaciones={cotizaciones} filtro={filtro} onFiltro={onFiltro} />}
      {!sel ? (
        <div className="nx-vacio">{muestra ? 'Aún no hay ofertas por esta muestra.' : vacioFiltro(filtro)}<br /><button type="button" className="nx-btn" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>Buscar un lote para negociar</button></div>
      ) : (
        // En móvil se ve la lista y, al elegir una, solo su detalle.
        <div className={`nx-split ${elegida ? 'detalle' : 'lista'}`}>
          <div className="nx-lista">
            {grupos.filter(g => g.l.length).map(g => (
              <React.Fragment key={g.t}>
                {g.t && <div className="nx-sec">{g.t}</div>}
                {g.l.map(c => <Item key={c.id} c={c} sel={c.id === sel.id} lote={lotes[c.productoId]} pedido={pedidoDe(c)} muestra={muestra} />)}
              </React.Fragment>
            ))}
          </div>
          <div className="nx-det">
            <button type="button" className="nx-back nx-solo-movil" hidden={!!muestra && cotizaciones.length < 2} onClick={() => navigate(muestra ? `${RUTA_OFERTAS_NEGOCIO}?muestra=${encodeURIComponent(muestra.id)}` : RUTA_OFERTAS_NEGOCIO)}>← Negociaciones</button>
            <Detalle c={sel} lote={lotes[sel.productoId]} pedido={pedidoDe(sel)} onAccion={onAccion} onFicha={onFicha} />
          </div>
        </div>
      )}
    </>
  )
}

export default Bandeja

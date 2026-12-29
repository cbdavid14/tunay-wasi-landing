/**
 * Ofertas y negociaciones B2B. Mockup: tunay-wasi-docs/static/mockups/screens/negocio-ofertas.html
 *   /negocio/mis-ofertas              bandeja
 *   /negocio/mis-ofertas/:id          bandeja con esa negociación
 *   ?muestra=ID                       solo las ofertas de esa muestra, con flecha para volver a ella
 *   /negocio/mis-ofertas/lote/:id     hacer una oferta (?kg= opcional)
 *   /negocio/mis-ofertas/:id/pago     pagar el pedido acordado
 * El lote de una oferta nueva se elige en el catálogo filtrado (RUTA_NUEVA_OFERTA).
 */
import React, { useCallback, useEffect, useMemo, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import {
  createCotizacion, fetchCotizacionesNegocio, fetchLogisticaCaficultor, fetchPedidosByNegocio, fetchProductos,
  fetchProductosByIds, getMuestrasByNegocio, responderCotizacion,
} from '../../service'
import { estaAbierta, MAX_RONDAS, meToca, ultimaRonda, type Condiciones } from '../../negociacion'
import { FALTA_CATA, faltaCata, muestraParaOfertar, ofertasDe } from '../../muestras'
import type { CotizacionONE, LogisticaCaficultorONE, Muestra, PedidoONE, ProductoONE } from '../../types'
import { esNegociable } from './_shared/resumenNegocio'
import { RUTA_NUEVA_OFERTA, RUTA_OFERTAS_NEGOCIO, rutaOferta, rutaPagoOferta } from './_shared/rutas'
import { OFERTAS_CSS } from './ofertas/estilos'
import Bandeja from './ofertas/Bandeja'
import { filtroDe, pasaFiltro, type Filtro } from './ofertas/piezas'
import HacerOferta from './ofertas/HacerOferta'
import PagoOferta from './ofertas/PagoOferta'
import DialogoOferta, { type Accion } from './ofertas/DialogoOferta'
import FichaLote from './ofertas/FichaLote'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const Vacio: React.FC<{ texto: string; boton: string; ruta: string }> = ({ texto, boton, ruta }) => (
  <div className="nx-vacio">{texto}<br /><button type="button" className="nx-btn" onClick={() => navigate(ruta)}>{boton}</button></div>
)

const Contenido: React.FC<{ partes: string[] }> = ({ partes }) => {
  const { usuario, usuarioId, isDemo, toast, pedidos, setPedidos } = useNegocioContext()
  const [cotizaciones, setCotizaciones] = useState<CotizacionONE[] | null>(null)
  const [muestras, setMuestras] = useState<Muestra[]>([])
  const [catalogo, setCatalogo] = useState<ProductoONE[]>([])
  const [error, setError] = useState(false)
  const [filtro, setFiltro] = useState<Filtro>('activas')
  const [dialogo, setDialogo] = useState<{ id: string; accion: Accion } | null>(null)
  const [ficha, setFicha] = useState<{ productoId: string; cotizacionId?: string } | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [logisticas, setLogisticas] = useState<Record<string, LogisticaCaficultorONE | null>>({})
  const [, tic] = useState(0)

  const aprobada = usuario?.empresa?.estadoAprobacion === 'APPROVED'
  const [vista, sub] = partes
  const esLote = vista === 'lote'

  const cargarOfertas = useCallback(async () => {
    const [lista, mias] = isDemo ? [[], []] : await Promise.all([fetchCotizacionesNegocio(usuarioId), getMuestrasByNegocio(usuarioId)])
    setMuestras(mias)
    setCotizaciones(lista.filter(c => c.rondas?.length))
    return lista
  }, [usuarioId, isDemo])

  useEffect(() => {
    let vigente = true
    const cargar = async () => {
      const [lista, enVenta] = await Promise.all([cargarOfertas(), fetchProductos()])
      // Los lotes que ya no están en venta también se muestran en sus negociaciones.
      const faltan = [...new Set(lista.map(c => c.productoId))].filter(id => !enVenta.some(p => p.id === id))
      const otros = await fetchProductosByIds(faltan)
      if (vigente) setCatalogo([...enVenta, ...otros])
    }
    cargar().catch(e => { console.error('[NegocioMisOfertas] cargar', e); if (vigente) setError(true) })
    return () => { vigente = false }
  }, [cargarOfertas])

  // La otra parte responde desde su cuenta: al volver a la pestaña se releen las ofertas. Cada minuto se actualizan los plazos.
  useEffect(() => {
    const releer = () => { if (document.visibilityState === 'visible') cargarOfertas().catch(() => { /* queda lo que ya se veía */ }) }
    document.addEventListener('visibilitychange', releer)
    const reloj = setInterval(() => tic(n => n + 1), 60_000)
    return () => { document.removeEventListener('visibilitychange', releer); clearInterval(reloj) }
  }, [cargarOfertas])

  const lotes = useMemo(() => Object.fromEntries(catalogo.map(p => [p.id, p])), [catalogo])
  const lista = cotizaciones ?? []
  const abiertaDe = (productoId: string) => lista.find(c => c.productoId === productoId && estaAbierta(c))
  const pedidoDe = (c: CotizacionONE) => pedidos.find(p => p.id === c.pedidoId || p.origenCotizacion === c.id)

  const muestraId = new URLSearchParams(window.location.search).get('muestra')
  const muestra = muestraId && !esLote ? muestras.find(m => m.id === muestraId) : undefined
  const elegida = vista && !esLote ? lista.find(c => c.id === vista) : undefined
  const enDialogo = dialogo ? lista.find(c => c.id === dialogo.id) : undefined
  const loteOferta = esLote ? lotes[sub] : undefined
  const abiertaDelLote = esLote ? abiertaDe(sub) : undefined

  // Configuración de envío del caficultor con el que se va a ofertar.
  const cafId = loteOferta?.caficultorId ?? enDialogo?.caficultorId
  useEffect(() => {
    if (!cafId || cafId in logisticas) return
    let vigente = true
    fetchLogisticaCaficultor(cafId).catch(() => null).then(l => { if (vigente) setLogisticas(m => ({ ...m, [cafId]: l })) })
    return () => { vigente = false }
  }, [cafId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { setDialogo(null); setFicha(null) }, [vista, sub])
  useEffect(() => { window.scrollTo({ top: 0 }) }, [esLote, sub]) // eslint-disable-line react-hooks/exhaustive-deps
  // La negociación abierta sigue a la vista aunque cambie de estado.
  useEffect(() => { if (elegida && !pasaFiltro(elegida, filtro)) setFiltro(filtroDe(elegida)) }, [elegida]) // eslint-disable-line react-hooks/exhaustive-deps
  // Ya hay una negociación en curso por ese lote: se sigue esa, no se abre otra.
  useEffect(() => { if (abiertaDelLote && !enviando) navigate(rutaOferta(abiertaDelLote.id)) }, [abiertaDelLote?.id]) // eslint-disable-line react-hooks/exhaustive-deps

  async function enviarOferta(p: ProductoONE, o: Condiciones) {
    setEnviando(true)
    try {
      // MUE-08: se revisa con lo último, por si la muestra se pidió o se cató en otra pestaña.
      const mias = await getMuestrasByNegocio(usuarioId)
      setMuestras(mias)
      if (faltaCata(mias, p.id)) { toast(FALTA_CATA, 'info'); return }
      const catada = muestraParaOfertar(mias, p.id)
      const id = await createCotizacion({
        productoId: p.id, productoNombre: p.nombre, caficultorId: p.caficultorId, caficultorNombre: p.caficultorNombre ?? '',
        negocioId: usuarioId, negocioNombre: usuario?.nombre ?? '',
        negocioRazonSocial: usuario?.empresa?.razonSocial ?? usuario?.nombre ?? '',
        ...(usuario?.empresa?.ruc ? { negocioRuc: usuario.empresa.ruc } : {}),
        precioListaCents: p.precioBaseKgCents,
        ...o,
        ...(catada ? { muestra: { id: catada.id, estado: catada.estado } } : {}),
      })
      await cargarOfertas()
      setFiltro('activas')
      toast(`Oferta enviada a ${p.caficultorNombre}`, 'ok')
      navigate(rutaOferta(id))
    } catch (e) {
      console.error('[NegocioMisOfertas] ofertar', e)
      toast('No se pudo enviar la oferta. Inténtalo de nuevo.', 'error')
    } finally { setEnviando(false) }
  }

  async function responder(c: CotizacionONE, accion: Accion, o?: Condiciones) {
    setEnviando(true)
    try {
      const pedidoId = await responderCotizacion({ cotizacionId: c.id, autorRol: 'buyer_b2b', accion, ...o })
      if (pedidoId) setPedidos(await fetchPedidosByNegocio(usuarioId))
      await cargarOfertas()
      setDialogo(null)
      if (pedidoId) {
        toast(`Condiciones aceptadas. Se creó el pedido ${pedidoId}`, 'ok')
        navigate(rutaPagoOferta(c.id))
      } else {
        toast(accion === 'rechazar' ? 'Negociación rechazada' : 'Contraoferta enviada. Ahora le toca al caficultor', 'ok')
        navigate(rutaOferta(c.id, muestra?.id))
      }
    } catch (e) {
      console.error('[NegocioMisOfertas] responder', e)
      toast('No se pudo enviar tu respuesta. Revisa el estado de la oferta e inténtalo de nuevo.', 'error')
      cargarOfertas().catch(() => { /* ya se avisó */ })
    } finally { setEnviando(false) }
  }

  function pieFicha(): React.ReactNode {
    const cerrar = () => setFicha(null)
    if (dialogo || esLote) return <button type="button" className="nx-btn pri" onClick={cerrar}>Volver a mi oferta</button>
    const c = lista.find(x => x.id === ficha?.cotizacionId)
    if (c && meToca(c)) {
      const abrir = (accion: Accion) => { cerrar(); setDialogo({ id: c.id, accion }) }
      return <>
        <button type="button" className="nx-btn no" onClick={() => abrir('rechazar')}>Rechazar</button>
        {c.rondas.length < MAX_RONDAS && <button type="button" className="nx-btn" onClick={() => abrir('contraofertar')}>Contraofertar</button>}
        <button type="button" className="nx-btn pri" onClick={() => abrir('aceptar')}>Aceptar</button>
      </>
    }
    return <button type="button" className="nx-btn" onClick={cerrar}>Volver a la negociación</button>
  }

  function vistaActual(): React.ReactNode {
    if (error) return <div className="nx-vacio">No se pudieron cargar tus negociaciones. Recarga la página en un momento.</div>
    if (cotizaciones === null || (esLote && !catalogo.length && !isDemo)) return <div className="nx-vacio" role="status">Cargando…</div>
    if (esLote) {
      if (!loteOferta || !esNegociable(loteOferta)) return <Vacio texto="Este lote ya no está disponible para negociar." boton="Buscar otro lote" ruta={RUTA_NUEVA_OFERTA} />
      const kg = Number(new URLSearchParams(window.location.search).get('kg'))
      return (
        <HacerOferta key={loteOferta.id} lote={loteOferta} usuario={usuario} log={logisticas[loteOferta.caficultorId]} aprobada={aprobada}
          kgInicial={kg > 0 ? kg : undefined} enviando={enviando} porCatar={faltaCata(muestras, loteOferta.id)}
          onFicha={() => setFicha({ productoId: loteOferta.id })} onEnviar={o => void enviarOferta(loteOferta, o)} />
      )
    }
    if (vista && !elegida) return <Vacio texto="No encontramos esta negociación en tu cuenta." boton="Ver mis negociaciones" ruta={RUTA_OFERTAS_NEGOCIO} />
    if (elegida && sub === 'pago') {
      const pedido = pedidoDe(elegida)
      if (pedido && !pedido.cancelado) {
        return (
          <PagoOferta key={pedido.id} c={elegida} pedido={pedido} lote={lotes[elegida.productoId]} usuario={usuario} usuarioId={usuarioId} toast={toast}
            onPedido={(cambios: Partial<PedidoONE>) => setPedidos(ps => ps.map(p => p.id === pedido.id ? { ...p, ...cambios } : p))} />
        )
      }
    }
    return (
      <Bandeja cotizaciones={muestra ? ofertasDe(muestra, lista) : lista} muestra={muestra} lotes={lotes} pedidoDe={pedidoDe} filtro={filtro} elegida={elegida}
        onFiltro={f => { setFiltro(f); if (vista) navigate(RUTA_OFERTAS_NEGOCIO) }}
        onAccion={(c, accion) => setDialogo({ id: c.id, accion })}
        onFicha={c => setFicha({ productoId: c.productoId, cotizacionId: c.id })} />
    )
  }

  const loteFicha = ficha && lotes[ficha.productoId]
  const deFicha = lista.find(c => c.id === ficha?.cotizacionId)
  return (
    <div className="nx">
      <style>{OFERTAS_CSS}</style>
      {vistaActual()}
      {dialogo && enDialogo && meToca(enDialogo) && (
        <DialogoOferta key={`${enDialogo.id}-${dialogo.accion}`} c={enDialogo} lote={lotes[enDialogo.productoId]} usuario={usuario} log={logisticas[enDialogo.caficultorId]}
          accion={dialogo.accion} enviando={enviando} onCerrar={() => setDialogo(null)}
          onFicha={lotes[enDialogo.productoId] ? () => setFicha({ productoId: enDialogo.productoId, cotizacionId: enDialogo.id }) : undefined}
          onConfirmar={o => void responder(enDialogo, dialogo.accion, o)} />
      )}
      {loteFicha && (
        <FichaLote p={loteFicha} aprobada={aprobada} muestras={muestras} pie={pieFicha()} onCerrar={() => setFicha(null)}
          precio={deFicha && {
            label: deFicha.estado === 'ACEPTADA' ? 'Precio acordado' : ultimaRonda(deFicha).autorRol === 'buyer_b2b' ? 'Tu oferta' : 'Pide el caficultor',
            cents: ultimaRonda(deFicha).precioOfertadoCents,
          }} />
      )}
    </div>
  )
}

const NegocioMisOfertas: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <Contenido partes={currentPath.slice(RUTA_OFERTAS_NEGOCIO.length).split('/').filter(Boolean).map(decodeURIComponent)} />
  </NegocioLayout>
)

export default NegocioMisOfertas

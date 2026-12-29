/**
 * Muestras del negocio (business-rules §10c). Mockup: tunay-wasi-docs/static/mockups/screens/portal-b2b.html
 *   /negocio/muestras               lista
 *   /negocio/muestras/nueva/:lote   solicitar la muestra de un lote
 *   /negocio/muestras/:id           detalle, pago y cata
 */
import React, { useCallback, useEffect, useState } from 'react'
import { navigate } from '@/router'
import { NegocioLayout, useNegocioContext } from './_shared/NegocioLayout'
import {
  cancelarMuestra, catarMuestra, descartarMuestra, fetchCotizacionesNegocio, fetchLogisticaCaficultor, fetchProducto,
  getMuestrasByNegocio, MuestraError, recibirMuestra, solicitarMuestra,
} from '../../service'
import {
  cuposUsados, diasParaCatar, diasTxt, HORAS_RESPUESTA_MUESTRA, limiteCata, MAX_ACTIVAS, MAX_SABORES, pagoEnRevision, puedeCancelar, SIN_RESPUESTA,
} from '../../muestras'
import { estaAbierta, soles } from '../../negociacion'
import type { CotizacionONE, LogisticaCaficultorONE, Muestra, ProductoONE } from '../../types'
import { formatFechaCorta } from '../consumo/_shared/pedidoB2C'
import { RUTA_MUESTRAS_NEGOCIO, RUTA_NUEVA_OFERTA, RUTA_OFERTAS_NEGOCIO, rutaMuestra, rutaOferta, rutaOfertarLote } from './_shared/rutas'
import { OFERTAS_CSS } from './ofertas/estilos'
import { MUESTRAS_CSS } from './muestras/estilos'
import PagoMuestra from './muestras/PagoMuestra'
import SolicitarMuestra, { type Solicitud } from './muestras/SolicitarMuestra'
import { Ahora, alternarSabor, copiarTexto, DetalleMuestra, ListaMuestras, OfertasDeMuestra, RuedaSabores, SaboresMarcados } from './muestras/piezas'
import { useFeatures } from '../../features'

interface Props {
  usuarioId: string
  isDemo?: boolean
  currentPath: string
}

const FormCata: React.FC<{ guardando: boolean; onCerrar: () => void; onGuardar: (c: { puntaje: number; sabores: string[]; notas: string }) => void; toast: (t: string, tipo?: 'info') => void }> = ({ guardando, onCerrar, onGuardar, toast }) => {
  const [puntaje, setPuntaje] = useState('')
  const [sabores, setSabores] = useState<string[]>([])
  const [notas, setNotas] = useState('')
  const [error, setError] = useState('')
  const marcar = (s: string) => {
    const sig = alternarSabor(sabores, s)
    if (sig) setSabores(sig); else toast(`Puedes marcar hasta ${MAX_SABORES} sabores`, 'info')
  }
  const guardar = () => {
    const p = Number(puntaje)
    if (!puntaje || !(p >= 60 && p <= 100)) { setError('Escribe un puntaje entre 60 y 100.'); return }
    onGuardar({ puntaje: Math.round(p * 4) / 4, sabores, notas })
  }
  return (
    <Ahora t="Registrar cata" botones={<>
      <button type="button" className="nx-btn" disabled={guardando} onClick={onCerrar}>Volver</button>
      <button type="button" className="nx-btn pri" disabled={guardando} onClick={guardar}>{guardando ? 'Guardando…' : 'Guardar cata'}</button>
    </>}>
      <label className="nx-campo" style={{ marginTop: 10 }}>Puntaje SCA (60 a 100)
        <span className="nx-in"><input type="number" inputMode="decimal" min={60} max={100} step={0.25} value={puntaje} onChange={e => { setPuntaje(e.target.value); setError('') }} /></span>
      </label>
      <div className="nx-campo">Sabores que encontraste (hasta {MAX_SABORES})
        <p className="nx-s" style={{ fontWeight: 500 }}>Tócalos en la rueda.</p>
        <RuedaSabores sel={sabores} centro={[sabores.length, `de ${MAX_SABORES}`]} onSabor={marcar} />
        <SaboresMarcados sel={sabores} />
      </div>
      <label className="nx-campo">Notas de cata
        <textarea className="nx-area" maxLength={500} placeholder="Ej.: acidez brillante y final limpio" value={notas} onChange={e => setNotas(e.target.value)} />
      </label>
      <p className="nx-s">El caficultor verá tu puntaje, tus sabores y tus notas. Nadie más los ve.</p>
      {error && <p className="nx-s nx-rojo" role="alert">{error}</p>}
    </Ahora>
  )
}

const Contenido: React.FC<{ partes: string[] }> = ({ partes }) => {
  const features = useFeatures()
  const { usuario, usuarioId, isDemo, toast } = useNegocioContext()
  const [muestras, setMuestras] = useState<Muestra[] | null>(null)
  const [ofertas, setOfertas] = useState<CotizacionONE[] | null>(null)
  const [error, setError] = useState(false)
  const [filtro, setFiltro] = useState('todas')
  const [confirmar, setConfirmar] = useState<'descartar' | 'cancelar' | null>(null)
  const [catando, setCatando] = useState(false)
  const [enviando, setEnviando] = useState(false)
  const [lote, setLote] = useState<ProductoONE | null | undefined>(undefined)
  const [log, setLog] = useState<LogisticaCaficultorONE | null | undefined>(undefined)

  const [vista, sub] = partes
  const loteId = vista === 'nueva' ? sub : undefined

  const cargar = useCallback(async () => {
    setMuestras(isDemo ? [] : await getMuestrasByNegocio(usuarioId))
  }, [usuarioId, isDemo])

  useEffect(() => {
    cargar().catch(e => { console.error('[NegocioMuestras] cargar', e); setError(true) })
    if (isDemo) setOfertas([])
    else fetchCotizacionesNegocio(usuarioId).then(cs => setOfertas(cs.filter(c => c.rondas?.length))).catch(() => setOfertas([]))
    // El caficultor responde desde su cuenta: al volver a la pestaña se releen.
    const releer = () => { if (document.visibilityState === 'visible') cargar().catch(() => { /* queda lo que ya se veía */ }) }
    document.addEventListener('visibilitychange', releer)
    return () => document.removeEventListener('visibilitychange', releer)
  }, [cargar, usuarioId, isDemo])

  useEffect(() => { setConfirmar(null); setCatando(false); window.scrollTo({ top: 0 }) }, [vista, sub])

  useEffect(() => {
    if (!loteId) return
    let vigente = true
    setLote(undefined); setLog(undefined)
    fetchProducto(loteId).then(async p => {
      if (!vigente) return
      setLote(p)
      const l = await fetchLogisticaCaficultor(p.caficultorId).catch(() => null)
      if (vigente) setLog(l)
    }).catch(() => { if (vigente) setLote(null) })
    return () => { vigente = false }
  }, [loteId])

  async function hacer(accion: () => Promise<unknown>, ok: string) {
    setEnviando(true)
    try {
      await accion()
      toast(ok, 'ok')
      setConfirmar(null); setCatando(false)
      window.scrollTo({ top: 0 })
    } catch (e) {
      console.error('[NegocioMuestras]', e)
      toast(e instanceof MuestraError ? e.message : 'No se pudo guardar. Inténtalo de nuevo.', 'error')
    } finally {
      await cargar().catch(() => { /* queda lo que ya se veía */ })
      setEnviando(false)
    }
  }

  async function enviar(p: ProductoONE, s: Solicitud) {
    setEnviando(true)
    try {
      const enc = usuario?.empresa?.encargado
      const id = await solicitarMuestra({
        loteId: p.id, buyerId: usuarioId, buyerNombre: usuario?.empresa?.razonSocial || usuario?.nombre || 'Negocio',
        ...(enc?.nombre ? { buyerContacto: [enc.nombre, enc.cargo].filter(Boolean).join(' · ') } : {}),
        envio: s.envio, metodoPago: s.metodoPago, notaComprador: s.nota,
      })
      await cargar()
      setFiltro('todas')
      toast(`Solicitud enviada a ${p.caficultorNombre}`, 'ok')
      // replace: «atrás» no debe volver a un formulario ya enviado
      window.history.replaceState({}, '', rutaMuestra(id))
      window.dispatchEvent(new PopStateEvent('popstate'))
    } catch (e) {
      console.error('[NegocioMuestras] solicitar', e)
      toast(e instanceof MuestraError ? e.message : 'No se pudo enviar la solicitud. Inténtalo de nuevo.', 'error')
      fetchProducto(p.id).then(setLote).catch(() => { /* ya se avisó */ })
      cargar().catch(() => { /* ya se avisó */ })
    } finally { setEnviando(false) }
  }

  function accion(m: Muestra): React.ReactNode {
    const caf = m.caficultorNombre || 'El caficultor'
    if (confirmar) {
      const d = confirmar === 'descartar'
      return (
        <Ahora t={d ? '¿Descartar esta muestra?' : '¿Cancelar la solicitud?'}
          s={d ? `${m.estado === 'recibida' ? 'Ya no podrás registrar la cata. ' : ''}Podrás seguir ofertando por el lote desde el catálogo.` : 'No se te cobra nada.'}
          botones={<>
            <button type="button" className="nx-btn" disabled={enviando} onClick={() => setConfirmar(null)}>No, volver</button>
            <button type="button" className="nx-btn no" disabled={enviando}
              onClick={() => void hacer(() => d ? descartarMuestra(m.id) : cancelarMuestra(m.id), d ? 'Muestra descartada' : 'Solicitud cancelada')}>{d ? 'Sí, descartar' : 'Sí, cancelar'}</button>
          </>} />
      )
    }
    const cancelar = puedeCancelar(m) && <button type="button" className="nx-btn no" onClick={() => setConfirmar('cancelar')}>Cancelar solicitud</button>
    const descartar = <button type="button" className="nx-btn no" onClick={() => setConfirmar('descartar')}>Descartar</button>
    switch (m.estado) {
      case 'pendiente': return <Ahora t={`${caf} está revisando tu solicitud`} s={`Responde en un máximo de ${HORAS_RESPUESTA_MUESTRA} h. Si acepta, te pediremos el pago.`} botones={cancelar} />
      case 'por_pagar': return pagoEnRevision(m)
        ? <Ahora t="Estamos verificando tu pago" s={`Recibimos tu pago de ${soles(m.totalCents)}. Puede tardar hasta 24 h; luego ${caf} prepara la muestra.`} />
        : <PagoMuestra key={m.id} m={m} usuario={usuario} usuarioId={usuarioId} toast={toast} cancelar={cancelar} onPagado={() => { cargar().catch(() => { /* se relee al volver */ }) }} />
      case 'preparando': return <Ahora t="El caficultor prepara tu muestra" s="Verás aquí el código de seguimiento cuando la envíe." />
      case 'despachada': return (
        <Ahora t="Tu muestra está en camino" s={m.codigoTracking ? `${m.agenciaEnvio ?? 'Agencia'} · Código ${m.codigoTracking}` : 'Confirma cuando la tengas en tus manos.'} botones={<>
          {m.codigoTracking && <button type="button" className="nx-btn" onClick={() => copiarTexto(m.codigoTracking!, toast)}>Copiar código</button>}
          <button type="button" className="nx-btn pri" disabled={enviando} onClick={() => void hacer(() => recibirMuestra(m.id), 'Muestra recibida')}>Ya la recibí</button>
        </>} />
      )
      case 'recibida': return catando
        ? <FormCata guardando={enviando} toast={toast} onCerrar={() => setCatando(false)} onGuardar={c => void hacer(() => catarMuestra(m.id, c), 'Cata guardada')} />
        : <Ahora t="Cata tu muestra"
          s={`Tienes hasta el ${formatFechaCorta(limiteCata(m).toISOString())} (${diasTxt(diasParaCatar(m))}) para catarla o descartarla. Si no, se descarta sola. Para ofertar por el lote, primero registra tu cata.`}
          botones={<>{descartar}<button type="button" className="nx-btn pri" onClick={() => setCatando(true)}>Registrar cata</button></>} />
      case 'catada': {
        // Solo hay una negociación abierta por lote: si ya existe, el botón lo dice y lleva a ella.
        const enCurso = ofertas?.find(c => c.productoId === m.loteId && estaAbierta(c))
        return <Ahora t={enCurso ? 'Ya tienes una oferta en curso por este lote' : '¿Te convenció el lote?'}
          s={enCurso ? 'Sigue esa negociación o descarta la muestra para liberar un cupo.' : !features.cotizaciones ? 'Puedes comprar el lote desde el catálogo o descartar la muestra para liberar un cupo.' : 'Haz una oferta al caficultor o descarta la muestra para liberar un cupo.'}
          botones={!enCurso && !features.cotizaciones ? descartar : <>{descartar}<button type="button" className="nx-btn pri" disabled={ofertas === null}
            onClick={() => navigate(enCurso ? rutaOferta(enCurso.id) : rutaOfertarLote(m.loteId))}>{enCurso ? 'Ver mi oferta en curso' : 'Hacer oferta'}</button></>} />
      }
      case 'ofertada': return <OfertasDeMuestra m={m} rol="neg" ofertas={ofertas}
        onAbrir={c => navigate(rutaOferta(c.id, m.id))} onTodas={() => navigate(RUTA_OFERTAS_NEGOCIO)} />
      case 'declinada': return <Ahora t={m.motivoDeclinacion === SIN_RESPUESTA ? 'El caficultor no respondió a tiempo' : 'El caficultor no puede enviarla'}
        s={`${m.motivoDeclinacion && m.motivoDeclinacion !== SIN_RESPUESTA ? `Motivo: ${m.motivoDeclinacion}. ` : ''}No se te cobró nada.`}
        botones={<button type="button" className="nx-btn pri" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>Buscar otro lote</button>} />
      case 'cancelada': return <Ahora t="Cancelaste esta solicitud" s="No se te cobró nada." />
      default: return <Ahora t="Muestra descartada" s="Ya no ocupa uno de tus cupos." />
    }
  }

  function vistaActual(): React.ReactNode {
    if (error) return <div className="nx-vacio">No se pudieron cargar tus muestras. Recarga la página en un momento.</div>
    if (!muestras) return <div className="nx-vacio" role="status">Cargando…</div>
    if (loteId) {
      if (lote === null) return <div className="nx-vacio">Este lote ya no está en el catálogo.<br /><button type="button" className="nx-btn" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>Buscar otro lote</button></div>
      if (!lote) return <div className="nx-vacio" role="status">Cargando…</div>
      return <SolicitarMuestra key={lote.id} lote={lote} muestras={muestras} usuario={usuario} usuarioId={usuarioId} log={log} enviando={enviando} onEnviar={s => void enviar(lote, s)} />
    }
    if (vista) {
      const m = muestras.find(x => x.id === vista)
      if (!m) return <div className="nx-vacio">No encontramos esta muestra en tu cuenta.<br /><button type="button" className="nx-btn" onClick={() => navigate(RUTA_MUESTRAS_NEGOCIO)}>Ver mis muestras</button></div>
      return <DetalleMuestra m={m} rol="neg" onVolver={() => navigate(RUTA_MUESTRAS_NEGOCIO)}>{accion(m)}</DetalleMuestra>
    }
    return (
      <ListaMuestras rol="neg" muestras={muestras} ofertas={ofertas ?? []} filtro={filtro} onFiltro={setFiltro} onAbrir={m => navigate(rutaMuestra(m.id))}
        sub={`${cuposUsados(muestras)} de ${MAX_ACTIVAS} muestras activas`} vacio="Aún no tienes muestras. Elige un lote del catálogo para pedir una."
        boton={<button type="button" className="nx-btn pri" onClick={() => navigate(RUTA_NUEVA_OFERTA)}>Buscar un lote</button>} />
    )
  }

  return <div className="nx mu"><style>{OFERTAS_CSS + MUESTRAS_CSS}</style>{vistaActual()}</div>
}

const NegocioMuestras: React.FC<Props> = ({ usuarioId, isDemo = false, currentPath }) => (
  <NegocioLayout usuarioId={usuarioId} isDemo={isDemo} currentPath={currentPath}>
    <Contenido partes={currentPath.slice(RUTA_MUESTRAS_NEGOCIO.length).split('/').filter(Boolean).map(decodeURIComponent)} />
  </NegocioLayout>
)

export default NegocioMuestras

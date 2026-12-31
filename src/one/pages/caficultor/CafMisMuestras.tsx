/**
 * Muestras que le piden al caficultor (business-rules §10c). Mockup: tunay-wasi-docs/static/mockups/screens/caficultor-muestras.html
 *   /mis-muestras       lista
 *   /mis-muestras/:id   detalle: responder, registrar el envío y ver la cata
 */
import React, { useCallback, useEffect, useState } from 'react'
import { Ayuda } from '../../components/Ayuda'
import { navigate } from '@/router'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import { aceptarMuestra, declinarMuestra, enviarMuestra, fetchCotizacionesCaficultor, getMuestrasByCaficultor, MuestraError } from '../../service'
import { COURIERS, diasParaCatar, diasTxt, HORAS_RESPUESTA_MUESTRA, limiteCata, MOTIVOS_DECLINAR, pagoEnRevision, pesoTxt, SIN_RESPUESTA } from '../../muestras'
import type { CotizacionONE, Muestra } from '../../types'
import { formatFechaCorta } from '../consumo/_shared/pedidoB2C'
import { OFERTAS_CSS } from '../negocio/ofertas/estilos'
import { MUESTRAS_CSS } from '../negocio/muestras/estilos'
import { Ahora, copiarTexto, DetalleMuestra, ListaMuestras, OfertasDeMuestra } from '../negocio/muestras/piezas'

const RUTA = '/mis-muestras'
const rutaDe = (id: string) => `${RUTA}/${encodeURIComponent(id)}`
/** Agencia que eligió el negocio, si es una de las que se pueden registrar. */
const agenciaPref = (m: Muestra) => {
  const a = m.envio?.agenciaNombre?.toLowerCase()
  return (a && COURIERS.find(c => c.toLowerCase().includes(a) || a.includes(c.toLowerCase()))) || COURIERS[0]
}

const FormEnvio: React.FC<{ m: Muestra; enviando: boolean; onCerrar: () => void; onGuardar: (agencia: string, codigo: string) => void }> = ({ m, enviando, onCerrar, onGuardar }) => {
  const editar = m.estado === 'despachada'
  const [agencia, setAgencia] = useState(m.agenciaEnvio || agenciaPref(m))
  const [codigo, setCodigo] = useState(m.codigoTracking ?? '')
  const [error, setError] = useState('')
  return (
    <Ahora t={editar ? 'Editar código de envío' : 'Registrar envío'} s="El negocio verá la agencia y el código." botones={<>
      <button type="button" className="nx-btn" disabled={enviando} onClick={onCerrar}>Volver</button>
      <button type="button" className="nx-btn pri" disabled={enviando}
        onClick={() => { if (codigo.trim()) onGuardar(agencia, codigo.trim()); else setError('Escribe el código de seguimiento.') }}>{enviando ? 'Guardando…' : editar ? 'Guardar' : 'Despachar'}</button>
    </>}>
      <label className="nx-campo" style={{ marginTop: 12 }}>Agencia de envío
        <select className="nx-sel" value={agencia} onChange={e => setAgencia(e.target.value)}>{[...new Set([...COURIERS, agencia])].map(c => <option key={c}>{c}</option>)}</select>
      </label>
      <label className="nx-campo">Código de seguimiento
        <span className="nx-in mu-cod"><input maxLength={40} placeholder="Ej.: OL2026112800345" value={codigo} onChange={e => { setCodigo(e.target.value); setError('') }} /></span>
      </label>
      {error && <p className="nx-s nx-rojo" role="alert">{error}</p>}
    </Ahora>
  )
}

const MuestrasView: React.FC<{ muestraId?: string }> = ({ muestraId }) => {
  const { caficultorId, isDemo, setMuestras: setCtx, toast } = useCaficultorContext()
  const [muestras, setMuestras] = useState<Muestra[] | null>(null)
  const [ofertas, setOfertas] = useState<CotizacionONE[] | null>(null)
  const [error, setError] = useState(false)
  const [filtro, setFiltro] = useState('todas')
  const [form, setForm] = useState<'declinar' | 'envio' | null>(null)
  const [motivo, setMotivo] = useState(MOTIVOS_DECLINAR[0])
  const [enviando, setEnviando] = useState(false)

  const cargar = useCallback(async () => {
    const lista = isDemo ? [] : await getMuestrasByCaficultor(caficultorId)
    setMuestras(lista); setCtx(lista)
  }, [caficultorId, isDemo, setCtx])

  useEffect(() => {
    if (!caficultorId) return
    cargar().catch(e => { console.error('[CafMisMuestras] cargar', e); setError(true) })
    if (isDemo) setOfertas([])
    else fetchCotizacionesCaficultor(caficultorId).then(cs => setOfertas(cs.filter(c => c.rondas?.length))).catch(() => setOfertas([]))
    // El negocio paga y cata desde su cuenta: al volver a la pestaña se releen.
    const releer = () => { if (document.visibilityState === 'visible') cargar().catch(() => { /* queda lo que ya se veía */ }) }
    document.addEventListener('visibilitychange', releer)
    return () => document.removeEventListener('visibilitychange', releer)
  }, [cargar, caficultorId, isDemo])

  useEffect(() => { setForm(null); setMotivo(MOTIVOS_DECLINAR[0]); window.scrollTo({ top: 0 }) }, [muestraId])

  async function hacer(accion: () => Promise<unknown>, ok: string) {
    setEnviando(true)
    try {
      await accion()
      toast(ok)
      setForm(null)
      window.scrollTo({ top: 0 })
    } catch (e) {
      console.error('[CafMisMuestras]', e)
      toast(e instanceof MuestraError ? e.message : 'No se pudo guardar. Inténtalo de nuevo.', 'error')
    } finally {
      await cargar().catch(() => { /* queda lo que ya se veía */ })
      setEnviando(false)
    }
  }

  function accion(m: Muestra): React.ReactNode {
    const emp = m.buyerNombre || 'El negocio'
    if (form === 'declinar' && m.estado === 'pendiente') {
      return (
        <Ahora t="¿Declinar la solicitud?" s="No se le cobra nada al negocio." botones={<>
          <button type="button" className="nx-btn" disabled={enviando} onClick={() => setForm(null)}>No, volver</button>
          <button type="button" className="nx-btn no" disabled={enviando} onClick={() => void hacer(() => declinarMuestra(m.id, motivo), 'Solicitud declinada')}>Sí, declinar</button>
        </>}>
          <label className="nx-campo" style={{ marginTop: 12 }}>Motivo, lo verá el negocio
            <select className="nx-sel" value={motivo} onChange={e => setMotivo(e.target.value)}>{MOTIVOS_DECLINAR.map(x => <option key={x}>{x}</option>)}</select>
          </label>
        </Ahora>
      )
    }
    if (form === 'envio' && (m.estado === 'preparando' || m.estado === 'despachada')) {
      return <FormEnvio m={m} enviando={enviando} onCerrar={() => setForm(null)}
        onGuardar={(a, c) => void hacer(() => enviarMuestra(m.id, a, c), m.estado === 'despachada' ? 'Código actualizado' : `Muestra enviada a ${emp}`)} />
    }
    switch (m.estado) {
      case 'pendiente': return (
        <Ahora t={`${emp} espera tu respuesta`} s={`Responde en un máximo de ${HORAS_RESPUESTA_MUESTRA} h. Si aceptas, el negocio paga y recién entonces la preparas.`} botones={<>
          <button type="button" className="nx-btn no" disabled={enviando} onClick={() => setForm('declinar')}>Declinar solicitud</button>
          <button type="button" className="nx-btn pri" disabled={enviando} onClick={() => void hacer(() => aceptarMuestra(m.id), 'Solicitud aceptada')}>Aceptar solicitud</button>
        </>} />
      )
      case 'por_pagar': return <Ahora t="Aceptaste la solicitud"
        s={pagoEnRevision(m) ? 'No la envíes todavía. El negocio ya envió su pago y lo estamos verificando.' : `No la envíes todavía. Verás aquí cuando ${emp} pague.`} />
      case 'preparando': return <Ahora t="Prepara la muestra" s={`El negocio ya pagó. Alista ${pesoTxt(m.pesoGramos)} de ${m.loteNombre} y registra el envío.`}
        botones={<button type="button" className="nx-btn pri" onClick={() => setForm('envio')}>Registrar envío</button>} />
      case 'despachada': return <Ahora t="La muestra está en camino" s={`${m.agenciaEnvio ?? 'Agencia'} · Código ${m.codigoTracking ?? '—'}`} botones={<>
        {m.codigoTracking && <button type="button" className="nx-btn" onClick={() => copiarTexto(m.codigoTracking!, toast)}>Copiar código</button>}
        <button type="button" className="nx-btn" onClick={() => setForm('envio')}>Editar código</button>
      </>} />
      case 'recibida': return <Ahora t={`${emp} ya tiene tu muestra`}
        s={`Tiene hasta el ${formatFechaCorta(limiteCata(m).toISOString())} (${diasTxt(diasParaCatar(m))}) para catarla. Después de la cata puede hacerte una oferta.`} />
      case 'catada': return <Ahora t={`${emp} ya cató tu muestra`} s="Abajo ves el resultado. Ahora puede hacerte una oferta o descartarla." />
      case 'ofertada': return <OfertasDeMuestra m={m} rol="caf" ofertas={ofertas}
        onAbrir={c => navigate(`/mis-ofertas?muestra=${encodeURIComponent(m.id)}&oferta=${encodeURIComponent(c.id)}`)} onTodas={() => navigate('/mis-ofertas')} />
      case 'declinada': return m.motivoDeclinacion === SIN_RESPUESTA
        ? <Ahora t="La solicitud venció" s={`Pasaron ${HORAS_RESPUESTA_MUESTRA} h sin tu respuesta. La muestra volvió a estar disponible.`} />
        : <Ahora t="Declinaste esta solicitud" s={`${m.motivoDeclinacion ? `Motivo: ${m.motivoDeclinacion}. ` : ''}El negocio ya lo ve en su cuenta.`} />
      case 'cancelada': return <Ahora t={`${emp} canceló la solicitud`} s="No tienes que enviar nada." />
      default: return <Ahora t="Cerrada sin oferta" s={`${emp} no siguió con este lote.`} />
    }
  }

  function vista(): React.ReactNode {
    if (error) return <div className="nx-vacio">No se pudieron cargar tus muestras. Recarga la página en un momento.</div>
    if (!muestras) return <div className="nx-vacio" role="status">Cargando…</div>
    if (muestraId) {
      const m = muestras.find(x => x.id === muestraId)
      if (!m) return <div className="nx-vacio">No encontramos esta muestra en tu cuenta.<br /><button type="button" className="nx-btn" onClick={() => navigate(RUTA)}>Ver mis muestras</button></div>
      return <DetalleMuestra m={m} rol="caf" onVolver={() => navigate(RUTA)}>{accion(m)}</DetalleMuestra>
    }
    const n = muestras.filter(m => m.estado === 'pendiente').length
    return (
      <ListaMuestras rol="caf" muestras={muestras} ofertas={ofertas ?? []} filtro={filtro} onFiltro={setFiltro} onAbrir={m => navigate(rutaDe(m.id))}
        sub={n ? `${n} por responder` : 'Nada por responder'} vacio="Aún no te han pedido muestras."
        boton={<button type="button" className="nx-btn pri" onClick={() => navigate('/mis-lotes')}>Ver mis lotes</button>} />
    )
  }

  return <div className="nx mu" style={{ margin: 0 }}><style>{OFERTAS_CSS + MUESTRAS_CSS}</style>{vista()}<Ayuda k="muestra" /></div>
}

const CafMisMuestras: React.FC<{ caficultorId: string; isDemo?: boolean; muestraId?: string }> = ({ caficultorId, isDemo = false, muestraId }) => (
  <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="muestras">
    <MuestrasView muestraId={muestraId} />
  </CafLayout>
)

export default CafMisMuestras

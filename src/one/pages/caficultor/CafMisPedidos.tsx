import React, { useEffect, useState, type ReactNode } from 'react'
import { Ayuda } from '../../components/Ayuda'
import { NavIcon } from '@/shared/NavIcon'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import type { AgenciaONE, PedidoONE, LogisticaStatusONE, PagoCaficultorONE, ReclamoONE, TipoReclamo, EstadoReclamo } from '../../types'
import { db } from '../../../shared/firebase'
import { doc, getDoc, onSnapshot, serverTimestamp, updateDoc } from 'firebase/firestore'
import { ONE_COLLECTIONS, ONE_CONFIG, calcularComision, superaUmbralSeguro } from '../../config'
import { obtenerComisionPct } from '../../comision'
import { idPagoCaficultor, fetchReclamoById, responderReclamo } from '../../service'
import { agenciaLabel } from '../consumo/_shared/pedidoB2C'
import { subirArchivoPedido } from '../../archivosPrivados'
import { avisarPedido } from '../../avisosPedido'
import { EnlaceArchivo, ImagenArchivo } from '../../components/EnlaceArchivo'
import { CamposGuia } from '../../components/CamposGuia'
import { ComoEnviar } from '../../components/ComoEnviar'
import { modalidadPedido } from '../../envio'
import { GUIA_VACIA, leerGuia, agenciaDeGuia, type GuiaForm } from '../../guia'

// ─── Tipos ────────────────────────────────────────────────────────────────────
type FiltroEstado = 'todos' | 'despachar' | 'transito' | 'entregado' | 'reclamo'

/** Un pedido con reclamo abierto (o ya resuelto) no se trata como "por despachar". */
function tieneReclamo(p: PedidoONE): boolean {
  return p.logisticaStatus === 'en_disputa' || Boolean(p.disputaId)
}

/** Reclamo todavía sin resolver: el pedido se lista en "Reclamos". Uno resuelto vuelve a su estado normal. */
function reclamoActivo(p: PedidoONE): boolean {
  return tieneReclamo(p) && !p.resolucionDisputa
}

const TIPO_RECLAMO_LABEL: Record<TipoReclamo, string> = {
  producto_danado: 'El café llegó dañado',
  cantidad_incorrecta: 'Faltan unidades o kilos',
  producto_incorrecto: 'Llegó otro producto',
  calidad_no_corresponde: 'La calidad no corresponde',
  'entrega_tardía': 'La entrega se demoró',
  otro: 'Otro problema',
}

function estadoReclamoLabel(e: EstadoReclamo | undefined): string {
  switch (e) {
    case 'RESUELTO_COMPRADOR':
    case 'RESUELTO_FAVOR':     return 'Resuelto a favor del comprador'
    case 'RESUELTO_PARCIAL':   return 'Resuelto con acuerdo parcial'
    case 'RESUELTO_CAFICULTOR':
    case 'CERRADO':            return 'Resuelto a tu favor'
    case 'ESPERANDO_INFO':     return 'TunayWasi pidió más información al comprador'
    case 'DECISION_PENDIENTE':
    case 'EJECUCION_FINANCIERA': return 'Decisión tomada, en ejecución'
    default:                   return 'En revisión por TunayWasi'
  }
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
/** Pedido con varios caficultores: cada uno despacha lo suyo (enviosCaficultor[uid]). */
function esMultiCaficultor(p: PedidoONE): boolean {
  return (p.caficultorIds?.length ?? 0) > 1
}

/** Estado del envío de este caficultor: en un pedido de varios, el suyo; si no, el del pedido. */
function logisticaDe(p: PedidoONE, caficultorId?: string): PedidoONE['logisticaStatus'] {
  if (p.logisticaStatus === 'entregado' || p.logisticaStatus === 'resuelto_ok') return p.logisticaStatus
  if (caficultorId && esMultiCaficultor(p)) {
    const propio = p.enviosCaficultor?.[caficultorId]?.logisticaStatus
    return propio === 'en_agencia' || propio === 'entregado' ? propio : 'preparando'
  }
  return p.logisticaStatus
}

function logisticaParaFiltro(p: PedidoONE, caficultorId?: string): FiltroEstado {
  if (reclamoActivo(p)) return 'reclamo'
  const ls = logisticaDe(p, caficultorId)
  if (ls === 'resuelto_ok') return 'entregado'
  if (ls === 'entregado') return 'entregado'
  if (ls === 'en_agencia') return 'transito'
  return 'despachar'
}

function estadoPill(p: PedidoONE, caficultorId?: string): { label: string; cls: string } {
  const f = logisticaParaFiltro(p, caficultorId)
  if (f === 'reclamo')   return { label: '⚠ Reclamo',        cls: 'red' }
  if (f === 'transito')  return { label: '🚚 En tránsito',   cls: 'blue' }
  if (f === 'entregado') return { label: '✅ Entregado',      cls: 'green' }
  return                        { label: '📦 Por despachar', cls: 'orange' }
}

function pillStyle(cls: string): React.CSSProperties {
  if (cls === 'red')    return { background: 'rgba(239,68,68,.08)', color: '#ef4444',          border: '1px solid rgba(239,68,68,.25)' }
  if (cls === 'blue')   return { background: 'rgba(112,144,192,.1)', color: '#7090c0',          border: '1px solid rgba(112,144,192,.2)' }
  if (cls === 'green')  return { background: 'rgba(143,175,138,.1)', color: 'var(--tw-sage)',   border: '1px solid rgba(143,175,138,.2)' }
  return                       { background: 'rgba(201,110,75,.1)',  color: 'var(--tw-terra)',  border: '1px solid rgba(201,110,75,.2)' }
}

function fmtMonto(cents: number) {
  return `S/. ${(cents / 100).toFixed(2)}`
}

function fmtFecha(ts: unknown): string {
  if (!ts) return ''
  let d: Date
  if (ts && typeof (ts as { toDate?: unknown }).toDate === 'function') {
    d = (ts as { toDate: () => Date }).toDate()
  } else {
    d = new Date(ts as string | number)
  }
  if (isNaN(d.getTime())) return ''
  const hoy = new Date()
  if (d.toDateString() === hoy.toDateString()) return 'Hoy'
  return d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
}

// ─── Stepper ─────────────────────────────────────────────────────────────────
const STEPS = [
  { id: 'nuevo',      label: 'Pedido recibido' },
  { id: 'confirmado', label: 'Pago confirmado' },
  { id: 'despachado', label: 'En tránsito' },
  { id: 'entregado',  label: 'Entregado' },
]

function stepIndexFor(p: PedidoONE): number {
  if (p.logisticaStatus === 'entregado') return 3
  if (p.logisticaStatus === 'en_agencia' || (tieneReclamo(p) && p.codigoAgencia)) return 2
  if (p.pagoStatus === 'verificado') return 1
  return 0
}

const Stepper: React.FC<{ pedido: PedidoONE }> = ({ pedido }) => {
  const idx = stepIndexFor(pedido)
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', flex: '1 1 100%', marginTop: 4 }}>
      {STEPS.map((s, i) => {
        const done    = i < idx
        const current = i === idx
        return (
          <div key={s.id} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', position: 'relative' }}>
            {i < STEPS.length - 1 && (
              <div style={{
                position: 'absolute', top: 5, left: '50%', right: '-50%', height: 2,
                background: done ? 'var(--tw-sage)' : 'var(--tw-border)',
              }} />
            )}
            <div style={{
              width: 10, height: 10, borderRadius: '50%', position: 'relative', zIndex: 1, flexShrink: 0,
              background: done ? 'var(--tw-sage)' : current ? 'var(--tw-terra)' : 'var(--tw-border)',
              boxShadow: current ? '0 0 0 3px rgba(201,110,75,.2)' : undefined,
            }} />
            <div style={{
              fontSize: 10, marginTop: 5, padding: '0 3px', textAlign: 'center', lineHeight: 1.25,
              color: done ? 'var(--tw-sage)' : current ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
              fontWeight: (done || current) ? 700 : 400,
            }}>
              {s.label}
            </div>
          </div>
        )
      })}
    </div>
  )
}

// ─── Tarjeta de pedido (lista) ────────────────────────────────────────────────
const PedidoCard: React.FC<{ pedido: PedidoONE; caficultorId: string; onClick: () => void }> = ({ pedido, caficultorId, onClick }) => {
  const [hovered, setHovered] = useState(false)
  const pill = estadoPill(pedido, caficultorId)
  const filtro = logisticaParaFiltro(pedido, caficultorId)
  const primerItem = pedido.items[0]
  const qty = pedido.items.reduce((s, i) => s + i.qty, 0)
  const qtyLabel = `${qty} ${qty === 1 ? 'unidad' : 'unid.'}`
  // Sin despachar aún: la agencia que eligió el comprador en el checkout.
  const agenciaTexto = agenciaLabel(pedido.agencia ?? pedido.envioDetalle?.[caficultorId]?.agencia as AgenciaONE | undefined) || '—'
  const trackingLabel = pedido.codigoAgencia ? ` · ${pedido.codigoAgencia}` : ''
  const subLabel = `${qtyLabel} · ${agenciaTexto}${trackingLabel}`
  const estaEnDisputa = reclamoActivo(pedido)

  function handleAccionClick(e: React.MouseEvent) {
    e.stopPropagation()
    onClick()
  }

  const esperaPago = pedido.pagoStatus !== 'verificado'
  const accionBtn = !estaEnDisputa && filtro === 'despachar' && esperaPago
    ? (
      <span style={{
        padding: '7px 12px', borderRadius: 9, border: '1px solid var(--tw-border)',
        color: 'var(--tw-text-muted)', fontSize: 10, fontWeight: 700, fontFamily: 'Montserrat, sans-serif',
      }}>
        🕐 Esperando pago
      </span>
    )
    : !estaEnDisputa && filtro === 'despachar'
    ? (
      <button onClick={handleAccionClick} style={{
        padding: '7px 14px', borderRadius: 9, border: 'none',
        background: 'var(--tw-terra)', color: '#fff',
        fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
      }}>
        Ingresar tracking →
      </button>
    )
    : estaEnDisputa
    ? (
      <button onClick={handleAccionClick} style={{
        padding: '7px 14px', borderRadius: 9,
        background: 'rgba(239,68,68,.08)', color: '#ef4444',
        border: '1px solid rgba(239,68,68,.25)',
        fontSize: 10, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
      }}>
        ⚠️ Ver Reclamo
      </button>
    )
    : (
      <button onClick={handleAccionClick} style={{
        padding: '7px 14px', borderRadius: 9,
        border: '1px solid var(--tw-border)', background: 'transparent',
        color: 'var(--tw-text-muted)', fontSize: 10, fontWeight: 600,
        cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
      }}>
        Ver detalle
      </button>
    )

  return (
    <div
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        background: 'var(--tw-card)', border: `1px solid ${hovered ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
        borderRadius: 14, padding: '14px 16px', marginBottom: 10, cursor: 'pointer',
        transition: 'border-color .15s, box-shadow .15s',
        boxShadow: hovered ? '0 2px 12px rgba(201,110,75,.1)' : undefined,
      }}
    >
      <div className="po-cab" style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: 'var(--tw-text)' }}>{pedido.id}</span>
        <span style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginLeft: 4 }}>· {pedido.negocioNombre}</span>
        <span style={{
          display: 'inline-flex', alignItems: 'center', gap: 4,
          padding: '3px 9px', borderRadius: 10, fontSize: 9, fontWeight: 700,
          ...pillStyle(pill.cls),
        }}>
          {pill.label}
        </span>
        <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginLeft: 'auto' }}>
          {fmtFecha((pedido as unknown as Record<string, unknown>).creadoEn)}
        </span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
        <div style={{
          width: 34, height: 34, borderRadius: 9, background: 'rgba(201,110,75,.08)',
          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0,
        }}>☕</div>
        <div>
          <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>
            {primerItem?.productoNombre ?? '—'}
            {pedido.items.length > 1 ? ` +${pedido.items.length - 1} más` : ''}
          </div>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 1 }}>{subLabel}</div>
        </div>
      </div>

      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        borderTop: '1px solid var(--tw-border)', paddingTop: 10,
      }}>
        <span style={{ fontSize: 15, fontWeight: 800, color: 'var(--tw-terra)' }}>
          {fmtMonto(pedido.totalCents)}
        </span>
        {accionBtn}
      </div>
    </div>
  )
}

// ─── Vista detalle ────────────────────────────────────────────────────────────
interface DetalleProps {
  pedido: PedidoONE
  caficultorId: string
  onVolver: () => void
}

const DetallePedido: React.FC<DetalleProps> = ({ pedido, caficultorId, onVolver }) => {
  // Lo que eligió el comprador en el checkout (SHP-03): modalidad, agencia y si el envío es gratis.
  const envioElegido = pedido.envioDetalle?.[caficultorId]
  const [agencia, setAgencia] = useState<string>(agenciaDeGuia(pedido.agencia ?? envioElegido?.agencia ?? 'olva'))
  const [guiaForm, setGuiaForm] = useState<GuiaForm>(GUIA_VACIA)
  const [guardando, setGuardando] = useState(false)
  // Seguro de carga y embalaje al despachar (SEG-05/06/07)
  // Solo se pide elegir mientras el seguro esté PENDIENTE; si ya se resolvió, las reglas no dejan cambiarlo.
  const seguro = pedido.seguroCarga?.estado === 'PENDIENTE' ? pedido.seguroCarga : undefined
  const productosCents = pedido.subtotalCents ?? pedido.totalCents
  const avisoB2C = !pedido.seguroCarga && pedido.rolComprador !== 'buyer_b2b' && superaUmbralSeguro(productosCents)
  const [opcionSeguro, setOpcionSeguro] = useState<'DECLARADO' | 'SIN_SERVICIO' | null>(null)
  const [fotoGuiaUrl, setFotoGuiaUrl] = useState('')
  const [fotoEmbalajeUrl, setFotoEmbalajeUrl] = useState('')
  const [declareValor, setDeclareValor] = useState(false)
  const [subiendoDesp, setSubiendoDesp] = useState<'guia' | 'embalaje' | null>(null)
  const [despachoError, setDespachoError] = useState('')

  const filtro = logisticaParaFiltro(pedido, caficultorId)
  // El monto sale del cobro real del caficultor (su parte del pedido y la comisión que quedó guardada).
  // Mientras no exista el cobro (pago aún no verificado), se estima con la comisión vigente de config.ts.
  const [pago, setPago] = useState<PagoCaficultorONE | null>(null)
  useEffect(() => {
    let vivo = true
    getDoc(doc(db, ONE_COLLECTIONS.PAGOS_CAFICULTOR, idPagoCaficultor(pedido.id, caficultorId)))
      .then(snap => { if (vivo && snap.exists()) setPago({ id: snap.id, ...snap.data() } as PagoCaficultorONE) })
      .catch(() => { /* sin cobro todavía o sin permiso: se usa la estimación */ })
    return () => { vivo = false }
  }, [pedido.id, caficultorId])
  const [pctVigente, setPctVigente] = useState<number | undefined>(undefined)
  useEffect(() => { obtenerComisionPct().then(setPctVigente) }, [])
  const bruto = pago?.montoBrutoCents ?? (pedido.totalCents - (pedido.seguroCarga?.montoCents ?? 0))
  const estimado = calcularComision(bruto, pago?.comisionPct ?? pctVigente)
  const neto  = pago?.montoNetoCents ?? estimado.netoCents
  const com   = bruto - neto
  const pct   = pago?.comisionPct ?? (bruto > 0 ? Math.round(com * 10000 / bruto) / 100 : estimado.porcentaje)
  const stepIdx = stepIndexFor(pedido)
  const stateObj = STEPS[stepIdx]
  const enReclamo = tieneReclamo(pedido)

  const [reclamo, setReclamo] = useState<ReclamoONE | null>(null)
  const [reclamoError, setReclamoError] = useState(false)
  useEffect(() => {
    if (!pedido.disputaId) return
    let vivo = true
    fetchReclamoById(pedido.disputaId)
      .then(r => { if (vivo) setReclamo(r) })
      .catch(() => { if (vivo) setReclamoError(true) })
    return () => { vivo = false }
  }, [pedido.disputaId])

  // ── Versión del caficultor ────────────────────────────────────────────────
  const MAX_FOTOS_RESPUESTA = 3
  const [respDesc, setRespDesc] = useState('')
  const [respFotos, setRespFotos] = useState<string[]>([])
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [enviandoResp, setEnviandoResp] = useState(false)
  const [respError, setRespError] = useState('')
  const plazoMs = reclamo?.plazoRespuestaCaficultorAt ? new Date(reclamo.plazoRespuestaCaficultorAt).getTime() : null
  const plazoVencido = plazoMs !== null && Date.now() > plazoMs
  const reclamoAbierto = Boolean(reclamo) && !reclamo?.estado?.startsWith('RESUELTO') && reclamo?.estado !== 'CERRADO'
  const puedeResponder = reclamoAbierto && !reclamo?.respuestaCaficultor && !plazoVencido

  async function onSubirFotoRespuesta(file: File | undefined) {
    if (!file) return
    if (respFotos.length >= MAX_FOTOS_RESPUESTA) return
    setSubiendoFoto(true); setRespError('')
    try {
      const url = await subirArchivoPedido(file, pedido.negocioId, caficultorId)
      setRespFotos(prev => [...prev, url])
    } catch (err) {
      console.error('[CafMisPedidos] foto respuesta:', err)
      setRespError('No se pudo subir la foto. Inténtalo de nuevo.')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function onEnviarRespuesta() {
    if (!reclamo || !pedido.disputaId) return
    if (respDesc.trim().length < 20) { setRespError('Cuéntanos un poco más (mínimo 20 caracteres).'); return }
    if (respFotos.length === 0) { setRespError('Agrega al menos una foto que lo muestre.'); return }
    setEnviandoResp(true); setRespError('')
    try {
      await responderReclamo(pedido.disputaId, { descripcion: respDesc.trim(), fotosUrls: respFotos }, caficultorId)
      setReclamo({
        ...reclamo,
        respuestaCaficultor: { descripcion: respDesc.trim(), fotosUrls: respFotos, respondidoPor: caficultorId, respondidoAt: new Date().toISOString() },
      })
    } catch (err) {
      console.error('[CafMisPedidos] respuesta reclamo:', err)
      setRespError('No se pudo enviar tu versión. Si el plazo ya venció, escríbenos por soporte.')
    } finally {
      setEnviandoResp(false)
    }
  }

  async function subirFoto(file: File | undefined, cual: 'guia' | 'embalaje') {
    if (!file) return
    setSubiendoDesp(cual); setDespachoError('')
    try {
      const url = await subirArchivoPedido(file, pedido.negocioId, caficultorId)
      if (cual === 'guia') setFotoGuiaUrl(url); else setFotoEmbalajeUrl(url)
    } catch {
      setDespachoError('No se pudo subir la foto. Intenta de nuevo.')
    } finally {
      setSubiendoDesp(null)
    }
  }

  async function despacharPedido() {
    // Sin pago verificado no se despacha (las reglas de Firestore también lo exigen).
    if (pedido.pagoStatus !== 'verificado') return
    // Con un reclamo abierto, el tracking no se toca: cambiar a en_agencia borraría la marca de reclamo.
    if (enReclamo) return
    // Pedido B2B con seguro de carga: subir la guía con valor declarado o marcar que la agencia no lo ofrece.
    if (seguro) {
      if (!opcionSeguro) { setDespachoError('Indica si declaraste el valor del seguro de carga.'); return }
      if (opcionSeguro === 'DECLARADO' && !fotoGuiaUrl) { setDespachoError('Sube la foto de la guía donde se vea el valor declarado.'); return }
    }
    const guia = leerGuia(agencia, guiaForm, envioElegido?.tipo !== 'domicilio')
    if (!guia.ok) { setDespachoError(guia.error); return }
    setGuardando(true); setDespachoError('')
    try {
      const ahora = new Date().toISOString()
      // En un pedido de varios caficultores cada uno guarda su envío; el pedido pasa a "en agencia"
      // recién cuando todos despacharon.
      const multi = esMultiCaficultor(pedido)
      const otrosListos = (pedido.caficultorIds ?? []).filter(id => id !== caficultorId)
        .every(id => ['en_agencia', 'entregado'].includes(pedido.enviosCaficultor?.[id]?.logisticaStatus ?? ''))
      const todosDespacharon = !multi || otrosListos
      await updateDoc(doc(db, 'one_pedidos', pedido.id), {
        ...(todosDespacharon ? { logisticaStatus: 'en_agencia' as LogisticaStatusONE, enAgenciaAt: ahora } : {}),
        ...(!multi ? { agencia, codigoAgencia: guia.datos.codigoAgencia } : {}),
        [`enviosCaficultor.${caficultorId}`]: {
          agencia, ...guia.datos, logisticaStatus: 'en_agencia', enAgenciaAt: ahora,
          ...(fotoEmbalajeUrl ? { fotoEmbalajeUrl } : {}),
        },
        updatedAt: serverTimestamp(),
        ...(fotoEmbalajeUrl ? { fotoEmbalajeUrl } : {}),
        ...(seguro && opcionSeguro ? {
          'seguroCarga.estado': opcionSeguro,
          'seguroCarga.resueltoAt': ahora,
          ...(opcionSeguro === 'DECLARADO' ? { 'seguroCarga.fotoGuiaUrl': fotoGuiaUrl } : {}),
        } : {}),
        ...(avisoB2C && declareValor ? { valorDeclaradoEnAgencia: true, valorDeclaradoAt: ahora } : {}),
      })
      void avisarPedido('despachado', pedido.id)
    } catch {
      setDespachoError('No se pudo despachar el pedido. Intenta de nuevo.')
    } finally {
      setGuardando(false)
    }
  }

  const fotoInput = (cual: 'guia' | 'embalaje', label: string, url: string) => (
    <div style={{ marginBottom: 10 }}>
      <label style={inpLabel}>{label}</label>
      {url
        ? <div style={{ fontSize: 11, color: 'var(--tw-sage)' }}>✓ Foto subida · <EnlaceArchivo url={url} style={{ color: 'var(--tw-sage)' }}>ver</EnlaceArchivo></div>
        : <input type="file" accept="image/*" disabled={subiendoDesp !== null}
            onChange={e => subirFoto(e.target.files?.[0], cual)} style={{ fontSize: 11, color: 'var(--tw-text-muted)' }} />}
      {subiendoDesp === cual && <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>Subiendo…</div>}
    </div>
  )
  const avisoBox: React.CSSProperties = {
    margin: '4px 0 12px', padding: 10, borderRadius: 9, fontSize: 11, lineHeight: 1.5,
    background: 'rgba(212,168,0,.07)', border: '1px solid rgba(212,168,0,.25)', color: 'var(--tw-text)',
  }

  const detRow = (label: string, val: React.ReactNode) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 6 }}>
      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>{label}</div>
      <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--tw-text)', textAlign: 'right', maxWidth: '65%' }}>{val}</div>
    </div>
  )

  const detCard = (children: React.ReactNode, extraStyle?: React.CSSProperties) => (
    <div style={{
      background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
      borderRadius: 14, padding: 18, marginBottom: 14, ...extraStyle,
    }}>
      {children}
    </div>
  )

  const secTitle = (text: string) => (
    <div style={{
      fontSize: 13, fontWeight: 700, color: 'var(--tw-text)',
      fontFamily: 'Cormorant Garamond, serif', marginBottom: 12,
      paddingBottom: 10, borderBottom: '1px solid var(--tw-border)',
    }}>
      {text}
    </div>
  )

  const btnPrimary: React.CSSProperties = {
    padding: '10px 18px', borderRadius: 10, border: 'none',
    background: 'var(--tw-terra)', color: '#fff',
    fontSize: 12, fontWeight: 700, cursor: 'pointer',
    fontFamily: 'Montserrat, sans-serif', width: '100%',
  }
  const btnSecondary: React.CSSProperties = {
    padding: '10px 18px', borderRadius: 10,
    border: '1px solid var(--tw-border)', background: 'transparent',
    color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', width: '100%', marginTop: 8,
  }
  const inpStyle: React.CSSProperties = {
    width: '100%', padding: '9px 12px', borderRadius: 9,
    border: '1px solid var(--tw-border)', background: 'var(--tw-bg)',
    color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
    boxSizing: 'border-box', outline: 'none', marginBottom: 10,
  }
  const inpLabel: React.CSSProperties = {
    fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)',
    textTransform: 'uppercase', letterSpacing: '.07em', display: 'block', marginBottom: 4,
  }

  const ganadoCard = (
    <div style={{
      background: 'rgba(143,175,138,.08)', border: '1.5px solid rgba(143,175,138,.25)',
      borderRadius: 14, padding: 16, marginTop: 14,
    }}>
      {detRow('Total pedido', fmtMonto(bruto))}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
        <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>Comisión TunayWasi ({pct}%)</div>
        <div style={{ fontSize: 11, fontWeight: 600, color: '#e95c5c' }}>− {fmtMonto(com)}</div>
      </div>
      <div style={{ height: 1, background: 'rgba(143,175,138,.25)', margin: '8px 0' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Tu ganancia neta</div>
        <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-sage)' }}>{fmtMonto(neto)}</div>
      </div>
    </div>
  )

  function rightPanel() {
    if (enReclamo) {
      const resuelto = Boolean(pedido.resolucionDisputa) || reclamo?.estado?.startsWith('RESUELTO') || reclamo?.estado === 'CERRADO'
      return <>{detCard(<>
        {secTitle(resuelto ? '⚖️ Reclamo resuelto' : '⚠ Reclamo en revisión')}
        {reclamo ? <>
          {detRow('Estado', estadoReclamoLabel(reclamo.estado))}
          {detRow('Motivo', TIPO_RECLAMO_LABEL[reclamo.tipo] ?? reclamo.tipo)}
          {reclamo.descripcion && (
            <p style={{ fontSize: 11, color: 'var(--tw-text)', lineHeight: 1.6, margin: '8px 0 10px', whiteSpace: 'pre-wrap' }}>
              “{reclamo.descripcion}”
            </p>
          )}
          {reclamo.fotosUrls?.length > 0 && (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 10 }}>
              {reclamo.fotosUrls.map((url, i) => (
                <EnlaceArchivo key={url} url={url}>
                  <ImagenArchivo url={url} alt={`Evidencia ${i + 1}`} style={{ width: 72, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--tw-border)' }} />
                </EnlaceArchivo>
              ))}
            </div>
          )}
        </> : (
          <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6, marginBottom: 10 }}>
            {reclamoError ? 'No pudimos cargar el detalle del reclamo.' : pedido.disputaId ? 'Cargando reclamo…' : 'El comprador reportó un problema con este pedido.'}
          </p>
        )}
        {reclamo && (
          <div style={{ borderTop: '1px solid var(--tw-border)', margin: '10px 0', paddingTop: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 6 }}>Tu versión</div>
            {reclamo.respuestaCaficultor ? (
              <>
                <p style={{ fontSize: 11, color: 'var(--tw-text)', lineHeight: 1.6, margin: '0 0 8px', whiteSpace: 'pre-wrap' }}>
                  “{reclamo.respuestaCaficultor.descripcion}”
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                  {reclamo.respuestaCaficultor.fotosUrls.map((url, i) => (
                    <EnlaceArchivo key={url} url={url}>
                      <ImagenArchivo url={url} alt={`Tu evidencia ${i + 1}`} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--tw-border)' }} />
                    </EnlaceArchivo>
                  ))}
                </div>
                <div style={{ fontSize: 10, color: 'var(--tw-sage)' }}>✓ Enviada el {fmtFecha(reclamo.respuestaCaficultor.respondidoAt)}. TunayWasi la revisará junto con la del comprador.</div>
              </>
            ) : puedeResponder ? (
              <>
                <p style={{ fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5, margin: '0 0 8px' }}>
                  Cuenta qué pasó y adjunta fotos del embalaje antes del despacho, la guía del courier o el lote.
                  {plazoMs !== null && <> Tienes hasta el <strong>{new Date(plazoMs).toLocaleString('es-PE', { weekday: 'short', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</strong>. Solo puedes enviarla una vez.</>}
                </p>
                <textarea
                  style={{ ...inpStyle, minHeight: 80, resize: 'vertical' }}
                  placeholder="Ej: el café salió sellado y en caja doble; adjunto la foto antes de entregarlo a Shalom."
                  value={respDesc}
                  onChange={e => setRespDesc(e.target.value)}
                />
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '4px 0 8px' }}>
                  {respFotos.map((url, i) => (
                    <ImagenArchivo key={url} url={url} alt={`Evidencia ${i + 1}`} style={{ width: 60, height: 60, objectFit: 'cover', borderRadius: 8, border: '1px solid var(--tw-border)' }} />
                  ))}
                  {respFotos.length < MAX_FOTOS_RESPUESTA && (
                    <label style={{ ...btnSecondary, width: 'auto', padding: '8px 12px', cursor: subiendoFoto ? 'wait' : 'pointer' }}>
                      {subiendoFoto ? 'Subiendo…' : `+ Foto (${respFotos.length}/${MAX_FOTOS_RESPUESTA})`}
                      <input type="file" accept="image/*" style={{ display: 'none' }} disabled={subiendoFoto}
                        onChange={e => { void onSubirFotoRespuesta(e.target.files?.[0]); e.target.value = '' }} />
                    </label>
                  )}
                </div>
                <Ayuda k="reclamo" />
                {respError && <div style={{ fontSize: 10, color: '#ef4444', marginBottom: 6 }}>{respError}</div>}
                <button style={{ ...btnPrimary, opacity: (enviandoResp || subiendoFoto) ? .6 : 1 }} disabled={enviandoResp || subiendoFoto} onClick={onEnviarRespuesta}>
                  {enviandoResp ? 'Enviando…' : 'Enviar mi versión'}
                </button>
              </>
            ) : reclamoAbierto ? (
              <div style={{ fontSize: 10, color: '#ef4444' }}>El plazo para responder venció. TunayWasi decidirá con la evidencia disponible.</div>
            ) : (
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)' }}>No enviaste tu versión.</div>
            )}
          </div>
        )}
        {detRow('Agencia', agenciaLabel(pedido.agencia) || '—')}
        {detRow('Tracking', <span style={{ fontFamily: 'monospace' }}>{pedido.codigoAgencia ?? '—'}</span>)}
        <div style={{
          marginTop: 12, padding: 10,
          background: 'rgba(239,68,68,.06)', border: '1px solid rgba(239,68,68,.2)',
          borderRadius: 9, fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.5,
        }}>
          {resuelto
            ? (pedido.resolucionDisputa?.estado === 'RESUELTO_COMPRADOR'
                ? `TunayWasi resolvió a favor del comprador${pedido.resolucionDisputa.refundPct !== undefined ? ` con reembolso del ${pedido.resolucionDisputa.refundPct}%` : ''}. Tu cobro se ajustó en Mis Cobros.`
                : 'TunayWasi resolvió a tu favor. Tu cobro sigue el flujo normal de pago en Mis Cobros.')
            : 'Tu pago queda retenido mientras TunayWasi revisa el reclamo. El envío no se puede modificar.'}
        </div>
      </>)}{ganadoCard}</>
    }

    if (filtro === 'despachar' && pedido.pagoStatus !== 'verificado') {
      return <>{detCard(<>
        {secTitle('🕐 Esperando pago')}
        <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6, marginBottom: 14 }}>
          Despacha cuando TunayWasi verifique el pago del comprador. El pedido pasará a listo para despachar aquí mismo.
        </p>
      </>)}{ganadoCard}</>
    }

    if (filtro === 'despachar') {
      return <>{detCard(<>
        <ComoEnviar pedido={pedido} caficultorId={caficultorId} />
        {secTitle('🚚 Registrar guía de envío')}
        <CamposGuia
          fija={!!envioElegido?.agencia} recojo={envioElegido?.tipo !== 'domicilio'} caficultorId={caficultorId}
          agencia={agencia} onAgencia={a => { setAgencia(a); setGuiaForm(GUIA_VACIA); setDespachoError('') }}
          valor={guiaForm} onCambio={setGuiaForm} inputStyle={inpStyle} labelStyle={inpLabel}
        />
        {seguro && (<>
          <div style={avisoBox}>
            🛡️ Este pedido incluye Seguro de carga: el comprador pagó <b>S/ {(seguro.montoCents / 100).toFixed(2)}</b>.
            Declara el valor (S/ {(productosCents / 100).toFixed(2)}) en ventanilla y sube la foto de la guía donde se vea.
            Ese monto se suma a tu liquidación.
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--tw-text)', marginBottom: 8, cursor: 'pointer' }}>
            <input type="radio" name="seguro" checked={opcionSeguro === 'DECLARADO'} onChange={() => setOpcionSeguro('DECLARADO')} />
            Declaré el valor en agencia
          </label>
          {opcionSeguro === 'DECLARADO' && fotoInput('guia', 'Foto de la guía con el valor declarado', fotoGuiaUrl)}
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--tw-text)', marginBottom: 10, cursor: 'pointer' }}>
            <input type="radio" name="seguro" checked={opcionSeguro === 'SIN_SERVICIO'} onChange={() => setOpcionSeguro('SIN_SERVICIO')} />
            Agencia sin servicio de valor declarado
          </label>
          {opcionSeguro === 'SIN_SERVICIO' && (
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 10 }}>
              El seguro se le devuelve al comprador y no se suma a tu liquidación.
            </div>
          )}
        </>)}
        {avisoB2C && (<>
          <div style={avisoBox}>
            🛡️ Protege tu venta: para pedidos de S/ {(ONE_CONFIG.UMBRAL_SEGURO_CARGA_CENTS / 100).toFixed(0)} o más te recomendamos declarar el valor
            (S/ {(productosCents / 100).toFixed(2)}) en ventanilla de Olva/Shalom y embalar en doble saco/bolsa sellada.
            Si la mercadería se daña sin valor declarado, el reembolso al comprador se descuenta de tu cobro.
          </div>
          <label style={{ display: 'flex', gap: 8, alignItems: 'center', fontSize: 12, color: 'var(--tw-text)', marginBottom: 10, cursor: 'pointer' }}>
            <input type="checkbox" checked={declareValor} onChange={e => setDeclareValor(e.target.checked)} />
            Declaré el valor en agencia
          </label>
        </>)}
        {fotoInput('embalaje', 'Foto del paquete embalado (opcional, te protege en un reclamo)', fotoEmbalajeUrl)}
        {despachoError && <div style={{ fontSize: 11, color: 'var(--tw-red, #e74c3c)', marginBottom: 8 }}>{despachoError}</div>}
        <button
          style={{ ...btnPrimary, opacity: guardando || subiendoDesp ? .6 : 1 }}
          disabled={guardando || subiendoDesp !== null}
          onClick={despacharPedido}
        >
          {guardando ? 'Guardando...' : 'Despachar pedido →'}
        </button>
        <button style={btnSecondary}>Coordinar recojo directo</button>
      </>)}{ganadoCard}</>
    }

    if (filtro === 'transito') {
      return <>{detCard(<>
        {secTitle('🚚 En tránsito')}
        {detRow('Agencia', agenciaLabel(pedido.agencia) || '—')}
        {detRow('Tracking', <span style={{ fontFamily: 'monospace' }}>{pedido.codigoAgencia ?? '—'}</span>)}
        <div style={{
          marginTop: 12, padding: 10,
          background: 'rgba(112,144,192,.06)', border: '1px solid rgba(112,144,192,.2)',
          borderRadius: 9, fontSize: 10, color: 'var(--tw-text-muted)',
        }}>
          📦 El comprador ve estos datos en su pedido para seguir el envío y recogerlo.
        </div>
      </>)}{ganadoCard}</>
    }

    return <>{detCard(<>
      {secTitle('✅ Pedido entregado')}
      <p style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6, marginBottom: 14 }}>
        El comprador confirmó la recepción. TunayWasi procesará tu pago en las próximas <strong>24h</strong>.
      </p>
      <div style={{
        padding: '10px 12px', background: 'rgba(143,175,138,.08)',
        border: '1px solid rgba(143,175,138,.2)', borderRadius: 9,
        fontSize: 10, color: 'var(--tw-sage)', marginBottom: 12,
      }}>
        🏦 Pago en tránsito a tu cuenta
      </div>
    </>)}{ganadoCard}</>
  }

  const statusIcon = enReclamo ? '⚠️' : stepIdx === 0 ? '🕐' : stepIdx === 1 ? '💳' : stepIdx === 2 ? '🚚' : '✅'

  return (
    <div>
      <div style={{ marginBottom: 14, display: 'flex', alignItems: 'center', gap: 10 }}>
        <button
          onClick={onVolver}
          style={{ background: 'none', border: 'none', fontSize: 14, color: 'var(--tw-text-muted)', cursor: 'pointer', padding: 0, fontFamily: 'Montserrat, sans-serif' }}
        >
          ← Mis Ventas
        </button>
        <span style={{ color: 'var(--tw-border)' }}>/</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>Pedido {pedido.id}</span>
      </div>

      <div className="po-cols" style={{ display: 'flex', gap: 18, alignItems: 'flex-start', flexWrap: 'wrap' }}>
        {/* Columna izquierda */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{
            display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14, padding: '14px 18px',
            background: 'var(--tw-card)', border: '1px solid var(--tw-border)',
            borderRadius: 14, marginBottom: 16,
          }}>
            <div style={{ fontSize: 26, flexShrink: 0 }}>{statusIcon}</div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>
                {enReclamo ? 'Reclamo del comprador' : stateObj.label}
              </div>
              <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 2 }}>
                {pedido.id} · {pedido.negocioNombre} · {fmtFecha((pedido as unknown as Record<string, unknown>).creadoEn)}
              </div>
            </div>
            <div style={{ textAlign: 'right', marginLeft: 'auto' }}>
              <div style={{ fontSize: 20, fontWeight: 800, color: 'var(--tw-sage)' }}>{fmtMonto(neto)}</div>
              <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', marginTop: 1 }}>neto caficultor ({100 - pct}%)</div>
            </div>
            <Stepper pedido={pedido} />
          </div>

          {detCard(<>
            {secTitle('Productos del pedido')}
            {pedido.items.map((item, i) => (
              <div key={i} style={{
                display: 'flex', alignItems: 'center', gap: 12,
                padding: '11px 0', borderBottom: i < pedido.items.length - 1 ? '1px solid var(--tw-border)' : 'none',
              }}>
                <div style={{
                  width: 38, height: 38, borderRadius: 9, background: 'rgba(201,110,75,.1)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18, flexShrink: 0,
                }}>☕</div>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>{item.productoNombre}</div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginTop: 1 }}>
                    {item.presentacion} × {item.qty}
                  </div>
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--tw-terra)', flexShrink: 0 }}>
                  {fmtMonto(item.subtotalCents)}
                </div>
              </div>
            ))}
          </>)}

          {detCard(<>
            {secTitle('Datos del comprador')}
            {detRow('Empresa', pedido.negocioNombre)}
            {detRow('Contacto', pedido.negocioTelefono)}
            {pedido.negocioRazonSocial && detRow('Razón social', pedido.negocioRazonSocial)}
            {detRow('Dirección de entrega', pedido.direccionEntrega ?? '—')}
          </>)}

          {detCard(<>
            {secTitle('💳 Medio de pago')}
            {detRow('Método', pedido.metodoPago === 'yape' ? '📲 Yape' : pedido.metodoPago === 'culqi' ? '💳 Tarjeta' : '🏦 Transferencia')}
            {detRow('Estado', (
              <span style={{
                display: 'inline-flex', alignItems: 'center', gap: 4,
                padding: '3px 9px', borderRadius: 10, fontSize: 9, fontWeight: 700,
                ...(pedido.pagoStatus === 'verificado'
                  ? { background: 'rgba(143,175,138,.1)', color: 'var(--tw-sage)', border: '1px solid rgba(143,175,138,.2)' }
                  : { background: 'rgba(201,110,75,.1)', color: 'var(--tw-terra)', border: '1px solid rgba(201,110,75,.2)' }),
              }}>
                {pedido.pagoStatus === 'verificado' ? '✅ Verificado' : '⏳ Pendiente'}
              </span>
            ))}
            {pedido.voucherUrl && detRow('Voucher', (
              <span style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
                Recibido, lo verifica TunayWasi
              </span>
            ))}
          </>)}

          {detCard(<>
            {secTitle('🚚 Configuración de envío')}
            {pedido.agencia
              ? detRow('Agencia', agenciaLabel(pedido.agencia))
              : envioElegido?.tipo === 'domicilio'
                ? detRow('Modalidad', `${modalidadPedido(envioElegido)} (lo eligió el comprador)`)
                : detRow('Agencia', envioElegido?.agencia ? `${envioElegido.agenciaNombre ?? agenciaLabel(envioElegido.agencia as AgenciaONE)} (la eligió el comprador)` : 'Por confirmar')}
            {envioElegido && detRow('Costo de envío', envioElegido.gratis ? 'Gratis (lo asumes tú)'
              : envioElegido.pagoAlRecoger ? 'Lo paga el comprador al recoger'
              : envioElegido.costoCents > 0 ? `S/ ${(envioElegido.costoCents / 100).toFixed(2)} (lo pagó el comprador)` : 'A coordinar con el comprador')}
            {pedido.codigoAgencia && detRow('Tracking', <span style={{ fontFamily: 'monospace' }}>{pedido.codigoAgencia}</span>)}
            {detRow('Dirección destino', pedido.direccionEntrega ?? '—')}
            {pedido.notasEntrega && detRow('Referencia', pedido.notasEntrega)}
          </>)}
        </div>

        {/* Columna derecha */}
        <div style={{ width: 300, flexShrink: 0 }}>
          {rightPanel()}
        </div>
      </div>
    </div>
  )
}

// ─── Vista lista ──────────────────────────────────────────────────────────────
const ListaPedidos: React.FC<{ caficultorId: string; onVerDetalle: (p: PedidoONE) => void }> = ({ caficultorId, onVerDetalle }) => {
  const { pedidos } = useCaficultorContext()
  const [filtro, setFiltro] = useState<FiltroEstado>('todos')

  const filtrados = filtro === 'todos'
    ? pedidos
    : pedidos.filter(p => logisticaParaFiltro(p, caficultorId) === filtro)

  const chips: { id: FiltroEstado; icon?: ReactNode; label: string }[] = [
    { id: 'todos',     label: 'Todos' },
    { id: 'despachar', icon: <NavIcon name="package" size={11} />, label: 'Por despachar' },
    { id: 'reclamo',   icon: <span style={{ fontSize: 11 }}>⚠</span>,  label: 'Reclamos' },
    { id: 'transito',  icon: <NavIcon name="truck" size={11} />,   label: 'En tránsito' },
    { id: 'entregado', icon: <NavIcon name="star" size={11} />,    label: 'Entregados' },
  ]

  return (
    <div>
      <h1 style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700,
        color: 'var(--tw-text)', marginBottom: 20, marginTop: 0,
      }}>
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, verticalAlign: 'middle' }}><NavIcon name="package" size={20} /></span> Pedidos
      </h1>

      <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap', marginBottom: 16 }}>
        {chips.map(c => (
          <button
            key={c.id}
            onClick={() => setFiltro(c.id)}
            style={{
              display: 'inline-flex', alignItems: 'center', gap: 4,
              padding: '5px 12px', borderRadius: 20, fontSize: 10, fontWeight: 600,
              cursor: 'pointer', userSelect: 'none', transition: 'all .15s',
              fontFamily: 'Montserrat, sans-serif',
              background: filtro === c.id ? 'var(--tw-terra)' : 'transparent',
              color: filtro === c.id ? '#fff' : 'var(--tw-text-muted)',
              border: filtro === c.id ? '1px solid var(--tw-terra)' : '1px solid var(--tw-border)',
            }}
          >
            {c.icon}{c.label}
          </button>
        ))}
      </div>

      {filtrados.length === 0 ? (
        <div style={{ textAlign: 'center', padding: 30, color: 'var(--tw-text-muted)' }}>
          <div style={{ fontSize: 11 }}>Sin pedidos en este estado</div>
        </div>
      ) : (
        filtrados.map(p => (
          <PedidoCard key={p.id} pedido={p} caficultorId={caficultorId} onClick={() => onVerDetalle(p)} />
        ))
      )}
    </div>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafMisPedidosInner: React.FC<{ caficultorId: string }> = ({ caficultorId }) => {
  const { pedidos } = useCaficultorContext()
  const [pedidoDetalle, setPedidoDetalle] = useState<PedidoONE | null>(null)
  // /mis-pedidos?pedido=<id> abre ese pedido (desde Ofertas B2B); se quita de la URL para poder volver a la lista.
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get('pedido')
    const p = id && pedidos.find(x => x.id === id)
    if (!p) return
    setPedidoDetalle(p)
    window.history.replaceState(null, '', window.location.pathname)
    window.scrollTo(0, 0)
  }, [pedidos])
  const detalleId = pedidoDetalle?.id
  // El detalle sigue al pedido en vivo: al despachar (o cuando el comprador confirma) la vista pasa
  // al paso siguiente sin volver a la lista. Si no hay permiso o falla, se queda con lo que ya tenía.
  useEffect(() => {
    if (!detalleId) return
    return onSnapshot(doc(db, 'one_pedidos', detalleId),
      snap => { if (snap.exists()) setPedidoDetalle({ ...(snap.data() as PedidoONE), id: snap.id }) },
      err => console.error('[CafMisPedidos] detalle en vivo:', err))
  }, [detalleId])

  if (pedidoDetalle) {
    return (
      <DetallePedido
        key={pedidoDetalle.id}
        pedido={pedidoDetalle}
        caficultorId={caficultorId}
        onVolver={() => setPedidoDetalle(null)}
      />
    )
  }

  return <ListaPedidos caficultorId={caficultorId} onVerDetalle={setPedidoDetalle} />
}

const CafMisPedidos: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="pedidos">
      <CafMisPedidosInner caficultorId={caficultorId} />
    </CafLayout>
  )
}

export default CafMisPedidos

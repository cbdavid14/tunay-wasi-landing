// Detalle de un pedido para el comprador (B2C y B2B). Sigue el mockup caficultor-detalle.html?rol=b2c|b2b:
// barra de estado con pasos, productos, caficultor, pago, envío, mensajes y, a la derecha,
// la acción que toca según el estado (subir voucher, confirmar recepción, reportar problema).
import { claveRecojo, modalidadPedido, quienRecogeTxt, textoEnvioPedido } from '../envio'
import React, { useMemo, useRef, useState } from 'react'
import { auth } from '../../shared/firebase'
import { esArchivoPrivado, subirArchivoPrivado, subirArchivoPedido } from '../archivosPrivados'
import { EnlaceArchivo, ImagenArchivo } from './EnlaceArchivo'
import { navigate } from '@/router'
import { PEDIDOS_B2C_CSS } from '../pages/consumo/_shared/pedidosB2CStyles'
import {
  agenciaLabel, caficultoresDe, esEntregado, esSinPago, estadoPedido, formatCents, formatFechaCorta, formatFechaHora,
  metodoPagoLabel, PASOS, pasoActual, pedidoIdVisible, presentacionLabel, puedeSubirVoucher,
  TONO_COLOR,
} from '../pages/consumo/_shared/pedidoB2C'
import {
  cancelarPedido, confirmarRecepcion, createReclamo, marcarEnDisputa, subirVoucher, subirVoucherGrupo,
} from '../service'
import { demoConfirmarRecepcion, demoSubirVoucher, demoSubirVoucherGrupo } from '../demoService'
import { ONE_CONFIG } from '../config'
import { horasRestantes } from '../negociacion'
import { rutaPagoOferta } from '../pages/negocio/_shared/rutas'
import ChatPedido from './ChatPedido'
import { useFeatures } from '../features'
import ModalCalificacion from './ModalCalificacion'
import type { AgenciaONE, ItemPedidoONE, PedidoONE, TipoReclamo, UsuarioONE } from '../types'

const TIPOS_RECLAMO: { id: TipoReclamo; label: string }[] = [
  { id: 'producto_danado', label: 'El café llegó dañado' },
  { id: 'cantidad_incorrecta', label: 'Faltan unidades o kilos' },
  { id: 'producto_incorrecto', label: 'Llegó otro producto' },
  { id: 'calidad_no_corresponde', label: 'La calidad no corresponde' },
  { id: 'entrega_tardía', label: 'La entrega se demoró' },
  { id: 'otro', label: 'Otro problema' },
]

const VENTANA_RECLAMO_MS = 72 * 60 * 60 * 1000
const MAX_FOTOS = 3

function tonoPill(color: string): React.CSSProperties {
  return { background: `color-mix(in srgb, ${color} 12%, transparent)`, color, border: `1px solid color-mix(in srgb, ${color} 25%, transparent)` }
}

/** Agrupa los ítems por caficultor, manteniendo el orden. */
function itemsPorCaficultor(items: ItemPedidoONE[]): { caficultorId: string; caficultorNombre: string; items: ItemPedidoONE[] }[] {
  const out: { caficultorId: string; caficultorNombre: string; items: ItemPedidoONE[] }[] = []
  for (const it of items) {
    let g = out.find(x => x.caficultorId === it.caficultorId)
    if (!g) { g = { caficultorId: it.caficultorId, caficultorNombre: it.caficultorNombre, items: [] }; out.push(g) }
    g.items.push(it)
  }
  return out
}

const Kv: React.FC<{ k: string; v: React.ReactNode; mono?: boolean; last?: boolean }> = ({ k, v, mono, last }) => (
  <div className="twp-kv" style={last ? { marginBottom: 0 } : undefined}>
    <div className="twp-k">{k}</div>
    <div className={`twp-v${mono ? ' twp-mono' : ''}`}>{v}</div>
  </div>
)

interface Props {
  pedidoId: string
  pedidos: PedidoONE[]
  setPedidos: React.Dispatch<React.SetStateAction<PedidoONE[]>>
  toast: (text: string, tipo?: 'ok' | 'error' | 'info') => void
  isDemo: boolean
  usuario: UsuarioONE | null
  usuarioId: string
  /** Lista a la que se vuelve. */
  volver: { ruta: string; label: string }
  /** Empresa: suma calificar, cancelar un pedido pagado, comprar de nuevo y el seguimiento del reclamo. */
  esNegocio?: boolean
}

const RUTA_RECLAMOS_NEGOCIO = '/portal?tab=mis_compras&sub=reclamos'

const PedidoDetalleComprador: React.FC<Props> = ({ pedidoId, pedidos, setPedidos, toast, isDemo, usuario, usuarioId, volver, esNegocio = false }) => {
  const p = pedidos.find(x => x.id === pedidoId)

  const [pidiendoConfirmacion, setPidiendoConfirmacion] = useState(false)
  // Interruptor chatPedido: sin chat del pedido
  const { chatPedido } = useFeatures()
  const [confirmando, setConfirmando] = useState(false)
  const [subiendoVoucher, setSubiendoVoucher] = useState(false)
  const voucherRef = useRef<HTMLInputElement>(null)
  const [calificando, setCalificando] = useState(false)
  const [pidiendoCancelar, setPidiendoCancelar] = useState(false)
  const [cancelando, setCancelando] = useState(false)

  const [reclamoAbierto, setReclamoAbierto] = useState(false)
  const [reclamoTipo, setReclamoTipo] = useState<TipoReclamo>('producto_danado')
  const [reclamoCafId, setReclamoCafId] = useState('')
  const [reclamoDesc, setReclamoDesc] = useState('')
  const [reclamoFotos, setReclamoFotos] = useState<string[]>([])
  const [subiendoFoto, setSubiendoFoto] = useState(false)
  const [enviandoReclamo, setEnviandoReclamo] = useState(false)
  const fotoRef = useRef<HTMLInputElement>(null)

  const grupo = useMemo(
    () => (p?.grupoCheckoutId ? pedidos.filter(x => x.grupoCheckoutId === p.grupoCheckoutId) : []),
    [pedidos, p?.grupoCheckoutId],
  )

  if (!p) {
    return (
      <div className="twp" style={{ maxWidth: 900 }}>
        <style>{PEDIDOS_B2C_CSS}</style>
        <div className="twp-crumb">
          <button className="twp-crumb-back" onClick={() => navigate(volver.ruta)}>← {volver.label}</button>
        </div>
        <div className="twp-empty">
          <div style={{ fontSize: 32, marginBottom: 12 }}>🔎</div>
          <div style={{ fontWeight: 700, marginBottom: 6 }}>No encontramos este pedido</div>
          <div>Puede que no sea de tu cuenta o que el enlace esté incompleto.</div>
        </div>
      </div>
    )
  }

  const pedido = p
  const est = estadoPedido(pedido)
  const paso = pasoActual(pedido)
  const cafis = caficultoresDe(pedido)
  const porCaf = itemsPorCaficultor(pedido.items ?? [])
  const metodo = metodoPagoLabel(pedido.metodoPago)
  const enCamino = pedido.logisticaStatus === 'en_agencia'
  const enDisputa = pedido.logisticaStatus === 'en_disputa' || (Boolean(pedido.disputaId) && !pedido.resolucionDisputa)
  const grupoMultiple = grupo.length > 1
  const montoVoucher = grupoMultiple ? grupo.reduce((s, x) => s + (x.totalCents ?? 0), 0) : pedido.totalCents
  const nombreCafs = cafis.join(', ') || '—'
  const enviosLegacy = Object.entries(pedido.enviosCaficultor ?? {})
  const voucherVisible = pedido.voucherUrl && (pedido.voucherUrl.startsWith('http') || esArchivoPrivado(pedido.voucherUrl)) ? pedido.voucherUrl : ''

  const msDesdeActualizacion = Date.now() - new Date(pedido.updatedAt).getTime()
  const puedeReclamar = !pedido.cancelado && !enDisputa && pedido.escrowStatus !== 'RELEASED' &&
    (enCamino || (pedido.logisticaStatus === 'entregado' && msDesdeActualizacion < VENTANA_RECLAMO_MS))

  function actualizarLocal(cambios: Partial<PedidoONE>, todoElGrupo = false) {
    setPedidos(prev => prev.map(x => {
      const aplica = todoElGrupo && pedido.grupoCheckoutId ? x.grupoCheckoutId === pedido.grupoCheckoutId : x.id === pedido.id
      return aplica ? { ...x, ...cambios } : x
    }))
  }

  // ── Voucher ───────────────────────────────────────────────────────────────
  async function onVoucherElegido(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setSubiendoVoucher(true)
    try {
      let url = 'demo-voucher'
      if (grupoMultiple && pedido.grupoCheckoutId) {
        if (isDemo) await demoSubirVoucherGrupo(pedido.grupoCheckoutId, url)
        else { url = await subirVoucherPrivado(file); await subirVoucherGrupo(pedido.grupoCheckoutId, url) }
        actualizarLocal({ pagoStatus: 'voucher_subido', voucherUrl: url }, true)
      } else {
        if (isDemo) await demoSubirVoucher(pedido.id, url)
        else { url = await subirVoucherPrivado(file); await subirVoucher(pedido.id, url) }
        actualizarLocal({ pagoStatus: 'voucher_subido', voucherUrl: url })
      }
      toast('Voucher subido. Lo verificaremos pronto.', 'ok')
    } catch (err) {
      console.error('[PedidoDetalleComprador] voucher:', err)
      toast('No se pudo subir el voucher. Inténtalo de nuevo.', 'error')
    } finally {
      setSubiendoVoucher(false)
    }
  }

  // ── Confirmar recepción ─────────────────────────────────────────────────────
  async function onConfirmarRecepcion() {
    setConfirmando(true)
    try {
      const cafIds = Object.keys(pedido.enviosCaficultor ?? {})
      if (isDemo) await demoConfirmarRecepcion(pedido.id)
      else await confirmarRecepcion(pedido.id, cafIds)
      const envios = { ...(pedido.enviosCaficultor ?? {}) }
      for (const cid of cafIds) envios[cid] = { ...envios[cid], logisticaStatus: 'entregado' }
      actualizarLocal({
        logisticaStatus: 'entregado', recepcionConfirmada: true, escrowStatus: 'RELEASED',
        updatedAt: new Date().toISOString(),
        ...(cafIds.length ? { enviosCaficultor: envios } : {}),
      })
      setPidiendoConfirmacion(false)
      toast('¡Listo! Confirmaste que recibiste tu pedido.', 'ok')
    } catch (err) {
      console.error('[PedidoDetalleComprador] confirmarRecepcion:', err)
      toast('No se pudo confirmar la recepción. Inténtalo de nuevo.', 'error')
    } finally {
      setConfirmando(false)
    }
  }

  // ── Cancelar (B2B, US-447: pagado y sin despachar) ───────────────────────────
  async function onCancelarPedido() {
    setCancelando(true)
    try {
      const motivo = 'Cancelado por el comprador'
      if (!isDemo) await cancelarPedido(pedido.id, motivo)
      actualizarLocal({ cancelado: true, motivoCancelacion: motivo, canceladoAt: new Date().toISOString() })
      toast('Pedido cancelado. Reembolso en 3-5 días hábiles.', 'ok')
    } catch (err) {
      console.error('[PedidoDetalleComprador] cancelar:', err)
      toast(err instanceof Error ? err.message : 'No se pudo cancelar el pedido.', 'error')
    } finally {
      setCancelando(false)
      setPidiendoCancelar(false)
    }
  }

  // ── Reclamo ───────────────────────────────────────────────────────────────
  async function onFotoElegida(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    if (reclamoFotos.length >= MAX_FOTOS) { toast(`Puedes adjuntar hasta ${MAX_FOTOS} fotos`, 'info'); return }
    setSubiendoFoto(true)
    try {
      const cafId = (porCaf.find(g => g.caficultorId === reclamoCafId) ?? porCaf[0])?.caficultorId ?? ''
      const url = isDemo ? URL.createObjectURL(file) : await subirArchivoPedido(file, pedido.negocioId, cafId)
      setReclamoFotos(prev => [...prev, url])
    } catch (err) {
      console.error('[PedidoDetalleComprador] foto reclamo:', err)
      toast('No se pudo subir la foto', 'error')
    } finally {
      setSubiendoFoto(false)
    }
  }

  async function onEnviarReclamo() {
    if (reclamoDesc.trim().length < 20) { toast('Cuéntanos un poco más del problema (mínimo 20 caracteres)', 'error'); return }
    if (reclamoFotos.length === 0) { toast('Adjunta al menos una foto como evidencia', 'error'); return }
    const caf = porCaf.find(g => g.caficultorId === reclamoCafId) ?? porCaf[0]
    setEnviandoReclamo(true)
    try {
      let reclamoId = 'demo-reclamo'
      if (!isDemo) {
        reclamoId = await createReclamo({
          pedidoId: pedido.id,
          pedidoRef: pedido.id,
          negocioId: usuarioId,
          negocioNombre: usuario?.nombre || pedido.negocioNombre,
          caficultorId: caf?.caficultorId ?? pedido.caficultorId ?? '',
          caficultorNombre: caf?.caficultorNombre ?? '',
          tipo: reclamoTipo,
          descripcion: reclamoDesc.trim(),
          fotosUrls: reclamoFotos,
        }, usuarioId)
        await marcarEnDisputa(pedido.id, reclamoId)
      }
      actualizarLocal({ logisticaStatus: 'en_disputa', disputaId: reclamoId })
      setReclamoAbierto(false)
      setReclamoDesc('')
      setReclamoFotos([])
      toast('Reclamo enviado. TunayWasi lo revisará en 48 h como máximo.', 'ok')
    } catch (err) {
      console.error('[PedidoDetalleComprador] reclamo:', err)
      toast('No se pudo enviar el reclamo. Inténtalo de nuevo.', 'error')
    } finally {
      setEnviandoReclamo(false)
    }
  }

  // ── Panel derecho según estado ───────────────────────────────────────────────
  function panelEstado(): React.ReactNode {
    if (pedido.cancelado) {
      return (
        <div className="twp-det">
          <div className="twp-sec">✕ Pedido cancelado</div>
          <p className="twp-p">{pedido.motivoCancelacion || 'Este pedido fue cancelado.'}</p>
          {pedido.canceladoAt && <div className="twp-note info">Cancelado el {formatFechaHora(pedido.canceladoAt)}</div>}
        </div>
      )
    }
    if (enDisputa) {
      return (
        <div className="twp-det">
          <div className="twp-sec">⚠ Reclamo en revisión</div>
          <p className="twp-p">Recibimos tu reclamo. El pago al caficultor queda retenido hasta que se resuelva.</p>
          <div className="twp-note warn">TunayWasi te responderá en 48 h como máximo.</div>
          {esNegocio && (
            <button className="twp-ghost twp-full" style={{ marginTop: 12 }} onClick={() => navigate(RUTA_RECLAMOS_NEGOCIO)}>Ver estado del reclamo →</button>
          )}
        </div>
      )
    }
    if (pedido.resolucionDisputa) {
      const r = pedido.resolucionDisputa
      const aFavor = r.estado === 'RESUELTO_COMPRADOR'
      return (
        <div className="twp-det">
          <div className="twp-sec">⚖️ Reclamo resuelto</div>
          <p className="twp-p">
            {aFavor
              ? `TunayWasi resolvió tu reclamo a tu favor${r.montoReembolsoCents ? ` con un reembolso de ${formatCents(r.montoReembolsoCents)}` : ''}.`
              : 'TunayWasi revisó la evidencia de ambas partes y resolvió a favor del caficultor.'}
          </p>
          {aFavor && r.montoReembolsoCents
            ? <div className="twp-note info">Te transferiremos el reembolso a la cuenta que nos indiques; te avisaremos cuando se haga.</div>
            : null}
        </div>
      )
    }
    if (esEntregado(pedido)) {
      return (
        <div className="twp-det">
          <div className="twp-sec">✅ Pedido entregado</div>
          <p className="twp-p" style={{ marginBottom: 12 }}>¡Tu café llegó! Esperamos que lo disfrutes.</p>
          {esNegocio ? (
            <>
              {pedido.logisticaStatus === 'entregado' && !pedido.calificado && (
                <button className="twp-btn twp-full" onClick={() => setCalificando(true)}>⭐ Calificar</button>
              )}
              <button
                className={`${pedido.logisticaStatus === 'entregado' && !pedido.calificado ? 'twp-ghost' : 'twp-btn'} twp-full`}
                onClick={() => navigate(pedido.items?.[0] ? `/?detalle=${encodeURIComponent(pedido.items[0].productoId)}` : '/')}
              >Comprar nuevamente →</button>
            </>
          ) : (
            <button className="twp-btn twp-full" onClick={() => navigate('/')}>Explorar más cafés →</button>
          )}
        </div>
      )
    }
    if (enCamino) {
      const agencia = agenciaLabel(pedido.agencia)
      return (
        <div className="twp-det">
          <div className="twp-sec">🚚 Tu pedido está en camino</div>
          {agencia && <Kv k="Agencia" v={agencia} />}
          {pedido.codigoAgencia && <Kv k="Código de seguimiento" v={pedido.codigoAgencia} mono />}
          {claveRecojo(pedido) && <Kv k="Clave de recojo" v={claveRecojo(pedido)} mono />}
          {pedido.fotoDespacho && <Kv k="Foto del despacho" v={<EnlaceArchivo url={pedido.fotoDespacho} style={{ color: 'var(--tw-terra)' }}>Ver foto</EnlaceArchivo>} />}
          {pedido.codigoAgencia && (
            <div className="twp-note info">📦 Puedes seguir tu envío en la web de {agencia || 'la agencia'} con este código.</div>
          )}
          {claveRecojo(pedido) && <div className="twp-note info">🔑 Para recoger, lleva tu DNI y esta clave. No la compartas.</div>}
          <div style={{ marginTop: 14 }}>
            {!pidiendoConfirmacion ? (
              <button className="twp-btn twp-full" onClick={() => setPidiendoConfirmacion(true)}>Ya lo recibí ✓</button>
            ) : (
              <div style={{ background: 'var(--tw-bg)', border: '1.5px solid var(--tw-terra)', borderRadius: 10, padding: 12 }}>
                <p className="twp-p" style={{ marginBottom: 10 }}>
                  ¿Recibiste el pedido completo y en buen estado? Al confirmar, TunayWasi libera el pago al caficultor y ya no podrás abrir un reclamo.
                </p>
                <button className="twp-btn twp-full" disabled={confirmando} onClick={onConfirmarRecepcion}>
                  {confirmando ? 'Confirmando…' : 'Confirmar recepción'}
                </button>
                <button className="twp-ghost twp-full" disabled={confirmando} onClick={() => setPidiendoConfirmacion(false)}>Cancelar</button>
              </div>
            )}
          </div>
        </div>
      )
    }
    if (paso === 1) {
      return (
        <div className="twp-det">
          <div className="twp-sec">💳 Pago confirmado</div>
          <p className="twp-p">Tu pago fue verificado. El caficultor está preparando el despacho.</p>
          <div className="twp-note ok">✅ Pago acreditado</div>
          {esNegocio && pedido.logisticaStatus === 'preparando' && (
            <div style={{ marginTop: 14 }}>
              {!pidiendoCancelar ? (
                <button className="twp-ghost twp-full" onClick={() => setPidiendoCancelar(true)}>Cancelar pedido</button>
              ) : (
                <div style={{ background: 'var(--tw-bg)', border: '1.5px solid var(--tw-error)', borderRadius: 10, padding: 12 }}>
                  <p className="twp-p" style={{ marginBottom: 10 }}>
                    Se cancelará el pedido y recibirás un reembolso íntegro de {formatCents(pedido.totalCents)} en 3–5 días hábiles.
                  </p>
                  <button className="twp-btn twp-full" style={{ background: 'var(--tw-error)' }} disabled={cancelando} onClick={onCancelarPedido}>
                    {cancelando ? 'Cancelando…' : 'Sí, cancelar'}
                  </button>
                  <button className="twp-ghost twp-full" disabled={cancelando} onClick={() => setPidiendoCancelar(false)}>Mantener pedido</button>
                </div>
              )}
            </div>
          )}
        </div>
      )
    }
    if (pedido.pagoStatus === 'pendiente' && (pedido.validacionB2b === 'PENDIENTE_VALIDACION' || pedido.validacionB2b === 'RECHAZADA')) {
      const rechazada = pedido.validacionB2b === 'RECHAZADA'
      return (
        <div className="twp-det">
          <div className="twp-sec">{rechazada ? '✕ Empresa no validada' : '🏢 Validando tu empresa'}</div>
          <p className="twp-p">
            {rechazada ? 'No pudimos validar tu empresa. Revisa tus datos en Mi Empresa.' : 'Te avisaremos para que pagues cuando aprobemos tu empresa.'}
          </p>
          <button className="twp-ghost twp-full" style={{ marginTop: 12 }} onClick={() => navigate('/negocio/mi-empresa')}>Ir a Mi Empresa →</button>
        </div>
      )
    }
    if (pedido.origenCotizacion && esSinPago(pedido)) {
      const horas = horasRestantes(pedido.expiraAt ?? pedido.expiresAt)
      return (
        <div className="twp-det">
          <div className="twp-sec">💳 {pedido.pagoStatus === 'rechazado' ? 'Comprobante rechazado' : 'Por pagar'}</div>
          <p className="twp-p">
            {pedido.pagoStatus === 'rechazado' ? 'No pudimos validar el pago. Revisa el monto y sube otro comprobante.' : `Paga ${formatCents(pedido.totalCents)} para que el caficultor prepare tu envío.`}
          </p>
          {horas !== null && <div className="twp-note warn">⏱ {horas ? `Tienes ${horas} h para pagar.` : 'Venció el plazo para pagar.'}</div>}
          <button className="twp-btn twp-full" style={{ marginTop: 12 }} onClick={() => navigate(rutaPagoOferta(pedido.origenCotizacion!))}>Ir a pagar →</button>
        </div>
      )
    }
    if (puedeSubirVoucher(pedido)) {
      const cuentas = [
        pedido.metodoPago === 'yape' && ONE_CONFIG.YAPE_NUMERO ? { k: 'Yape', v: ONE_CONFIG.YAPE_NUMERO } : null,
        pedido.metodoPago === 'transferencia' && ONE_CONFIG.BCP_CUENTA ? { k: 'Cuenta BCP', v: ONE_CONFIG.BCP_CUENTA } : null,
        pedido.metodoPago === 'transferencia' && ONE_CONFIG.BCP_CCI ? { k: 'CCI', v: ONE_CONFIG.BCP_CCI } : null,
        ONE_CONFIG.BCP_TITULAR && (ONE_CONFIG.YAPE_NUMERO || ONE_CONFIG.BCP_CUENTA) ? { k: 'Titular', v: ONE_CONFIG.BCP_TITULAR } : null,
      ].filter(Boolean) as { k: string; v: string }[]
      return (
        <div className="twp-det">
          <div className="twp-sec">📎 {pedido.pagoStatus === 'rechazado' ? 'Sube un nuevo voucher' : 'Sube tu voucher'}</div>
          {pedido.pagoStatus === 'rechazado' && (
            <div className="twp-note warn" style={{ marginTop: 0, marginBottom: 12 }}>No pudimos validar el voucher anterior. Sube una foto clara del pago.</div>
          )}
          <p className="twp-p" style={{ marginBottom: 10 }}>
            Paga {formatCents(montoVoucher)} por {metodo.label} y sube la captura del pago.
            {grupoMultiple ? ` Este voucher cubre los ${grupo.length} pedidos de tu compra.` : ''}
          </p>
          {cuentas.map(c => <Kv key={c.k} k={c.k} v={c.v} mono={c.k !== 'Titular'} />)}
          {pedido.expiresAt && pedido.pagoStatus === 'pendiente' && (
            <div className="twp-note warn">⏱ Tienes hasta el {formatFechaHora(pedido.expiresAt)} para subirlo.</div>
          )}
          <button className="twp-btn twp-full" style={{ marginTop: 12 }} disabled={subiendoVoucher} onClick={() => voucherRef.current?.click()}>
            {subiendoVoucher ? 'Subiendo…' : 'Subir voucher'}
          </button>
          <input ref={voucherRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }} onChange={onVoucherElegido} />
        </div>
      )
    }
    return (
      <div className="twp-det">
        <div className="twp-sec">🕐 Esperando verificación</div>
        <p className="twp-p">
          {pedido.metodoPago === 'culqi'
            ? 'Estamos confirmando tu pago con tarjeta. Te avisaremos cuando el caficultor empiece a preparar tu pedido.'
            : 'TunayWasi está verificando tu pago. Te avisaremos cuando se confirme y el caficultor prepare el despacho.'}
        </p>
      </div>
    )
  }

  function panelReclamo(): React.ReactNode {
    if (pedido.cancelado || enDisputa) return null
    return (
      <div className="twp-det">
        <div className="twp-sec">¿Algo salió mal?</div>
        <p className="twp-p" style={{ marginBottom: 12 }}>
          Si el pedido no llegó, está incompleto o no corresponde a lo que compraste, puedes reportar un problema.
        </p>
        {!puedeReclamar ? (
          pedido.escrowStatus === 'RELEASED' || esEntregado(pedido) ? (
            <button className="twp-ghost twp-full" onClick={() => navigate('/soporte')}>Escribir a soporte</button>
          ) : (
            <button className="twp-ghost twp-full" disabled>Disponible cuando tu pedido esté en camino</button>
          )
        ) : !reclamoAbierto ? (
          <button className="twp-ghost twp-full" onClick={() => { setReclamoAbierto(true); setReclamoCafId(porCaf[0]?.caficultorId ?? '') }}>Reportar problema</button>
        ) : (
          <div>
            <label className="twp-label">¿Qué pasó?</label>
            <select className="twp-inp" value={reclamoTipo} onChange={e => setReclamoTipo(e.target.value as TipoReclamo)}>
              {TIPOS_RECLAMO.map(t => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
            {porCaf.length > 1 && (
              <>
                <label className="twp-label">¿De qué caficultor?</label>
                <select className="twp-inp" value={reclamoCafId} onChange={e => setReclamoCafId(e.target.value)}>
                  {porCaf.map(g => <option key={g.caficultorId} value={g.caficultorId}>{g.caficultorNombre}</option>)}
                </select>
              </>
            )}
            <label className="twp-label">Cuéntanos el detalle</label>
            <textarea className="twp-inp" rows={4} value={reclamoDesc} onChange={e => setReclamoDesc(e.target.value)}
              placeholder="Ej.: llegaron 2 bolsas de 500g y pedí 3; una venía abierta." style={{ resize: 'vertical' }} />
            <label className="twp-label">Fotos de evidencia ({reclamoFotos.length}/{MAX_FOTOS})</label>
            <div className="twp-fotos">
              {reclamoFotos.map((f, i) => isDemo ? <img key={f} src={f} alt={`Evidencia ${i + 1}`} className="twp-foto" /> : <ImagenArchivo key={f} url={f} alt={`Evidencia ${i + 1}`} className="twp-foto" />)}
              {reclamoFotos.length < MAX_FOTOS && (
                <button className="twp-ghost" style={{ width: 56, height: 56, padding: 0 }} disabled={subiendoFoto} onClick={() => fotoRef.current?.click()}>
                  {subiendoFoto ? '…' : '+ 📷'}
                </button>
              )}
            </div>
            <input ref={fotoRef} type="file" accept="image/*" style={{ display: 'none' }} onChange={onFotoElegida} />
            <button className="twp-btn twp-full" disabled={enviandoReclamo || subiendoFoto} onClick={onEnviarReclamo}>
              {enviandoReclamo ? 'Enviando…' : 'Enviar reclamo'}
            </button>
            <button className="twp-ghost twp-full" disabled={enviandoReclamo} onClick={() => setReclamoAbierto(false)}>Cancelar</button>
            <div className="twp-note warn">El pago al caficultor queda retenido mientras revisamos tu reclamo.</div>
          </div>
        )}
      </div>
    )
  }

  const colorEst = TONO_COLOR[est.tono]

  return (
    <div className="twp" style={{ maxWidth: 1100 }}>
      <style>{PEDIDOS_B2C_CSS}</style>

      <div className="twp-crumb">
        <button className="twp-crumb-back" onClick={() => navigate(volver.ruta)}>← {volver.label}</button>
        <span style={{ color: 'var(--tw-border)' }}>/</span>
        <span style={{ fontSize: 13, fontWeight: 700 }}>Pedido {pedidoIdVisible(pedido)}</span>
        <span className="twp-pill" style={tonoPill(colorEst)}>{est.ico} {est.label}</span>
      </div>

      <div className="twp-grid">
        <div className="twp-main">
          {/* Estado */}
          <div className="twp-statusbar">
            <div className="twp-statusbar-ico">{pedido.cancelado ? '✕' : PASOS[paso].ico}</div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="twp-statusbar-label">{pedido.cancelado ? 'Pedido cancelado' : est.label}</div>
              <div className="twp-statusbar-sub">{pedidoIdVisible(pedido)} · {nombreCafs} · {formatFechaCorta(pedido.createdAt)}</div>
              {!pedido.cancelado && (
                <div className="twp-stepper">
                  {PASOS.map((s, i) => {
                    const cls = i < paso ? 'done' : i === paso ? 'cur' : ''
                    return (
                      <div key={s.id} className="twp-step">
                        <div className={`twp-step-line${i < paso ? ' done' : ''}`} />
                        <div className={`twp-step-dot ${cls}`} />
                        <div className={`twp-step-lbl ${cls}`}>{s.label}</div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
            <div className="twp-statusbar-amount">
              <div className="twp-statusbar-monto">{formatCents(pedido.totalCents)}</div>
              <div className="twp-mini">{pedido.pagoStatus === 'verificado' ? 'total pagado' : 'total'}</div>
            </div>
          </div>

          {/* Productos */}
          <div className="twp-det">
            <div className="twp-sec">Productos del pedido</div>
            {porCaf.map(g => (
              <div key={g.caficultorId}>
                {porCaf.length > 1 && <div className="twp-cafi" style={{ marginTop: 6 }}>🌱 {g.caficultorNombre}</div>}
                {g.items.map((it, i) => (
                  <div key={`${it.productoId}-${it.presentacion}-${i}`} className="twp-prow">
                    <div className="twp-pico">☕</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13, fontWeight: 700 }}>{it.productoNombre}</div>
                      <div className="twp-prod-sub" style={{ fontSize: 11, marginTop: 1 }}>
                        {presentacionLabel(it.presentacion)} × {it.qty} · {formatCents(it.unitCents)} c/u
                      </div>
                    </div>
                    <div className="twp-pprice">{formatCents(it.subtotalCents)}</div>
                  </div>
                ))}
              </div>
            ))}
            <div style={{ borderTop: '1px solid var(--tw-border)', marginTop: 6, paddingTop: 10 }}>
              <Kv k="Subtotal" v={formatCents(pedido.subtotalCents)} />
              <Kv k="Envío" v={pedido.deliveryCents ? formatCents(pedido.deliveryCents)
                : textoEnvioPedido(Object.values(pedido.envioDetalle ?? {}))} />
              {!!pedido.seguroCargaCents && <Kv k="Seguro de carga (1 %)" v={formatCents(pedido.seguroCargaCents)} />}
              <Kv k="Total" v={<span style={{ color: 'var(--tw-terra)', fontSize: 14, fontWeight: 800 }}>{formatCents(pedido.totalCents)}</span>} last />
            </div>
          </div>

          {/* Caficultor */}
          <div className="twp-det">
            <div className="twp-sec">Datos del caficultor</div>
            <Kv k={cafis.length > 1 ? 'Productores' : 'Productor'} v={nombreCafs} />
            <Kv k="Dirección de entrega" v={pedido.direccionEntrega || pedido.distritoLocal || '—'} last />
          </div>

          {/* Pago */}
          <div className="twp-det">
            <div className="twp-sec">💳 Medio de pago</div>
            <Kv k="Método" v={`${metodo.ico} ${metodo.label}`} />
            <Kv k="Monto" v={formatCents(pedido.totalCents)} />
            {voucherVisible && <Kv k="Voucher" v={<EnlaceArchivo url={voucherVisible} style={{ color: 'var(--tw-terra)' }}>Ver voucher</EnlaceArchivo>} />}
            <div style={{ marginTop: 8 }}>
              {pedido.pagoStatus === 'verificado' && <span className="twp-pill" style={tonoPill('var(--tw-sage)')}>✅ Verificado por TunayWasi</span>}
              {pedido.pagoStatus === 'voucher_subido' && <span className="twp-pill" style={tonoPill('var(--tw-warning)')}>🕐 En verificación</span>}
              {pedido.pagoStatus === 'pendiente' && <span className="twp-pill" style={tonoPill(!esSinPago(pedido) ? 'var(--tw-warning)' : 'var(--tw-terra)')}>⏳ {!esSinPago(pedido) ? 'En verificación' : 'Por pagar'}</span>}
              {pedido.pagoStatus === 'rechazado' && <span className="twp-pill" style={tonoPill('var(--tw-error)')}>⚠ Voucher rechazado</span>}
            </div>
          </div>

          {/* Envío */}
          <div className="twp-det">
            <div className="twp-sec">🚚 Envío</div>
            {(() => {
              const elegido = Object.values(pedido.envioDetalle ?? {})[0]
              if (pedido.agencia) return <Kv k="Agencia" v={agenciaLabel(pedido.agencia)} />
              if (elegido?.tipo === 'domicilio') return <Kv k="Modalidad" v={modalidadPedido(elegido)} />
              if (elegido?.agencia) return <><Kv k="Agencia" v={`${elegido.agenciaNombre ?? agenciaLabel(elegido.agencia as AgenciaONE)} (la que elegiste)`} />
                <Kv k="Recoges en" v={elegido.agenciaDestino ? `${elegido.agenciaDestino.nombre}: ${elegido.agenciaDestino.direccion}` : 'Confirma la sede con el productor'} /></>
              return <Kv k="Agencia" v="Por coordinar con el caficultor" />
            })()}
            {pedido.codigoAgencia && <Kv k="Código de seguimiento" v={pedido.codigoAgencia} mono />}
            {claveRecojo(pedido) && <Kv k="Clave de recojo" v={claveRecojo(pedido)} mono />}
            {quienRecogeTxt(pedido) && <Kv k={Object.values(pedido.envioDetalle ?? {})[0]?.tipo === 'domicilio' ? 'Recibe' : 'Recoge'} v={quienRecogeTxt(pedido)} />}
            {enviosLegacy.map(([cafId, env]) => (
              <Kv key={cafId}
                k={`Envío de ${porCaf.find(g => g.caficultorId === cafId)?.caficultorNombre ?? 'caficultor'}`}
                v={[agenciaLabel(env.agencia), env.codigoAgencia, enviosLegacy.length > 1 && env.claveRecojo && `clave ${env.claveRecojo}`].filter(Boolean).join(' · ') || 'Por despachar'} mono />
            ))}
            <Kv k="Dirección destino" v={pedido.direccionEntrega || pedido.distritoLocal || '—'} />
            {pedido.notasEntrega && <Kv k="Notas" v={pedido.notasEntrega} />}
            <Kv k="Costo de envío" v={pedido.deliveryCents ? formatCents(pedido.deliveryCents)
              : textoEnvioPedido(Object.values(pedido.envioDetalle ?? {}))} last />
          </div>

          {/* Mensajes (interruptor chatPedido) */}
          {chatPedido && !pedido.cancelado && (
            <div className="twp-det">
              <div className="twp-sec">💬 Mensajes</div>
              {porCaf.map(g => (
                <div key={g.caficultorId} style={{ marginBottom: porCaf.length > 1 ? 14 : 0 }}>
                  {porCaf.length > 1 && <div className="twp-cafi" style={{ marginBottom: 8 }}>🌱 {g.caficultorNombre}</div>}
                  <ChatPedido
                    pedidoId={pedido.id}
                    caficultorId={g.caficultorId}
                    caficultorNombre={g.caficultorNombre}
                    usuarioId={usuarioId}
                    usuarioNombre={usuario?.nombre || pedido.negocioNombre}
                    usuarioRol="buyer_b2b"
                    isDemo={isDemo}
                    codigoTracking={pedido.enviosCaficultor?.[g.caficultorId]?.codigoAgencia ?? pedido.codigoAgencia}
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="twp-side">
          {panelEstado()}
          {panelReclamo()}
        </div>
      </div>
      {calificando && (
        <ModalCalificacion
          pedido={pedido}
          usuarioId={usuarioId}
          isDemo={isDemo}
          onToast={toast}
          onCerrar={() => setCalificando(false)}
          onDone={() => { actualizarLocal({ calificado: true }); setCalificando(false) }}
        />
      )}
    </div>
  )
}

function subirVoucherPrivado(file: File): Promise<string> {
  const uid = auth.currentUser?.uid
  if (!uid) return Promise.reject(new Error('Inicia sesión para subir el voucher'))
  return subirArchivoPrivado(file, 'vouchers', uid)
}

export default PedidoDetalleComprador

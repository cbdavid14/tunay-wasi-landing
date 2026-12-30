// Pago del pedido que nace de una oferta aceptada: Acuerdo → Pago → Verificación.
import React, { useEffect, useRef, useState } from 'react'
import { navigate } from '@/router'
import type { CotizacionONE, MetodoPagoTrato, PedidoONE, ProductoONE, UsuarioONE } from '../../../types'
import { subirArchivoPrivado } from '../../../archivosPrivados'
import { cambiarMetodoPago, guardarQuienRecoge, subirVoucher } from '../../../service'
import { errorQuienRecoge } from '../../../envio'
import { QuienRecoge, quienRecogeInicial } from '../../../components/QuienRecoge'
import { codigoOferta, metodoTxt, soles, ultimaRonda } from '../../../negociacion'
import { esSinPago, estadoPedido } from '../../consumo/_shared/pedidoB2C'
import { RUTA_PEDIDOS_NEGOCIO, rutaPedidoNegocio } from '../_shared/rutas'
import { destroyCulqiEmbebido, initCulqiEmbebido, pagarPedidoConCulqi, setCulqiTokenHandler } from '@/features/checkout/adapters/culqiAdapter'
import { SelectorMetodo } from './CamposOferta'
import { useMediosPago, usePagos } from '../../../mediosPago'
import { datosParaPagar } from '../../../mediosPagoBase'
import { SIN_DATOS } from '../../../components/MedioPago'
import { CondicionesTrato, Dato, Desglose, loteTxt, Plazo } from './piezas'

/** Formulario de Culqi dentro de la página: tokeniza la tarjeta y cobra un pedido o una muestra que ya existe. */
export const PagoTarjeta: React.FC<{ totalCents: number; usuario: UsuarioONE | null; onToken: (t: { token: string; email: string }) => Promise<string | null> }> = ({ totalCents, usuario, onToken }) => {
  const [error, setError] = useState('')
  const [cobrando, setCobrando] = useState(false)
  const [intento, setIntento] = useState(0)
  const alToken = useRef(onToken)
  alToken.current = onToken
  useEffect(() => {
    let vigente = true
    setCulqiTokenHandler(r => {
      if (!r.ok) { setError(r.error); return }
      setCobrando(true); setError('')
      void alToken.current(r.data).then(msg => {
        if (!vigente) return
        setCobrando(false)
        if (msg) { setError(msg); setIntento(n => n + 1) }   // el token es de un solo uso: mostrar el formulario de nuevo
      })
    })
    void initCulqiEmbebido({
      cart: { items: [] },
      shipping: { departamento: '', provincia: '', distrito: '', direccion: '', referencia: '', nombre: usuario?.nombre ?? '', email: usuario?.email ?? '', telefono: '', zone: 'lima', acepta: true, olvaMode: 'domicilio', dni: '', ciudad: '' },
      totals: { subtotalCents: 0, shippingCents: 0, shippingLabel: '', shippingFlat: 0, isFreeShipping: false, remainingForFreeCents: 0, freeThresholdCents: 0, discountCents: 0, taxIncludedCents: 0, totalCents, totalQuantity: 1, producerShareCents: 0 },
    }).then(listo => { if (!listo && vigente) setError('No se pudo cargar el pago con tarjeta. Recarga la página o elige otro medio de pago.') })
    return () => { vigente = false; setCulqiTokenHandler(null); destroyCulqiEmbebido() }
  }, [totalCents, intento]) // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className="nx-card">
      <h3>Paga con tarjeta</h3>
      {error && <p className="nx-s nx-rojo" role="alert">{error}</p>}
      {cobrando && <p className="nx-s" role="status">Procesando tu pago…</p>}
      <style>{'#culqi-container iframe{display:block;width:100%;min-height:800px}'}</style>
      <div id="culqi-container" />
    </div>
  )
}

/** A dónde pagar por transferencia o Yape, y su comprobante. */
export const PagoManual: React.FC<{
  medio: MetodoPagoTrato
  totalCents: number
  archivo: File | null
  onArchivo: (f: File | null) => void
  toast: (t: string, tipo?: 'ok' | 'error' | 'info') => void
  children?: React.ReactNode
}> = ({ medio, totalCents, archivo, onArchivo, toast, children }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const { pagos } = usePagos()
  const cuentas = datosParaPagar(pagos, medio)
  function copiar(v: string) {
    navigator.clipboard?.writeText(v).then(() => toast(`Copiado: ${v}`, 'ok')).catch(() => toast('No se pudo copiar', 'error'))
  }
  return (
    <div className="nx-card">
      <h3>{medio === 'yape' ? 'Yapea' : 'Transfiere'} el monto exacto</h3>
      {!cuentas.length && <p className="nx-s nx-rojo" role="alert">{SIN_DATOS}</p>}
      {cuentas.map(x => (
        <Dato key={x.k} k={x.k}>{x.v}{x.copiar && <button type="button" className="nx-copia" aria-label={`Copiar ${x.k}`} onClick={() => copiar(x.copiar!)}>Copiar</button>}</Dato>
      ))}
      <Dato k="Monto">{soles(totalCents)}</Dato>
      {medio === 'yape' && cuentas.length > 0 && pagos.yape.qrUrl && <img src={pagos.yape.qrUrl} alt="Código QR para yapear" style={{ display: 'block', width: 180, maxWidth: '100%', margin: '12px auto 0', borderRadius: 9 }} />}
      <h3 style={{ margin: '18px 0 10px' }}>Comprobante de pago</h3>
      <button type="button" className={`nx-subir${archivo ? ' ok' : ''}`} onClick={() => { if (archivo) onArchivo(null); else inputRef.current?.click() }}>
        {archivo ? `✅ ${archivo.name} · Quitar` : '📎 Elegir imagen o PDF'}
      </button>
      <input ref={inputRef} type="file" accept="image/*,application/pdf" style={{ display: 'none' }}
        onChange={ev => { onArchivo(ev.target.files?.[0] ?? null); ev.target.value = '' }} />
      {children}
    </div>
  )
}

/** Tras un pago rechazado se envía otro comprobante por donde ya pagó; el cobro con tarjeta exige un pago pendiente. */
export function medioParaPagar(rechazado: boolean, actual: MetodoPagoTrato | undefined, valido: MetodoPagoTrato, medios: MetodoPagoTrato[]): MetodoPagoTrato {
  if (!rechazado) return valido
  return actual && actual !== 'culqi' ? actual : medios.find(m => m !== 'culqi') ?? 'transferencia'
}

const PagoOferta: React.FC<{
  c: CotizacionONE
  pedido: PedidoONE
  lote?: ProductoONE
  usuario: UsuarioONE | null
  usuarioId: string
  toast: (t: string, tipo?: 'ok' | 'error' | 'info') => void
  onPedido: (cambios: Partial<PedidoONE>) => void
}> = ({ c, pedido, lote, usuario, usuarioId, toast, onPedido }) => {
  const rechazado = pedido.pagoStatus === 'rechazado'
  const [elegido, setMetodo] = useState<MetodoPagoTrato>(pedido.metodoPago)
  const { valido, medios } = useMediosPago('b2b', pedido.totalCents)
  const metodo: MetodoPagoTrato = medioParaPagar(rechazado, pedido.metodoPago, valido(elegido), medios)
  const [quien, setQuien] = useState(() => pedido.quienRecoge ?? quienRecogeInicial(usuario?.empresa?.encargado, usuario?.telefono))
  const [archivo, setArchivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)
  const r = ultimaRonda(c)
  const est = estadoPedido(pedido)
  const debe = esSinPago(pedido)
  const pagado = pedido.pagoStatus === 'verificado'
  const paso = debe ? 1 : pagado ? 3 : 2
  const monto = soles(pedido.totalCents)
  const faltaQuien = errorQuienRecoge(quien)

  const [titulo, texto] = pagado ? [est.label, 'El dinero queda retenido hasta que confirmes la entrega. Sigue el envío en el detalle del pedido.']
    : !debe ? ['Verificando tu pago', 'Estamos revisando tu pago. Puede tardar hasta 24 h.']
    : rechazado ? ['Comprobante rechazado', 'No pudimos validar el pago. Revisa el monto y sube otro comprobante.']
    : ['Por pagar', 'Paga antes de que venza el plazo para que el caficultor prepare tu envío.']

  /** Antes de pagar: método elegido y quién recoge. */
  async function fijarMetodo() {
    if (JSON.stringify(quien) !== JSON.stringify(pedido.quienRecoge)) {
      await guardarQuienRecoge(pedido.id, quien)
      onPedido({ quienRecoge: quien })
    }
    if (metodo === pedido.metodoPago) return
    await cambiarMetodoPago(pedido.id, metodo)
    onPedido({ metodoPago: metodo })
  }

  async function enviarComprobante() {
    if (!archivo || faltaQuien) return
    setEnviando(true)
    try {
      const url = await subirArchivoPrivado(archivo, 'vouchers', usuarioId)
      await fijarMetodo()
      await subirVoucher(pedido.id, url)
      onPedido({ pagoStatus: 'voucher_subido', voucherUrl: url })
      window.scrollTo({ top: 0 })
      toast('Comprobante enviado', 'ok')
    } catch (e) {
      console.error('[PagoOferta] comprobante', e)
      toast('No se pudo enviar el comprobante. Inténtalo de nuevo.', 'error')
    } finally { setEnviando(false) }
  }

  /** Devuelve el error para mostrarlo junto al formulario, o null si se cobró. */
  async function pagarConTarjeta(t: { token: string; email: string }): Promise<string | null> {
    if (faltaQuien) return `Completa quién recoge. ${faltaQuien}`
    try {
      await fijarMetodo()
      const pago = await pagarPedidoConCulqi({ ...t, pedidoRef: pedido.id })
      if (!pago.ok) return pago.error === 'network_error' ? 'No pudimos conectar con el pago. Revisa tu conexión e intenta de nuevo.' : pago.error ?? 'No se pudo cobrar la tarjeta.'
      onPedido({ pagoStatus: 'voucher_subido', culqiChargeId: pago.orderId })
      window.scrollTo({ top: 0 })
      toast('Pago recibido', 'ok')
      return null
    } catch (e) {
      console.error('[PagoOferta] tarjeta', e)
      return 'No se pudo iniciar el pago. Inténtalo de nuevo.'
    }
  }

  const e = usuario?.empresa
  return (
    <>
      <button type="button" className="nx-back" onClick={() => navigate(RUTA_PEDIDOS_NEGOCIO)}>← Pedidos</button>
      <div className="nx-head"><div><h2>Pedido {pedido.id}</h2><p>{c.productoNombre} · {c.caficultorNombre} · desde la oferta {codigoOferta(c.id)}</p></div></div>
      <ol className="nx-pasos">
        {['Acuerdo', 'Pago', 'Verificación'].map((x, i) => (
          <li key={x} className={i < paso ? 'ok' : i === paso ? 'on' : ''} aria-current={i === paso ? 'step' : undefined}>{i < paso ? '✓' : `${i + 1}.`} {x}</li>
        ))}
      </ol>
      <div className="nx-2">
        <div>
          <div className={`nx-aviso ${pagado ? 'ok' : rechazado ? 'mal' : ''}`}><b>{titulo}</b><div className="nx-s">{texto}</div><Plazo c={c} pedido={pedido} /></div>
          {debe ? (
            <>
              <QuienRecoge valor={quien} onCambio={setQuien} domicilio={r.envio?.modo === 'domicilio'} />
              {!rechazado && <div className="nx-card">
                <h3>Método de pago</h3>
                <SelectorMetodo valor={metodo} totalCents={pedido.totalCents} onCambio={m => { setMetodo(m); setArchivo(null) }} />
                <p className="nx-s" style={{ marginTop: 10 }}>Acordaste {metodoTxt(r.metodoPago).toLowerCase()}. Puedes cambiarlo sin afectar el trato.</p>
              </div>}
              {metodo === 'culqi' ? <PagoTarjeta totalCents={pedido.totalCents} usuario={usuario} onToken={pagarConTarjeta} /> : (
                <PagoManual medio={metodo} totalCents={pedido.totalCents} archivo={archivo} onArchivo={setArchivo} toast={toast} />
              )}
              <div className="nx-card">
                <h3>Datos de facturación</h3>
                <Dato k="Razón social">{e?.razonSocial || pedido.negocioRazonSocial || '—'}</Dato>
                <Dato k="RUC">{e?.ruc || '—'}</Dato>
                {e?.encargado?.nombre && <Dato k="Encargado">{[e.encargado.nombre, e.encargado.cargo].filter(Boolean).join(' · ')}</Dato>}
                <Dato k="Comprobante">Factura electrónica</Dato>
              </div>
            </>
          ) : (
            <div className="nx-card">
              <h3>Qué sigue</h3>
              {pagado ? <>
                <Dato k="1. Preparación">{c.caficultorNombre} empaca tu lote</Dato>
                <Dato k="2. Envío">Recibirás la guía de la agencia</Dato>
                <Dato k="3. Entrega">Confirma la recepción en el detalle del pedido</Dato>
              </> : <>
                <Dato k="1. Verificación">Hasta 24 h</Dato>
                <Dato k="2. Preparación">Empieza al confirmar el pago</Dato>
              </>}
            </div>
          )}
          <div className="nx-card"><h3>Condiciones acordadas</h3><CondicionesTrato r={r} lote={loteTxt(c, lote)} /></div>
        </div>
        <div className="nx-card nx-pega">
          <h3>Resumen del pedido</h3>
          <Desglose r={r} />
          {!debe ? <>
            <button type="button" className="nx-btn pri full" onClick={() => navigate(rutaPedidoNegocio(pedido.id))}>Ver detalle del pedido</button>
            <button type="button" className="nx-btn full" onClick={() => navigate(RUTA_PEDIDOS_NEGOCIO)}>Ver mis pedidos</button>
          </> : metodo === 'culqi' ? <p className="nx-s" style={{ marginTop: 12 }}>Completa los datos de tu tarjeta para pagar {monto}.</p> : (
            <button type="button" className="nx-btn pri full" disabled={!archivo || enviando || !!faltaQuien} onClick={() => void enviarComprobante()}>
              {enviando ? 'Enviando…' : archivo ? 'Enviar comprobante' : 'Sube tu comprobante para continuar'}
            </button>
          )}
        </div>
      </div>
    </>
  )
}

export default PagoOferta

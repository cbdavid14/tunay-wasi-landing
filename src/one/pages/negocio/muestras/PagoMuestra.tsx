// Pago de una muestra aceptada: muestra y envío juntos (MUE-04). Con comprobante (Yape o transferencia) o tarjeta.
// Igual que en los pedidos, el pago se confirma en el admin; recién entonces el caficultor la prepara.
import React, { useState } from 'react'
import type { MetodoPagoTrato, Muestra, UsuarioONE } from '../../../types'
import { subirArchivoPrivado } from '../../../archivosPrivados'
import { cambiarMetodoPagoMuestra, subirVoucherMuestra } from '../../../service'
import { soles } from '../../../negociacion'
import { pagarPedidoConCulqi } from '@/features/checkout/adapters/culqiAdapter'
import { useMediosPago } from '../../../mediosPago'
import { SelectorMetodo } from '../ofertas/CamposOferta'
import { medioParaPagar, PagoManual, PagoTarjeta } from '../ofertas/PagoOferta'
import { Ahora } from './piezas'

const PagoMuestra: React.FC<{
  m: Muestra
  usuario: UsuarioONE | null
  usuarioId: string
  toast: (t: string, tipo?: 'ok' | 'error' | 'info') => void
  cancelar: React.ReactNode
  onPagado: () => void
}> = ({ m, usuario, usuarioId, toast, cancelar, onPagado }) => {
  const rechazado = m.pagoStatus === 'rechazado'
  const [elegido, setElegido] = useState<MetodoPagoTrato | undefined>(m.metodoPago)
  const { valido, medios } = useMediosPago('b2b', m.totalCents)
  const metodo: MetodoPagoTrato = medioParaPagar(rechazado, m.metodoPago, valido(elegido), medios)
  const [archivo, setArchivo] = useState<File | null>(null)
  const [enviando, setEnviando] = useState(false)

  const fijarMetodo = async () => { if (metodo !== m.metodoPago) await cambiarMetodoPagoMuestra(m.id, metodo) }

  async function enviarComprobante() {
    if (!archivo) return
    setEnviando(true)
    try {
      const url = await subirArchivoPrivado(archivo, 'vouchers', usuarioId)
      await fijarMetodo()
      await subirVoucherMuestra(m.id, url)
      toast('Comprobante enviado', 'ok')
      onPagado()
    } catch (e) {
      console.error('[PagoMuestra] comprobante', e)
      toast('No se pudo enviar el comprobante. Inténtalo de nuevo.', 'error')
    } finally { setEnviando(false) }
  }

  /** Devuelve el error para mostrarlo junto al formulario, o null si se cobró. */
  async function pagarConTarjeta(t: { token: string; email: string }): Promise<string | null> {
    try {
      await fijarMetodo()
      const pago = await pagarPedidoConCulqi({ ...t, muestraRef: m.id })
      if (!pago.ok) return pago.error === 'network_error' ? 'No pudimos conectar con el pago. Revisa tu conexión e intenta de nuevo.' : pago.error ?? 'No se pudo cobrar la tarjeta.'
      toast('Pago recibido', 'ok')
      onPagado()
      return null
    } catch (e) {
      console.error('[PagoMuestra] tarjeta', e)
      return 'No se pudo iniciar el pago. Inténtalo de nuevo.'
    }
  }

  return (
    <>
      <Ahora t={rechazado ? 'No pudimos validar tu pago' : `${m.caficultorNombre || 'El caficultor'} aceptó tu solicitud`}
        s={rechazado ? 'Revisa el monto y sube otro comprobante.' : `Paga ${soles(m.totalCents)} para que prepare la muestra.`} botones={cancelar}>
        {!rechazado && <div style={{ marginTop: 12 }}><SelectorMetodo valor={metodo} totalCents={m.totalCents} onCambio={x => { setElegido(x); setArchivo(null) }} /></div>}
      </Ahora>
      {metodo === 'culqi' ? <PagoTarjeta totalCents={m.totalCents} usuario={usuario} onToken={pagarConTarjeta} /> : (
        <PagoManual medio={metodo} totalCents={m.totalCents} archivo={archivo} onArchivo={setArchivo} toast={toast}>
          <button type="button" className="nx-btn pri full" disabled={!archivo || enviando} onClick={() => void enviarComprobante()}>
            {enviando ? 'Enviando…' : archivo ? 'Enviar comprobante' : 'Sube tu comprobante para continuar'}
          </button>
        </PagoManual>
      )}
    </>
  )
}

export default PagoMuestra

// Pago de una muestra aceptada: muestra y envío juntos (MUE-04). Transferencia con comprobante o tarjeta.
// Igual que en los pedidos, el pago se confirma en el admin; recién entonces el caficultor la prepara.
import React, { useState } from 'react'
import type { MetodoPagoTrato, Muestra, UsuarioONE } from '../../../types'
import { subirArchivoPrivado } from '../../../archivosPrivados'
import { cambiarMetodoPagoMuestra, subirVoucherMuestra } from '../../../service'
import { soles } from '../../../negociacion'
import { pagarPedidoConCulqi } from '@/features/checkout/adapters/culqiAdapter'
import { METODOS_PAGO, SelectorMetodo } from '../ofertas/CamposOferta'
import { PagoTarjeta, Transferencia } from '../ofertas/PagoOferta'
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
  const [elegido, setElegido] = useState<MetodoPagoTrato>(METODOS_PAGO.some(x => x.id === m.metodoPago) ? m.metodoPago! : 'transferencia')
  // Tras un pago rechazado solo queda enviar otro comprobante: el cobro con tarjeta exige un pago pendiente.
  const metodo: MetodoPagoTrato = rechazado ? 'transferencia' : elegido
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
        {!rechazado && <div style={{ marginTop: 12 }}><SelectorMetodo valor={metodo} onCambio={x => { setElegido(x); setArchivo(null) }} /></div>}
      </Ahora>
      {metodo === 'culqi' ? <PagoTarjeta totalCents={m.totalCents} usuario={usuario} onToken={pagarConTarjeta} /> : (
        <Transferencia totalCents={m.totalCents} archivo={archivo} onArchivo={setArchivo} toast={toast}>
          <button type="button" className="nx-btn pri full" disabled={!archivo || enviando} onClick={() => void enviarComprobante()}>
            {enviando ? 'Enviando…' : archivo ? 'Enviar comprobante' : 'Sube tu comprobante para continuar'}
          </button>
        </Transferencia>
      )}
    </>
  )
}

export default PagoMuestra

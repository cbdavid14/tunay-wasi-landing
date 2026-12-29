/** Cómo despachar un pedido: por qué agencia, dónde se deja, a dónde llega y quién paga y quién lo recoge. Va sobre el formulario de la guía. */
import React from 'react'
import { modalidadPedido, pagoEnvioCaficultor, quienRecogeTxt } from '../envio'
import type { PedidoONE } from '../types'

export const ComoEnviar: React.FC<{ pedido: PedidoONE; caficultorId: string }> = ({ pedido, caficultorId }) => {
  const e = pedido.envioDetalle?.[caficultorId]
  if (!e) return null
  const pagado = pedido.pagoStatus === 'verificado'   // antes del pago no se muestran datos personales
  const quien = quienRecogeTxt(pedido)
  const elegida = e.agenciaNombre ?? e.agencia
  const fila = (k: string, v: React.ReactNode) => <div style={{ marginTop: 6 }}><b style={{ color: 'var(--tw-text)' }}>{k}:</b> {v}</div>
  return (
    <div data-como-enviar style={{ border: '1px solid var(--tw-sage)', borderRadius: 10, padding: '12px 14px', marginBottom: 14, fontSize: 12, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>
      <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>📦 Cómo enviarlo: {modalidadPedido(e)}</div>
      {e.agenciaOrigen && fila('Déjalo en', `${e.agenciaOrigen.nombre} (${e.agenciaOrigen.direccion}), u otra sede de ${elegida} que te quede mejor`)}
      {pagado && fila(e.tipo === 'domicilio' ? 'Recibe' : 'Recoge', quien ?? 'pide al comprador, por el chat del pedido, el nombre, DNI y celular de quien recoge')}
      {e.tipo === 'domicilio'
        ? fila('Entrega en', pedido.direccionEntrega || e.destinoTexto || 'por confirmar con el comprador')
        : fila('El comprador recoge en', e.agenciaDestino ? `${e.agenciaDestino.nombre} (${e.agenciaDestino.direccion})` : `${e.destinoTexto ?? 'por confirmar'}. Coordina con el comprador la sede exacta`)}
      {fila('Pago', pagoEnvioCaficultor(e))}
      {pagado && quien && <div style={{ marginTop: 8, fontSize: 11 }}>Da estos datos en la agencia tal como están. Solo úsalos para este envío.</div>}
    </div>
  )
}

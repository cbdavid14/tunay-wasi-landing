// Último paso del checkout: el detalle completo del pedido recién hecho (mockup compose/pedido-listo.js).
// Se arma con los mismos datos que se guardaron en one_pedidos, no con el carrito, que ya se vació.
import React from 'react'
import { navigate } from '@/router'
import type { CreatePedidoInput } from '../types'
import { aprox, kgDePresentacion, pasosEntrega, PLAZO_ENTREGA, solesEnvio, type EntregaPedido } from '../envio'
import { ONE_CONFIG } from '../config'
import { etiquetaFormato } from '../pesos'

const F = 'Montserrat, sans-serif'
const gris: React.CSSProperties = { color: 'var(--tw-text-muted)' }

const Caja: React.FC<{ titulo: string; children: React.ReactNode }> = ({ titulo, children }) => (
  <section style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 10 }}>
    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8 }}>{titulo}</div>
    {children}
  </section>
)
const Fila: React.FC<{ k: React.ReactNode; v: React.ReactNode; monto?: boolean }> = ({ k, v, monto }) => (
  <div style={{ display: 'flex', justifyContent: 'space-between', gap: 14, fontSize: 12, lineHeight: 1.5, marginBottom: 5 }}>
    <span style={gris}>{k}</span>
    <span style={{ textAlign: 'right', fontWeight: 600, color: 'var(--tw-text)', ...(monto ? { whiteSpace: 'nowrap' } : { overflowWrap: 'anywhere' }) }}>{v}</span>
  </div>
)
const Raya = () => <div style={{ height: 1, background: 'var(--tw-border)', margin: '8px 0' }} />

type EnvioPedido = NonNullable<CreatePedidoInput['envioDetalle']>[string]
export function precioEnvioPedido(e: EnvioPedido): string {
  if (e.gratis) return 'Gratis'
  if (e.pagoAlRecoger) return e.estimadoCents ? `${aprox(e.estimadoCents)}, al recoger` : 'Se paga al recoger'
  return e.costoCents ? solesEnvio(e.costoCents) : 'A coordinar'
}

/** Lo que falta para tener el café, en orden. El primero ya está hecho. */
export function pasosPedido(o: { pendiente: boolean; tarjeta: boolean; entregas: EntregaPedido[] }): { t: string; s?: string }[] {
  return [
    { t: o.pendiente ? 'Pedido y datos de empresa enviados' : o.tarjeta ? 'Pedido y pago recibidos' : 'Pedido y voucher recibidos' },
    ...(o.pendiente ? [{ t: 'Validamos tu empresa', s: 'Menos de 24 horas hábiles.' }, { t: 'Pagas con el enlace que te enviamos' }]
      : o.tarjeta ? [] : [{ t: 'Verificamos tu pago', s: 'Hasta 24 horas.' }]),
    { t: 'El caficultor prepara y despacha', s: 'Te avisamos cuando salga, con su guía.' },
    ...pasosEntrega(o.entregas),
  ]
}

export const PedidoListo: React.FC<{
  pedidoId: string
  pedido: CreatePedidoInput
  totalCents: number
  /** Empresa que todavía no puede pagar: el pedido queda en validación (B2B-06). */
  pendiente: boolean
  correoFactura?: string
}> = ({ pedidoId, pedido, totalCents, pendiente, correoFactura }) => {
  const esB2b = pedido.rolComprador === 'buyer_b2b', tarjeta = pedido.metodoPago === 'culqi'
  const cafs = [...new Set(pedido.items.map(i => i.caficultorId ?? ''))]
  const envio = (id: string) => pedido.envioDetalle?.[id]
  const envios = cafs.map(envio).filter((e): e is EnvioPedido => !!e)
  const productosCents = pedido.items.reduce((s, i) => s + i.unitCents * i.qty, 0)
  const envioCents = pedido.deliveryCentsOverride ?? 0, seguroCents = totalCents - productosCents - envioCents
  const nombreCaf = (id: string) => pedido.items.find(i => (i.caficultorId ?? '') === id)?.caficultorNombre || 'Caficultor'
  const fuera = cafs.filter(id => envio(id)?.pagoAlRecoger).map(nombreCaf)
  const c = pedido.comprador, q = pedido.quienRecoge
  const quien = q ? `${q.nombre} · DNI ${q.dni} · ${q.telefono}` : c ? [`${c.nombre} ${c.apellidos}`.trim(), `${c.tipoDocumento} ${c.documento}`, c.telefono].filter(Boolean).join(' · ') : ''
  const factura = pedido.tipoComprobante === 'factura'
  const pasos = pasosPedido({ pendiente, tarjeta, entregas: cafs.flatMap(id => {
    const e = envio(id)
    return e ? [{ nombre: nombreCaf(id), casa: e.tipo === 'domicilio', agencia: e.agenciaNombre ?? '', lugar: pedido.direccionEntrega ?? '' }] : []
  }) })
  const tono = pendiente ? '100,140,220' : '143,175,138'

  return (
    <div data-pedido-listo style={{ width: '100%', maxWidth: 640, margin: '0 auto', padding: '8px 0 24px', fontFamily: F, boxSizing: 'border-box' }}>
      <div style={{ textAlign: 'center', marginBottom: 14 }}>
        <div style={{ fontSize: 46, lineHeight: 1.2 }}>{pendiente ? '🤝' : '✅'}</div>
        <div role="status" style={{ fontSize: 20, fontWeight: 700, color: 'var(--tw-text)' }}>{pendiente ? '¡Pedido enviado a validación!' : tarjeta ? '¡Pedido pagado!' : '¡Pedido recibido!'}</div>
        <div style={{ fontSize: 14, fontWeight: 800, color: 'var(--tw-terra)', marginTop: 2 }}>Pedido {pedidoId.toUpperCase()}</div>
        <div style={{ fontSize: 11, ...gris }}>{new Date().toLocaleDateString('es-PE', { day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>

      <div style={{ padding: '10px 13px', borderRadius: 10, marginBottom: 10, fontSize: 12, lineHeight: 1.5, color: 'var(--tw-text)', background: `rgba(${tono},.1)`, border: `1px solid rgba(${tono},.3)` }}>
        {pendiente ? '⏳ Estamos validando tu empresa. No se te ha cobrado nada.' : tarjeta ? '✅ Pago con tarjeta aprobado.' : '🔎 Estamos revisando tu voucher. Te avisamos cuando el pago esté verificado.'}
      </div>

      <Caja titulo="¿Qué sigue?">
        <ol style={{ listStyle: 'none', margin: 0, padding: 0 }}>
          {pasos.map((p, i) => (
            <li key={p.t} style={{ display: 'flex', gap: 10, marginBottom: 9, fontSize: 12, lineHeight: 1.45 }}>
              <span style={{ width: 20, height: 20, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700, ...(i === 0 ? { background: '#6d9767', color: '#fff' } : { border: '1.5px solid var(--tw-border)', ...gris }) }}>{i === 0 ? '✓' : i + 1}</span>
              <span style={{ color: 'var(--tw-text)' }}><strong>{p.t}</strong>{p.s && <><br /><span style={gris}>{p.s}</span></>}</span>
            </li>
          ))}
        </ol>
      </Caja>

      {cafs.map((id, n) => {
        const lineas = pedido.items.filter(i => (i.caficultorId ?? '') === id), e = envio(id), casa = e?.tipo === 'domicilio'
        const kg = lineas.reduce((s, i) => s + kgDePresentacion(i.presentacion, i.qty), 0)
        return (
          <Caja key={id} titulo={`📦 ${cafs.length > 1 ? `Paquete ${n + 1} de ${cafs.length} · ` : ''}${nombreCaf(id)} · ${Number(kg.toFixed(2))} kg`}>
            {lineas.map((i, k) => (
              <Fila key={k} monto v={solesEnvio(i.unitCents * i.qty)}
                k={<>{i.productoNombre.split(' — ')[0]}<br /><span style={{ fontSize: 11 }}>{etiquetaFormato(i.presentacion)} × {i.qty} · {solesEnvio(i.unitCents)} c/u</span></>} />
            ))}
            {e && <>
              <Raya />
              <Fila k={<>{casa ? '🏠 Entrega a domicilio' : '🏢 Recojo en agencia'}<br />{e.agenciaNombre ?? (casa ? '' : e.agencia)}</>} v={precioEnvioPedido(e)} monto />
              <div style={{ fontSize: 12, lineHeight: 1.5, color: 'var(--tw-text)' }}>
                {casa ? pedido.direccionEntrega : e.agenciaDestino ? <><strong>{e.agenciaDestino.nombre}</strong><br />{e.agenciaDestino.direccion}</> : `Confirma con el productor en qué agencia recoges${e.destinoTexto ? ` (${e.destinoTexto})` : ''}.`}
              </div>
            </>}
            {quien && <div style={{ fontSize: 12, lineHeight: 1.5, marginTop: 4, ...gris }}>🪪 {casa ? 'Recibe' : 'Recoge'}: {quien}</div>}
          </Caja>
        )
      })}
      <div style={{ fontSize: 11, lineHeight: 1.5, margin: '0 2px 10px', ...gris }}>🕒 {PLAZO_ENTREGA}</div>

      <Caja titulo="Resumen">
        <Fila k="Productos" v={solesEnvio(productosCents)} monto />
        {seguroCents > 0 && <Fila k={`Seguro de carga (${ONE_CONFIG.SEGURO_CARGA_PCT}%)`} v={solesEnvio(seguroCents)} monto />}
        <Fila k="Envío" v={envioCents ? solesEnvio(envioCents) : fuera.length ? 'Al recoger' : envios.every(e => e.gratis) ? 'Gratis' : 'A coordinar'} monto />
        <Raya />
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 14, color: 'var(--tw-text)' }}>
          <span style={{ fontSize: 14, fontWeight: 700 }}>{pendiente ? 'Total por pagar' : tarjeta ? 'Total pagado' : 'Total transferido'}</span>
          <span style={{ fontSize: 19, fontWeight: 800, color: 'var(--tw-terra)', whiteSpace: 'nowrap' }}>{solesEnvio(totalCents)}</span>
        </div>
        {fuera.length > 0 && <div style={{ fontSize: 11, lineHeight: 1.5, marginTop: 4, ...gris }}>No incluye el envío de {fuera.join(' ni ')}: lo pagas en la agencia al recoger.</div>}
      </Caja>

      <Caja titulo="💳 Pago y comprobante">
        <Fila k={pendiente ? 'Método preferido' : 'Método'} v={tarjeta ? 'Tarjeta / Yape / Billeteras' : 'Transferencia bancaria'} />
        <Fila k="Estado" v={pendiente ? 'Sin cobro hasta validar tu empresa' : tarjeta ? 'Pagado' : 'Voucher en revisión'} />
        <Fila k="Comprobante" v={factura ? 'Factura electrónica' : 'Boleta electrónica'} />
        {factura
          ? <Fila k={esB2b ? 'Empresa' : 'A nombre de'} v={<>{pedido.negocioRazonSocial}<br />RUC {pedido.negocioRuc}</>} />
          : c && <Fila k="A nombre de" v={<>{c.nombre} {c.apellidos}<br />{c.tipoDocumento} {c.documento}</>} />}
        {factura && correoFactura && <Fila k="Se envía a" v={correoFactura} />}
      </Caja>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 16 }}>
        <button onClick={() => navigate(`${esB2b ? '/negocio/pedidos' : '/consumo/mis-pedidos'}/${encodeURIComponent(pedidoId)}`)} style={{ padding: '11px 20px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: F }}>Ver detalle del pedido →</button>
        <button onClick={() => navigate('/')} style={{ padding: '11px 20px', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: F }}>Seguir comprando</button>
      </div>
    </div>
  )
}

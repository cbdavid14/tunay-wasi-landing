// Medios de pago del checkout: lista para elegir, datos para pagar y comprobante.
import React, { useState } from 'react'
import { usePagos } from '../mediosPago'
import { datosParaPagar } from '../mediosPagoBase'
import type { MedioPago } from '../mediosPagoBase'

export const MEDIO_UI: Record<MedioPago, { ico: string; t: string; sub: string; der?: string }> = {
  yape: { ico: '📱', t: 'Yape', sub: 'Confirmamos tu pago en hasta 24 h' },
  transferencia: { ico: '🏦', t: 'Transferencia bancaria', sub: 'Confirmamos tu pago en hasta 24 h' },
  culqi: { ico: '💳', t: 'Tarjeta', sub: 'Pago en línea, procesado por Culqi', der: 'Instantáneo' },
}
export const SIN_MEDIOS = 'Por ahora no podemos recibir pagos. Guardamos tu carrito; escríbenos por WhatsApp.'
export const SIN_DATOS = 'Pronto publicaremos los datos para pagar. Escríbenos a soporte antes de hacerlo.'

const gris: React.CSSProperties = { color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }

export const ListaMedios: React.FC<{ medios: MedioPago[]; valor: MedioPago; onCambio: (m: MedioPago) => void }> = ({ medios, valor, onCambio }) => (
  <div role="radiogroup" aria-label="Método de pago">
    {!medios.length && <div role="alert" style={{ ...gris, fontSize: 12, lineHeight: 1.5, padding: '8px 0' }}>{SIN_MEDIOS}</div>}
    {medios.map(id => {
      const m = MEDIO_UI[id], on = id === valor
      return (
        <button key={id} type="button" role="radio" aria-checked={on} onClick={() => { if (!on) onCambio(id) }} style={{
          display: 'flex', alignItems: 'center', gap: 10, width: '100%', textAlign: 'left', padding: '11px 12px', borderRadius: 10, marginBottom: 7, cursor: 'pointer',
          border: `1px solid ${on ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: on ? 'rgba(201,110,75,.06)' : 'transparent', fontFamily: 'Montserrat, sans-serif',
        }}>
          <span style={{ width: 16, height: 16, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box', border: on ? '5px solid var(--tw-terra)' : '2px solid var(--tw-border)' }} />
          <span aria-hidden="true" style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(201,110,75,.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 15, flexShrink: 0 }}>{m.ico}</span>
          <span style={{ flex: 1 }}>
            <span style={{ display: 'block', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{m.t}</span>
            <span style={{ ...gris, display: 'block', fontSize: 11 }}>{m.sub}</span>
          </span>
          {m.der && <span style={{ fontSize: 10, fontWeight: 700, padding: '2px 6px', borderRadius: 3, background: 'rgba(201,110,75,.12)', color: 'var(--tw-terra)' }}>{m.der}</span>}
        </button>
      )
    })}
  </div>
)

const BotonCopiar: React.FC<{ nombre: string; valor: string }> = ({ nombre, valor }) => {
  const [copiado, setCopiado] = useState(false)
  return <button type="button" aria-label={`Copiar ${nombre}`} onClick={() => { void navigator.clipboard?.writeText(valor).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500) }) }}
    style={{ padding: '6px 10px', borderRadius: 7, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>{copiado ? 'Copiado ✓' : 'Copiar'}</button>
}

/** A dónde pagar por Yape o transferencia, con el monto exacto. */
export const DatosPago: React.FC<{ medio: MedioPago; monto: string }> = ({ medio, monto }) => {
  const { pagos } = usePagos()
  if (medio === 'culqi') return null
  const filas = datosParaPagar(pagos, medio)
  const fila = (k: string, v: string, copiar?: string) => (
    <div key={k} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 0', fontFamily: 'Montserrat, sans-serif' }}>
      <span style={{ ...gris, fontSize: 11, width: 86, flexShrink: 0 }}>{k}</span>
      <span style={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere', fontWeight: 700, fontSize: k === 'Monto exacto' ? 15 : 12, color: k === 'Monto exacto' ? 'var(--tw-terra)' : 'var(--tw-text)' }}>{v}</span>
      {copiar && <BotonCopiar nombre={k} valor={copiar} />}
    </div>
  )
  return (
    <div data-datos-pago={medio} style={{ background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, padding: '7px 13px', marginTop: 5 }}>
      {!filas.length && <p role="alert" style={{ fontSize: 12, lineHeight: 1.5, margin: '6px 0', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>{SIN_DATOS}</p>}
      {filas.map(f => fila(f.k, f.v, f.copiar))}
      {fila('Monto exacto', monto)}
      {medio === 'yape' && filas.length > 0 && pagos.yape.qrUrl && (
        <img src={pagos.yape.qrUrl} alt="Código QR para yapear" loading="lazy" style={{ display: 'block', width: 180, maxWidth: '100%', margin: '8px auto', borderRadius: 9, background: '#fff' }} />
      )}
    </div>
  )
}

export const SubirComprobante: React.FC<{
  medio: MedioPago; subido: boolean; subiendo: boolean; error: string | null; onElegir: (e: React.ChangeEvent<HTMLInputElement>) => void
}> = ({ medio, subido, subiendo, error, onElegir }) => (
  <div style={{ marginTop: 10, fontFamily: 'Montserrat, sans-serif' }}>
    <label style={{ display: 'block', border: `1.5px dashed ${subido ? 'var(--tw-sage)' : 'var(--tw-border)'}`, borderRadius: 10, padding: 14, textAlign: 'center', cursor: subiendo ? 'wait' : 'pointer', background: subido ? 'rgba(143,175,138,.08)' : 'var(--tw-bg)' }}>
      <input type="file" accept="image/*,.pdf" disabled={subiendo} onChange={onElegir} style={{ display: 'none' }} />
      <span style={{ fontSize: 12, fontWeight: 600, color: subido ? '#6d9767' : 'var(--tw-text)' }}>
        {subiendo ? 'Subiendo…' : subido ? '✓ Comprobante adjuntado · toca para cambiarlo' : medio === 'yape' ? '📎 Sube la captura de tu Yape' : '📎 Sube tu voucher'}
      </span>
      {!subido && <span style={{ ...gris, display: 'block', fontSize: 11, marginTop: 3 }}>Obligatorio · JPG, PNG o PDF de menos de 10 MB</span>}
    </label>
    {error && <div role="alert" style={{ fontSize: 11, color: '#c85046', marginTop: 6 }}>{error}</div>}
  </div>
)

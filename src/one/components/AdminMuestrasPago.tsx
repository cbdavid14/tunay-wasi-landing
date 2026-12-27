// Pagos de muestras B2B por verificar (MUE-04). La muestra no es un pedido: se confirma aquí y recién entonces el
// caficultor la prepara. Al verificar se registra el cobro del caficultor, como en los pedidos.
import React, { useCallback, useEffect, useState } from 'react'
import { fetchMuestrasPorVerificar, rechazarPagoMuestra, verificarPagoMuestra } from '../service'
import { codigoMuestra, pesoTxt } from '../muestras'
import { entregaTxt, metodoTxt, soles } from '../negociacion'
import type { Muestra } from '../types'
import { ImagenArchivo } from './EnlaceArchivo'

const boton = (color: string): React.CSSProperties => ({
  flex: 1, padding: '9px 12px', borderRadius: 8, border: `1px solid ${color}`, background: 'transparent', color, fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
})

const AdminMuestrasPago: React.FC<{ onToast: (t: string, tipo?: 'ok' | 'error' | 'info') => void }> = ({ onToast }) => {
  const [muestras, setMuestras] = useState<Muestra[] | null>(null)
  const [error, setError] = useState(false)
  const [accionando, setAccionando] = useState<string | null>(null)
  const cargar = useCallback(() => fetchMuestrasPorVerificar().then(l => { setMuestras(l); setError(false) }).catch(e => { console.error('[AdminMuestrasPago]', e); setError(true) }), [])
  useEffect(() => { void cargar() }, [cargar])

  async function hacer(m: Muestra, verificar: boolean) {
    const conTarjeta = !!m.culqiChargeId
    if (verificar && conTarjeta && m.culqiMontoCents !== m.totalCents &&
      !window.confirm(`Culqi cobró ${soles(m.culqiMontoCents ?? 0)} y la muestra cuesta ${soles(m.totalCents)}. ¿Verificar igual?`)) return
    if (!verificar && conTarjeta && !window.confirm('Esta muestra ya se cobró con tarjeta. Si la rechazas, tienes que devolver el dinero desde el panel de Culqi. ¿Rechazarla?')) return
    setAccionando(m.id)
    try {
      await (verificar ? verificarPagoMuestra(m) : rechazarPagoMuestra(m.id))
      onToast(verificar ? 'Pago de la muestra verificado' : 'Pago de la muestra rechazado', verificar ? 'ok' : 'info')
    } catch (e) {
      console.error('[AdminMuestrasPago]', e)
      onToast(e instanceof Error && e.message ? e.message : 'No se pudo guardar', 'error')
    } finally { await cargar(); setAccionando(null) }
  }

  return (
    <div style={{ marginTop: 32 }}>
      <h3 style={{ margin: '0 0 12px', fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>🧪 Pagos de muestras por verificar{muestras?.length ? ` (${muestras.length})` : ''}</h3>
      {error ? <p style={{ color: 'var(--tw-error)', fontSize: 12 }}>No se pudieron cargar las muestras.</p>
        : !muestras ? <p style={{ color: 'var(--tw-text-muted)', fontSize: 12 }}>Cargando...</p>
        : !muestras.length ? <p style={{ color: 'var(--tw-text-muted)', fontSize: 12 }}>No hay pagos de muestras por verificar.</p>
        : (
          <div className="adm-grid-cards">
            {muestras.map(m => (
              <div key={m.id} style={{ background: 'var(--tw-card)', borderRadius: 12, padding: '14px 16px', border: '1px solid var(--tw-border)', fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 10, color: 'var(--tw-text)', fontWeight: 700, fontSize: 14 }}><span>{m.buyerNombre}</span><span style={{ color: 'var(--tw-terra)' }}>{soles(m.totalCents)}</span></div>
                <div>{codigoMuestra(m.id)} · {m.loteNombre} · {pesoTxt(m.pesoGramos)} · {m.caficultorNombre}</div>
                <div>Muestra {soles(m.costoMuestraCents)} + envío {soles(m.envio?.costoCents ?? 0)} · {entregaTxt(m.envio)}</div>
                <div>{metodoTxt(m.metodoPago)}{m.culqiChargeId && ` · Cargo Culqi ${m.culqiChargeId}, cobrado ${soles(m.culqiMontoCents ?? 0)}`}</div>
                {m.voucherUrl && <ImagenArchivo url={m.voucherUrl} alt="Comprobante" style={{ width: '100%', maxHeight: 260, objectFit: 'contain', borderRadius: 8, marginTop: 8, background: 'var(--tw-bg)' }} />}
                <div style={{ display: 'flex', gap: 10, marginTop: 12 }}>
                  <button type="button" disabled={!!accionando} style={boton('var(--tw-sage)')} onClick={() => void hacer(m, true)}>✓ Verificar</button>
                  <button type="button" disabled={!!accionando} style={boton('var(--tw-error)')} onClick={() => void hacer(m, false)}>✕ Rechazar</button>
                </div>
              </div>
            ))}
          </div>
        )}
    </div>
  )
}

export default AdminMuestrasPago

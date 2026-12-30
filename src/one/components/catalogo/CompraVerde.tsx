// Lote verde en el detalle del catálogo: se compra a precio publicado, en los pesos que define el caficultor.
// Si además es negociable, se puede hacer una oferta.
// Mockup: tunay-wasi-docs/static/mockups/screens/simulador-home.html (buildDetailHtml y buildOfertaHtml)
import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import type { CotizacionONE, FormatoONE, LogisticaCaficultorONE, ProductoONE } from '../../types'
import { calcularPrecioFinal } from '../../config'
import { etiquetaPeso, formatoDePeso, pesosVerde } from '../../pesos'
import { fetchCotizacionesNegocio, fetchLogisticaCaficultor } from '../../service'
import { costoOpcionTxt, envioTrato, estaAbierta, HORAS_RESPUESTA, soles } from '../../negociacion'
import { FALTA_CATA } from '../../muestras'
import { kgLibres, kgMinimo } from '../../pages/negocio/_shared/resumenNegocio'
import { rutaOferta } from '../../pages/negocio/_shared/rutas'

const FUENTE = 'Montserrat, sans-serif'
const formatosDe = (p: ProductoONE): { key: FormatoONE; label: string; kg: number }[] =>
  pesosVerde(p).map(kg => ({ key: formatoDePeso(kg) as FormatoONE, label: etiquetaPeso(kg), kg }))

/** El lote tiene precio publicado y además acepta ofertas. */
export const EtiquetaNegociable: React.FC = () => (
  <span style={{ fontSize: 10, fontWeight: 700, background: 'rgba(143,175,138,.15)', color: 'var(--tw-sage-d)', border: '1px solid rgba(143,175,138,.4)', borderRadius: 4, padding: '2px 7px' }}>🤝 Negociable</span>
)

export const CajaNegociable: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ border: '1px solid var(--tw-border)', borderRadius: 10, padding: '10px 12px', fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>
    <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>🤝 Precio negociable</div>
    {children}
  </div>
)

const Etiqueta: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.07em', color: 'var(--tw-text-muted)' }}>{children}</div>
)

const CompraVerde: React.FC<{
  producto: ProductoONE
  negociable: boolean
  /** Empresa aprobada: puede comprar y ofertar. Sin esto (el dueño del lote) es solo lectura. */
  negocioId: string | null
  onAgregar: (p: ProductoONE, formato: FormatoONE, qty: number) => void
  onOfertar?: (p: ProductoONE, kg: number) => void
  /** MUE-08: tiene una muestra activa de este lote sin catar. */
  porCatar?: boolean
}> = ({ producto, negociable, negocioId, onAgregar, onOfertar, porCatar = false }) => {
  const disponible = kgLibres(producto)
  const minimo = kgMinimo(producto) ?? 1
  const formatos = formatosDe(producto)
  const [elegido, setElegido] = useState(0)
  const formato = formatos[elegido] ?? formatos[0]
  const [qty, setQty] = useState(1)
  const [agregado, setAgregado] = useState(false)
  const [abierta, setAbierta] = useState<CotizacionONE | undefined>()
  const [log, setLog] = useState<LogisticaCaficultorONE | null>(null)

  useEffect(() => {
    let vigente = true
    setElegido(0); setQty(1); setAgregado(false); setAbierta(undefined); setLog(null)
    if (negocioId && negociable) {
      fetchCotizacionesNegocio(negocioId)
        .then(cs => { if (vigente) setAbierta(cs.find(c => c.productoId === producto.id && c.rondas?.length && estaAbierta(c))) })
        .catch(() => { /* sin esto el botón lleva al formulario, que también revisa si ya hay una oferta */ })
      fetchLogisticaCaficultor(producto.caficultorId).then(l => { if (vigente) setLog(l) }).catch(() => { /* no se muestra el envío */ })
    }
    return () => { vigente = false }
  }, [producto.id, producto.caficultorId, negocioId, negociable])

  const precio = calcularPrecioFinal(producto.precioBaseKgCents, formato.key)
  const kg = formato.kg * qty
  const enVenta = producto.status === 'activo' && disponible > 0
  const envio = (modo: 'agencia' | 'domicilio') => {
    const e = envioTrato(log, modo, kg, true)
    const desde = envioTrato(log, modo, kg, false).gratisDesdeKg
    return `${costoOpcionTxt(e, kg)}${desde !== undefined ? ` (gratis desde ${desde} kg)` : ''}`
  }
  const paso: React.CSSProperties = { width: 32, height: 32, border: 'none', background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, cursor: 'pointer' }

  return (
    <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: 14, display: 'flex', flexDirection: 'column', gap: 12, fontFamily: FUENTE }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 28, fontWeight: 800, color: 'var(--tw-terra)' }}>{soles(negocioId ? precio : producto.precioBaseKgCents)}</span>
          <span style={{ fontSize: 11, color: 'var(--tw-text-muted)', marginLeft: 4 }}>/ {negocioId ? formato.label : 'kg'}</span>
        </div>
        {negociable && <EtiquetaNegociable />}
      </div>
      <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>
        Precio publicado {soles(producto.precioBaseKgCents)}/kg · {disponible} kg disponibles
      </div>

      {negocioId && <>
        <div>
          <Etiqueta>Formato</Etiqueta>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 6 }}>
            {formatos.map((f, i) => {
              const on = f.key === formato.key
              const sinStock = f.kg > disponible
              return (
                <button key={f.key} type="button" aria-pressed={on} disabled={sinStock} title={sinStock ? 'Sin stock suficiente' : undefined}
                  onClick={() => { setElegido(i); setQty(q => Math.max(1, Math.min(q, Math.floor(disponible / f.kg)))) }}
                  style={{
                    padding: '6px 11px', borderRadius: 7, cursor: sinStock ? 'not-allowed' : 'pointer', opacity: sinStock ? 0.45 : 1,
                    border: `1px solid ${on ? 'var(--tw-terra)' : 'var(--tw-border)'}`, background: on ? 'var(--tw-terra)' : 'transparent',
                    color: on ? '#fff' : 'var(--tw-text)', fontSize: 11, fontWeight: 600, fontFamily: FUENTE,
                  }}>{f.label}</button>
              )
            })}
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <Etiqueta>Cantidad</Etiqueta>
          <div style={{ display: 'flex', alignItems: 'center', border: '1px solid var(--tw-border)', borderRadius: 8, overflow: 'hidden' }}>
            <button type="button" aria-label="Menos" style={paso} onClick={() => setQty(q => Math.max(1, q - 1))}>−</button>
            <span aria-live="polite" style={{ padding: '0 14px', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{qty}</span>
            <button type="button" aria-label="Más" style={paso} onClick={() => setQty(q => (q + 1) * formato.kg <= disponible ? q + 1 : q)}>+</button>
          </div>
        </div>
        <button type="button" disabled={!enVenta || formato.kg > disponible} onClick={() => { onAgregar(producto, formato.key, qty); setAgregado(true) }}
          style={{
            width: '100%', padding: '12px 16px', borderRadius: 10, border: 'none', background: enVenta ? 'var(--tw-terra)' : 'var(--tw-border)', color: '#fff',
            fontSize: 13, fontWeight: 700, cursor: enVenta ? 'pointer' : 'not-allowed', display: 'flex', justifyContent: 'space-between', gap: 8, fontFamily: FUENTE,
          }}>
          <span>{enVenta ? `Agregar al carrito · ${formato.label} × ${qty}` : producto.status === 'pausado' ? 'No disponible temporalmente' : 'Agotado'}</span>
          {enVenta && <span style={{ fontWeight: 800 }}>{soles(precio * qty)}</span>}
        </button>
        {agregado && (
          <div role="status" style={{ fontSize: 12, color: 'var(--tw-sage-d)', fontWeight: 700 }}>
            ✓ Agregado. <button type="button" onClick={() => navigate('/carrito')} style={{ background: 'none', border: 0, padding: 0, color: 'var(--tw-terra)', font: 'inherit', cursor: 'pointer', textDecoration: 'underline' }}>Ir al carrito</button>
          </div>
        )}
      </>}

      {negociable && <CajaNegociable>
        {!negocioId ? 'Los negocios verificados pueden hacerte ofertas por este lote.' : !enVenta && !abierta ? 'No recibe ofertas por ahora.' : porCatar && !abierta ? FALTA_CATA : <>
          Propón precio, cantidad y envío. El caficultor responde en un máximo de {HORAS_RESPUESTA} h.
          {log && <><br />🚚 Agencia: {envio('agencia')} · Domicilio: {envio('domicilio')}.</>}
          <button type="button" onClick={() => abierta ? navigate(rutaOferta(abierta.id)) : onOfertar?.(producto, Math.max(minimo, Math.min(kg, disponible)))}
            style={{
              display: 'block', width: '100%', minHeight: 40, marginTop: 9, borderRadius: 9, border: '1.5px solid var(--tw-terra)',
              background: 'transparent', color: 'var(--tw-terra)', fontFamily: FUENTE, fontSize: 12, fontWeight: 700, cursor: 'pointer',
            }}>{abierta ? 'Ver mi oferta en curso' : 'Hacer oferta'}</button>
        </>}
      </CajaNegociable>}
    </div>
  )
}

export default CompraVerde

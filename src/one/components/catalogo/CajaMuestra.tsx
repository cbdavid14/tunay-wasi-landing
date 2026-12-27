// Muestra física de un lote verde en su detalle: solo empresa aprobada (MUE-01). Se pide y se sigue en /negocio/muestras.
// Mockup: tunay-wasi-docs/static/mockups/screens/simulador-home.html (buildMuestraHtml)
import React, { useEffect, useState } from 'react'
import { navigate } from '@/router'
import type { LogisticaCaficultorONE, Muestra, ProductoONE } from '../../types'
import { fetchLogisticaCaficultor } from '../../service'
import { activaDelLote, codigoMuestra, configMuestra, envioMuestra, errorSolicitud, etiquetaMuestra, pesoTxt } from '../../muestras'
import { agenciasDe, soles } from '../../negociacion'
import { rutaMuestra, rutaNuevaMuestra } from '../../pages/negocio/_shared/rutas'

const CajaMuestra: React.FC<{ producto: ProductoONE; negocioId: string; muestras: Muestra[] }> = ({ producto, negocioId, muestras }) => {
  const config = configMuestra(producto)
  const ya = activaDelLote(muestras, producto.id)
  const [log, setLog] = useState<LogisticaCaficultorONE | null | undefined>(undefined)
  const pedir = !!config && !ya && config.stock > 0
  useEffect(() => {
    if (!pedir) return
    let vigente = true
    setLog(undefined)
    fetchLogisticaCaficultor(producto.caficultorId).catch(() => null).then(l => { if (vigente) setLog(l) })
    return () => { vigente = false }
  }, [pedir, producto.caficultorId])

  if (!config && !ya) return null
  const boton = (txt: string, ruta: string, bloqueado = false) => (
    <button type="button" disabled={bloqueado} onClick={() => navigate(ruta)}
      style={{
        display: 'block', width: '100%', minHeight: 40, marginTop: 9, borderRadius: 9, border: '1.5px solid var(--tw-sage-d)', background: 'transparent',
        color: 'var(--tw-sage-d)', fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700, cursor: bloqueado ? 'not-allowed' : 'pointer', opacity: bloqueado ? 0.45 : 1,
      }}>{txt}</button>
  )
  const tarifas = log ? [agenciasDe(log).length ? envioMuestra(log, 'agencia') : null, envioMuestra(log, 'domicilio')].filter(e => e?.estado === 'tarifa').map(e => e!.costoCents) : []
  const error = errorSolicitud(producto, muestras, negocioId)
  return (
    <div style={{ border: '1px solid var(--tw-border)', borderRadius: 10, padding: '10px 12px', fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)' }}>🧪 Muestra para catar</div>
      {ya ? <>{codigoMuestra(ya.id)} · {etiquetaMuestra(ya, 'neg').label}{boton('Ver mi muestra', rutaMuestra(ya.id))}</>
        : !config || config.stock <= 0 ? 'No quedan muestras de este lote.'
        : log === undefined ? 'Cargando el costo de envío…'
        : !tarifas.length ? 'El caficultor aún no publicó su tarifa de envío, así que no se puede pedir.'
        : <>
          {pesoTxt(config.pesoGramos)} · {config.costoCents ? soles(config.costoCents) : 'Gratis'} · Envío desde {soles(Math.min(...tarifas))}<br />
          {error || 'Pagas solo si el caficultor acepta.'}{boton('Solicitar muestra', rutaNuevaMuestra(producto.id), !!error)}
        </>}
    </div>
  )
}

export default CajaMuestra

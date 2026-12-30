// Campos de una oferta (los usan "Hacer oferta" y el diálogo de contraoferta) y su estado.
import React, { useState } from 'react'
import type { LogisticaCaficultorONE, MetodoPagoTrato, RondaCotizacion, UsuarioONE } from '../../../types'
import {
  agenciasDe, costoOpcionTxt, costoTxt, envioTrato, NOTA_ENVIO, PLAZOS_DESPACHO, ponerEnvio, type Condiciones, type Entrega,
} from '../../../negociacion'
import { CULQI_CONFIGURADO } from '@/features/checkout/adapters/culqiAdapter'
import { useFeatures } from '../../../features'

const METODOS_PAGO: { id: MetodoPagoTrato; ico: string; t: string; sub: string; der?: string }[] = [
  { id: 'transferencia', ico: '🏦', t: 'Transferencia bancaria', sub: 'BCP / Interbank · hasta 24 h para confirmar' },
  { id: 'culqi', ico: '💳', t: 'Tarjeta / Yape / Billeteras', sub: 'Pago en línea, procesado por Culqi', der: 'Instantáneo' },
]

/** Métodos que se pueden usar ahora: la tarjeta, solo con Culqi configurado y su interruptor encendido. */
export function useMetodosPago() {
  const { pagoTarjeta } = useFeatures()
  const metodos = METODOS_PAGO.filter(m => m.id !== 'culqi' || (CULQI_CONFIGURADO && pagoTarjeta))
  return { metodos, valido: (m?: MetodoPagoTrato): MetodoPagoTrato => metodos.some(x => x.id === m) ? m! : 'transferencia' }
}

/** Opción de una lista de selección única. */
export const Opcion: React.FC<{
  on: boolean; ico?: string; t: string; sub?: string; der?: string; disabled?: boolean; onClick: () => void
}> = ({ on, ico, t, sub, der, disabled, onClick }) => (
  <button type="button" className="nx-env-h" aria-pressed={on} disabled={disabled} onClick={onClick}>
    <i />{ico && <span className="ico" aria-hidden="true">{ico}</span>}
    <span className="txt">{t}{sub && <small>{sub}</small>}</span>{der && <em>{der}</em>}
  </button>
)

export const SelectorMetodo: React.FC<{ valor: MetodoPagoTrato; onCambio: (m: MetodoPagoTrato) => void }> = ({ valor, onCambio }) => {
  const { metodos } = useMetodosPago()
  return <>
    {metodos.map(m => (
      <div key={m.id} className={`nx-env${m.id === valor ? ' on' : ''}`}>
        <Opcion on={m.id === valor} ico={m.ico} t={m.t} sub={m.sub} der={m.der} onClick={() => onCambio(m.id)} />
      </div>
    ))}
  </>
}

interface Form { kg: string; precio: string; plazo: string; metodo: MetodoPagoTrato; mensaje: string; entrega: Entrega | null }

export interface FormOferta {
  form: Form
  set: (c: Partial<Form>) => void
  oferta: Condiciones
  log: LogisticaCaficultorONE | null | undefined
  listaCents: number
  previa?: RondaCotizacion
  direcciones: string[]
}

export function direccionesDe(u: UsuarioONE | null): string[] {
  const guardadas = [...(u?.negocio?.direcciones ?? [])]
    .sort((a, b) => Number(b.esPrincipal) - Number(a.esPrincipal))
    .map(d => [d.direccion, d.distrito, d.provincia].filter(Boolean).join(', '))
  return [...new Set([...guardadas, u?.empresa?.dirEnvio?.trim() ?? ''].filter(Boolean))]
}

/** `log`: undefined mientras carga la configuración de envío del caficultor. */
export function useFormOferta({ usuario, log, listaCents, previa, kgInicial }: {
  usuario: UsuarioONE | null
  log: LogisticaCaficultorONE | null | undefined
  listaCents: number
  previa?: RondaCotizacion
  kgInicial?: number
}): FormOferta {
  const direcciones = direccionesDe(usuario)
  const { valido } = useMetodosPago()
  const [guardado, setForm] = useState<Form>(() => ({
    kg: String(previa?.kgSolicitados ?? kgInicial ?? 30),
    precio: ((previa?.precioOfertadoCents ?? Math.round(listaCents * 0.9 / 50) * 50) / 100).toFixed(2),
    plazo: previa?.plazoEntrega || PLAZOS_DESPACHO[1],
    metodo: previa?.metodoPago ?? 'transferencia',
    mensaje: '',
    entrega: previa?.envio ?? null,
  }))
  const form = { ...guardado, metodo: valido(guardado.metodo) }
  // Hasta que elijan: la primera agencia del caficultor o, si no trabaja con ninguna, la dirección principal.
  const primera = agenciasDe(log)[0]
  const entrega: Entrega = form.entrega ?? (primera
    ? { modo: 'agencia', agenciaId: primera.id, agenciaNombre: primera.nombre }
    : { modo: 'domicilio', direccion: direcciones[0] ?? '' })
  const kg = Math.floor(Number(form.kg)) || 0
  const precioCents = Math.round(Number(form.precio) * 100) || 0
  return {
    form, log, listaCents, previa, direcciones,
    set: c => setForm(f => ({ ...f, ...c })),
    oferta: {
      kgSolicitados: kg,
      precioOfertadoCents: precioCents,
      plazoEntrega: form.plazo,
      mensaje: form.mensaje.trim(),
      metodoPago: form.metodo,
      envio: ponerEnvio(entrega, log, kg, precioCents, listaCents, previa),
    },
  }
}

export const CampoKg: React.FC<{ f: FormOferta }> = ({ f }) => (
  <label className="nx-campo">Cantidad
    <span className="nx-in"><input type="number" inputMode="numeric" min={1} step={1} value={f.form.kg} onChange={e => f.set({ kg: e.target.value })} /> kg</span>
  </label>
)
export const CampoPrecio: React.FC<{ f: FormOferta }> = ({ f }) => (
  <label className="nx-campo">Precio por kg
    <span className="nx-in">S/ <input type="number" inputMode="decimal" min={0.5} step={0.5} value={f.form.precio} onChange={e => f.set({ precio: e.target.value })} /></span>
  </label>
)
export const CampoMensaje: React.FC<{ f: FormOferta }> = ({ f }) => (
  <label className="nx-campo">Aclaración (opcional, no cambia las condiciones)
    <textarea className="nx-area" maxLength={300} placeholder="Ej.: preferimos recibirlo por la mañana" value={f.form.mensaje} onChange={e => f.set({ mensaje: e.target.value })} />
  </label>
)
export const CampoPago: React.FC<{ f: FormOferta }> = ({ f }) => (
  <SelectorMetodo valor={f.form.metodo} onCambio={metodo => f.set({ metodo })} />
)

export const CampoEnvio: React.FC<{ f: FormOferta }> = ({ f }) => {
  const { log, oferta, direcciones } = f
  const envio = oferta.envio!
  const kg = oferta.kgSolicitados
  const conDescuento = oferta.precioOfertadoCents < f.listaCents
  const agencias = agenciasDe(log)
  const [otra, setOtra] = useState(() => envio.modo === 'domicilio' && !!envio.direccion && !direcciones.includes(envio.direccion))
  const escribir = otra || !direcciones.length
  const elegir = (entrega: Entrega) => f.set({ entrega })
  const domicilio = (direccion: string) => elegir({ modo: 'domicilio', direccion })

  if (log === undefined) return <p className="nx-s">Cargando las opciones de envío del caficultor…</p>

  const cabecera = (modo: 'agencia' | 'domicilio') => {
    const on = envio.modo === modo
    const e = on && envio.ajustado ? envio : envioTrato(log, modo, kg, conDescuento)
    const desde = envioTrato(log, modo, kg, false).gratisDesdeKg
    const sub = on && envio.ajustado ? 'Ajustado por el caficultor'
      : conDescuento || desde === undefined ? ''
      : `Gratis desde ${desde} kg${kg < desde ? ` · te faltan ${desde - kg} kg` : ''}`
    return { on, sub, der: on && envio.ajustado ? costoTxt(e) : costoOpcionTxt(envioTrato(log, modo, kg, conDescuento), kg), no: !on && e.estado === 'no_disponible' }
  }
  const ag = cabecera('agencia')
  const dom = cabecera('domicilio')
  const hayGratis = envioTrato(log, 'agencia', kg, false).gratisDesdeKg !== undefined || envioTrato(log, 'domicilio', kg, false).gratisDesdeKg !== undefined

  return (
    <div style={{ marginBottom: 14 }}>
      {agencias.length > 0 && (
        <div className={`nx-env${ag.on ? ' on' : ''}`}>
          <Opcion on={ag.on} ico="📦" t="Retiro en agencia" sub={ag.sub} der={ag.der}
            onClick={() => { if (!ag.on) elegir({ modo: 'agencia', agenciaId: agencias[0].id, agenciaNombre: agencias[0].nombre }) }} />
          {ag.on && (
            <div className="nx-sub">
              {agencias.map(a => (
                <Opcion key={a.id} on={envio.agenciaId === a.id} t={a.nombre} onClick={() => elegir({ modo: 'agencia', agenciaId: a.id, agenciaNombre: a.nombre })} />
              ))}
              <div className="nx-s">📍 El caficultor te avisa cuando tu paquete está listo para recoger.</div>
            </div>
          )}
        </div>
      )}
      <div className={`nx-env${dom.on ? ' on' : ''}`}>
        <Opcion on={dom.on} ico="🚚" t="Entrega a domicilio" sub={dom.sub} der={dom.der} disabled={dom.no}
          onClick={() => { if (!dom.on) { setOtra(false); domicilio(direcciones[0] ?? '') } }} />
        {dom.on && (
          <div className="nx-sub">
            {direcciones.map(d => (
              <Opcion key={d} on={!escribir && envio.direccion === d} t={d} onClick={() => { setOtra(false); domicilio(d) }} />
            ))}
            {direcciones.length > 0 && <Opcion on={escribir} t="Otra dirección" onClick={() => { if (!otra) { setOtra(true); domicilio('') } }} />}
            {escribir && (
              <input className="nx-sel" style={{ marginTop: 0 }} aria-label="Dirección de entrega" maxLength={200}
                placeholder="Calle y número, distrito, provincia" value={envio.direccion ?? ''} onChange={e => domicilio(e.target.value)} />
            )}
            <div className="nx-s">📍 Elige la dirección de entrega.</div>
          </div>
        )}
      </div>
      {envio.ajustado
        ? <div className="nx-s">El caficultor puso este costo para {kg} kg con esta entrega. Si cambias la entrega o los kg, se calcula de nuevo.</div>
        : envio.estado === 'recoger'
          ? <div className="nx-s">{NOTA_ENVIO}</div>
          : conDescuento && hayGratis && <div className="nx-s">El envío gratis aplica solo a precio de lista. El caficultor puede ajustar este costo al responder.</div>}
      <label className="nx-campo" style={{ marginTop: 14 }}>Plazo de despacho
        <select className="nx-sel" value={f.form.plazo} onChange={e => f.set({ plazo: e.target.value })}>
          {[...new Set([...PLAZOS_DESPACHO, f.previa?.plazoEntrega || PLAZOS_DESPACHO[1]])].map(p => <option key={p} value={p}>{p}</option>)}
        </select>
      </label>
    </div>
  )
}

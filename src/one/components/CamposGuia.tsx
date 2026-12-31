import React, { useEffect, useId, useState } from 'react'
import { Ayuda } from './Ayuda'
import { agenciaDeGuia, pideClave, type GuiaForm } from '../guia'
import { fetchLogisticaCaficultor } from '../service'
import type { AgenciaONE } from '../types'
import { agenciaLabel } from '../pages/consumo/_shared/pedidoB2C'

/** Solo si el comprador no eligió agencia y no se pudo leer la configuración del caficultor. */
const AGENCIAS: Array<[string, string]> = [
  ['olva', 'Olva Courier'], ['shalom', 'Shalom'], ['cruz_del_sur_cargo', 'Cruz del Sur Cargo'],
]
const DIRECTA: [string, string] = ['otra', 'Entrega directa']

interface Props {
  agencia: string
  /** El comprador ya eligió la agencia entre las del caficultor: no se vuelve a elegir. */
  fija: boolean
  /** Se recoge en agencia: puede llevar clave. */
  recojo: boolean
  caficultorId: string
  onAgencia: (a: string) => void
  valor: GuiaForm
  onCambio: (v: GuiaForm) => void
  inputStyle: React.CSSProperties
  labelStyle: React.CSSProperties
}

/** Agencia y datos de la guía al despachar. Cada courier pide lo que trae impreso su comprobante. */
export const CamposGuia: React.FC<Props> = ({ agencia, fija, recojo, caficultorId, onAgencia, valor, onCambio, inputStyle, labelStyle }) => {
  const id = useId()
  const [opciones, setOpciones] = useState<Array<[string, string]>>([...AGENCIAS, DIRECTA])
  useEffect(() => {
    if (fija) return
    let vivo = true
    fetchLogisticaCaficultor(caficultorId).then(log => {
      const suyas = Object.entries(log?.agenciasActivas ?? {}).filter(([, on]) => on)
        .map(([a]): [string, string] => [agenciaDeGuia(a), log?.agenciasMap?.[a] ?? agenciaLabel(a as AgenciaONE)])
      if (!vivo || !suyas.length) return
      setOpciones([...suyas, DIRECTA])
      if (!suyas.some(([a]) => a === agencia)) onAgencia(suyas[0][0])
    }).catch(() => { /* quedan las de siempre */ })
    return () => { vivo = false }
    // Solo al abrir: después manda lo que elija el caficultor
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fija, caficultorId])
  const campo = (k: keyof GuiaForm, etiqueta: string, placeholder: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => (
    <div style={{ minWidth: 0 }}>
      <label style={labelStyle} htmlFor={`${id}-${k}`}>{etiqueta}</label>
      <input
        id={`${id}-${k}`} style={inputStyle} placeholder={placeholder} value={valor[k]} autoComplete="off"
        onChange={e => onCambio({ ...valor, [k]: e.target.value })} {...extra}
      />
    </div>
  )
  const fila = (...hijos: React.ReactNode[]) => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
      {hijos.map((h, i) => <React.Fragment key={i}>{h}</React.Fragment>)}
    </div>
  )
  const nota = (texto: string) => (
    <p style={{ margin: '0 0 12px', fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>{texto}</p>
  )

  return (
    <>
      {!fija && (<>
        <label style={labelStyle} htmlFor={`${id}-agencia`}>Agencia de envío</label>
        <select id={`${id}-agencia`} value={agencia} onChange={e => onAgencia(e.target.value)} style={{ ...inputStyle, cursor: 'pointer' }}>
          {/* La que ya traía el pedido, aunque no esté entre las opciones */}
          {!opciones.some(([v]) => v === agencia) && <option value={agencia}>{agenciaLabel(agencia as AgenciaONE)}</option>}
          {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select>
      </>)}

      {agencia === 'shalom' ? (<>
        {campo('numero', 'Número de orden', 'Ej. 66479331', { inputMode: 'numeric' })}
        {campo('codigo', 'Código', 'Ej. 3KTH', { maxLength: 4, style: { ...inputStyle, textTransform: 'uppercase' } })}
        {nota('El número y el código están en tu ticket de Shalom.')}
      </>) : agencia === 'olva' ? (<>
        {fila(
          campo('numero', 'Número de tracking', 'Ej. 1234567', { inputMode: 'numeric' }),
          campo('codigo', 'Año de emisión', 'Ej. 26', { maxLength: 4, inputMode: 'numeric' }),
        )}
        {nota('Los dos datos están en tu comprobante de Olva.')}
      </>) : campo('numero', 'Código de seguimiento', 'Ej. 2026112800345')}

      {agencia !== 'otra' && <div style={{ margin: '-6px 0 12px' }}><Ayuda k="guia" /></div>}

      {pideClave(agencia, recojo) && (<>
        {campo('clave', 'Clave de recojo (opcional)', 'Ej. 7291', agencia === 'shalom' ? { maxLength: 4, inputMode: 'numeric' } : { maxLength: 8 })}
        {nota('Si pusiste una clave en la agencia, escríbela aquí. El comprador la necesita para recoger y solo la ve en su pedido.')}
      </>)}
    </>
  )
}

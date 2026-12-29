/** Quién recoge en la agencia o recibe el paquete de una empresa: su encargado de compras, y se puede cambiar. */
import React, { useId, useState } from 'react'
import { errorQuienRecoge } from '../envio'
import type { EncargadoCompraB2B, QuienRecogeONE } from '../types'

const celular = (t?: string) => (t ?? '').replace(/\D/g, '').slice(-9)

export const quienRecogeInicial = (e?: EncargadoCompraB2B | null, telefono?: string | null): QuienRecogeONE =>
  ({ nombre: e?.nombre ?? '', dni: e?.dni ?? '', telefono: celular(e?.whatsapp || telefono || '') })

const inp: React.CSSProperties = {
  width: '100%', boxSizing: 'border-box', padding: '9px 10px', borderRadius: 8, border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif',
}

export const QuienRecoge: React.FC<{ valor: QuienRecogeONE; onCambio: (q: QuienRecogeONE) => void; domicilio?: boolean }> = ({ valor, onCambio, domicilio }) => {
  const id = useId()
  const error = errorQuienRecoge(valor)
  const [editando, setEditando] = useState(!!error)
  const campo = (k: keyof QuienRecogeONE, etiqueta: string, max: number, numerico = false) => (
    <label htmlFor={`${id}-${k}`} style={{ display: 'block', marginTop: 8, fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)' }}>{etiqueta}
      <input id={`${id}-${k}`} data-quien={k} style={{ ...inp, marginTop: 4 }} maxLength={max} inputMode={numerico ? 'numeric' : undefined} autoComplete="off" value={valor[k]}
        onChange={e => onCambio({ ...valor, [k]: numerico ? e.target.value.replace(/\D/g, '') : e.target.value })} />
    </label>
  )
  const boton = (t: string, onClick: () => void, disabled = false) => (
    <button type="button" disabled={disabled} onClick={onClick} style={{ border: 'none', background: 'none', padding: 0, marginTop: 10, color: 'var(--tw-terra)', fontSize: 11, fontWeight: 700, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? .5 : 1, fontFamily: 'Montserrat, sans-serif' }}>{t}</button>
  )
  return (
    <div data-quien-recoge style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', marginBottom: 12, fontFamily: 'Montserrat, sans-serif', fontSize: 11, lineHeight: 1.5, color: 'var(--tw-text-muted)' }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 6 }}>🪪 {domicilio ? '¿Quién recibe?' : '¿Quién recoge?'}</div>
      {editando ? <>
        {campo('nombre', 'Nombre y apellido', 80)}
        {campo('dni', 'DNI', 8, true)}
        {campo('telefono', 'Celular', 9, true)}
        {error && <div role="status" style={{ marginTop: 6 }}>{error}</div>}
        {boton('Listo ✓', () => setEditando(false), !!error)}
      </> : <>
        <div style={{ fontSize: 12, fontWeight: 600, color: 'var(--tw-text)' }}>{valor.nombre}</div>
        <div>DNI {valor.dni} · {valor.telefono}</div>
        <div style={{ marginTop: 6 }}>{domicilio ? 'Quien entrega puede pedirle su DNI.' : 'La agencia le pedirá su DNI.'} El caficultor ve estos datos cuando el pago está confirmado.</div>
        {boton('Cambiar →', () => setEditando(true))}
      </>}
    </div>
  )
}

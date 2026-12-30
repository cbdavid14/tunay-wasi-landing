// Página de ingreso, espera e invitación a la app: a la izquierda, para qué sirve; a la derecha, el paso.
import React from 'react'
import { Marco } from './Marco'

const VENDER = { i: '🌱', t: <>Tu café, <em>al precio que tú pones.</em></>, l: ['Publica tu café verde, tostado o molido', '0% de comisión en esta etapa', 'Tu pago está asegurado antes de despachar'] }
const COMPRAR = { i: '☕', t: <>Café peruano, <em>directo de quien lo cultiva.</em></>, l: ['Conoce la finca, la variedad y el proceso', 'Guardamos tu pago hasta que recibas tu café', 'Boleta o factura según tu cuenta'] }

export const PantallaIngreso: React.FC<{ rol?: string | null; volver?: boolean; children: React.ReactNode }> = ({ rol, volver, children }) => {
  const { i, t, l } = rol === 'seller' ? VENDER : COMPRAR
  return (
    <Marco corto volver={volver}>
      <div className="ing">
        <aside className="fin ing-v"><div className="gran" aria-hidden="true">{i}</div><h2>{t}</h2><ul>{l.map(x => <li key={x}>{x}</li>)}</ul></aside>
        <div className="pan fija">{children}</div>
      </div>
    </Marco>
  )
}

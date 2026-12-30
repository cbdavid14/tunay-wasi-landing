// Barras de «Reparto por operación» de la portada. Los datos salen de configurations/comisiones.
import { useEffect, useState } from 'react'
import { obtenerReparto } from '../../comision'
import { leerReparto, type TramoReparto } from '../../reparto'

function Barra({ titulo, tramos }: { titulo: string; tramos: TramoReparto[] }) {
  return (
    <div className="ed-reparto">
      <div className="ed-reparto-titulo">{titulo}</div>
      <div className="ed-split-bar" role="img" aria-label={`${titulo}: ${tramos.map(t => `${t.pct}% ${t.label}`).join(', ')}`}>
        {tramos.filter(t => t.pct > 0).map(t => (
          <div key={t.key} style={{ width: `${t.pct}%`, background: t.color }}>{t.pct}%</div>
        ))}
      </div>
      <ul className="ed-reparto-lista">
        {tramos.map(t => (
          <li key={t.key}>
            <i style={{ background: t.color }} aria-hidden="true" />
            <div><strong>{t.pct}% · {t.label}</strong><span>{t.detail}</span></div>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function BarrasReparto() {
  const [reparto, setReparto] = useState(() => leerReparto(null))
  useEffect(() => { obtenerReparto().then(setReparto) }, [])
  return (
    <>
      <Barra titulo="Café tostado o molido" tramos={reparto.b2c} />
      <Barra titulo="Café verde" tramos={reparto.b2b} />
    </>
  )
}

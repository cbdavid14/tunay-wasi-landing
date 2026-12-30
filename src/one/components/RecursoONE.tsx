// /recursos/{id} · La guía o la plantilla, para verla o descargarla.
// Mockup: tunay-wasi-docs/static/mockups/screens/landing-regalos.html
import React, { useState } from 'react'
import { Marco, Ventana } from '../publicas/Marco'
import { AsistenteCostos } from '../publicas/AsistenteCostos'
import type { DatosRegalo } from '../publicas/regalos'

const RecursoONE: React.FC<{ regalo: DatosRegalo }> = ({ regalo: r }) => {
  const [hoja, setHoja] = useState<number | null>(null)
  const mover = (n: number) => setHoja(h => h === null ? h : (h + n + r.hojas.length) % r.hojas.length)
  return (
    <Marco volver>
      <header className="cab"><h2 role="heading" aria-level={1}>Tu regalo, <em>listo para usar</em></h2><p>Gratis. Descárgalo o míralo aquí mismo.</p></header>
      <div className="reg-1 txt-l">
        <span className="cupo">{r.para}</span><h3 style={{ fontSize: 36 }}>{r.titulo}</h3><p>{r.detalle}</p>
        {r.cosa === 'plantilla' ? <AsistenteCostos regalo={r} /> : <div className="reg-c"><a className="cta" href={r.archivo} download>Descargar la {r.cosa}</a><span>{r.formato}</span></div>}
        <div className={`reg-h${r.cosa === 'plantilla' ? ' xl' : ''}`}>
          {r.hojas.map(([src, nombre], i) => <button key={src} type="button" aria-label={`Ampliar: ${nombre}`} onClick={() => setHoja(i)}><img src={src} alt={`${r.titulo}. ${nombre}`} loading="lazy" /></button>)}
        </div>
      </div>
      {hoja !== null && <Ventana titulo={r.hojas[hoja][1]} className="visor" onCerrar={() => setHoja(null)}>
        <img src={r.hojas[hoja][0]} alt={`${r.titulo}. ${r.hojas[hoja][1]}`} />
        <div onKeyDown={e => { if (e.key === 'ArrowRight') mover(1); if (e.key === 'ArrowLeft') mover(-1) }}>
          <button type="button" className="cta lin" onClick={() => mover(-1)}>← Anterior</button><button type="button" className="cta lin" onClick={() => mover(1)}>Siguiente →</button>
        </div>
      </Ventana>}
    </Marco>
  )
}

export default RecursoONE

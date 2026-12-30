// Tarjeta pública del caficultor: la misma en la portada, en /caficultores y en la vista previa de Mi Finca.
// Lo que el caficultor no llenó no se muestra.
import React from 'react'
import { miniatura } from '../../imagenes'
import { aniosCultivando, type FichaCaficultor } from '../../ficha'

export const CSS_CAFICULTOR = `
.cfp-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 250px), 1fr)); gap: 14px; }
.cfp-card { background: var(--tw-card); border: 1px solid var(--tw-border); border-radius: 14px; padding: 16px; display: flex; flex-direction: column; gap: 10px; text-align: left; font-family: Montserrat, sans-serif; color: var(--tw-text); width: 100%; box-sizing: border-box; }
button.cfp-card { cursor: pointer; transition: border-color .15s, transform .15s; }
button.cfp-card:hover { border-color: var(--tw-terra); transform: translateY(-2px); }
.cfp-avatar { width: 44px; height: 44px; border-radius: 50%; object-fit: cover; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-size: 22px; background: linear-gradient(135deg, var(--tw-terra), var(--tw-section-dark)); }
.cfp-name { font-family: 'Cormorant Garamond', serif; font-size: 18px; font-weight: 700; line-height: 1.2; }
.cfp-finca { font-size: 11px; font-style: italic; color: var(--tw-text-muted); }
.cfp-place { font-size: 11px; font-weight: 600; color: var(--tw-terra); }
.cfp-quote { margin: 0; font-family: 'Cormorant Garamond', serif; font-style: italic; font-size: 15px; line-height: 1.45; color: var(--tw-text-muted); overflow-wrap: anywhere; }
.cfp-chips { display: flex; flex-wrap: wrap; gap: 5px; }
.cfp-chip { font-size: 10px; font-weight: 600; padding: 3px 9px; border-radius: 999px; border: 1px solid var(--tw-border-dark); color: var(--tw-text-muted); }
.cfp-chip.lavado { color: #3f74b5; border-color: rgba(63,116,181,.4); background: rgba(63,116,181,.08); }
.cfp-chip.natural { color: #b5483f; border-color: rgba(181,72,63,.4); background: rgba(181,72,63,.08); }
.cfp-chip.honey { color: #a8781e; border-color: rgba(168,120,30,.4); background: rgba(168,120,30,.08); }
.cfp-stats { display: flex; gap: 12px; font-size: 11px; color: var(--tw-text-muted); border-top: 1px solid var(--tw-border); padding-top: 9px; }
.cfp-stats strong { color: var(--tw-text); }
.cfp-foot { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
.cfp-btn { padding: 8px 14px; border-radius: 999px; background: var(--tw-terra); color: #fff; font-size: 11px; font-weight: 700; white-space: nowrap; }
`

const plural = (n: number, uno: string, varios: string) => n === 1 ? uno : varios
export const lugarDe = (f: FichaCaficultor) => [f.distrito, f.region].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i)

export const AvatarCaficultor: React.FC<{ ficha: FichaCaficultor; lado?: number }> = ({ ficha, lado = 44 }) => ficha.foto
  ? <img className="cfp-avatar" src={miniatura(ficha.foto, lado)} alt="" loading="lazy" style={{ width: lado, height: lado }} />
  : <span className="cfp-avatar" aria-hidden style={{ width: lado, height: lado, fontSize: lado / 2 }}>🧑‍🌾</span>

export const ChipsCaficultor: React.FC<{ ficha: FichaCaficultor }> = ({ ficha }) => (
  <span className="cfp-chips">
    {(ficha.variedades ?? []).map(v => <span key={v} className="cfp-chip">{v}</span>)}
    {(ficha.procesos ?? []).map(p => <span key={p} className={`cfp-chip ${p.toLowerCase()}`}>{p}</span>)}
  </span>
)

export const Calificacion: React.FC<{ ficha: FichaCaficultor }> = ({ ficha }) => ficha.scoreConfianza && ficha.totalCalificaciones
  ? <span style={{ fontSize: 12, fontWeight: 700, color: '#b7791f' }}>★ {ficha.scoreConfianza.toFixed(1)} <span style={{ fontWeight: 500, fontSize: 11, color: 'var(--tw-text-muted)' }}>({ficha.totalCalificaciones} {plural(ficha.totalCalificaciones, 'reseña', 'reseñas')})</span></span>
  : <span style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-sage-d)' }}>Nuevo · sin reseñas</span>

export const TarjetaCaficultor: React.FC<{ ficha: FichaCaficultor; lotes: number; onAbrir?: () => void }> = ({ ficha: f, lotes, onAbrir }) => {
  const anios = aniosCultivando(f)
  const contenido = (
    <>
      <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <AvatarCaficultor ficha={f} />
        <span style={{ minWidth: 0, flex: 1, display: 'flex', flexDirection: 'column', gap: 1 }}>
          <span className="cfp-name">{f.nombre}</span>
          <span className="cfp-finca">{f.nombreFinca}</span>
          <span className="cfp-place">{[...lugarDe(f), f.altitudMsnm ? `${f.altitudMsnm} msnm` : ''].filter(Boolean).join(' · ')}</span>
        </span>
      </span>
      {f.frase && <span className="cfp-quote">“{f.frase}”</span>}
      <span style={{ flex: 1 }} />
      <ChipsCaficultor ficha={f} />
      {(anios > 0 || !!f.hectareas || lotes > 0) && (
        <span className="cfp-stats">
          {anios > 0 && <span><strong>{anios}</strong> {plural(anios, 'año', 'años')}</span>}
          {!!f.hectareas && <span><strong>{f.hectareas}</strong> ha</span>}
          {lotes > 0 && <span><strong>{lotes}</strong> {plural(lotes, 'lote', 'lotes')}</span>}
        </span>
      )}
      <span className="cfp-foot"><Calificacion ficha={f} />{onAbrir && <span className="cfp-btn">Ver perfil →</span>}</span>
    </>
  )
  return (
    <>
      <style>{CSS_CAFICULTOR}</style>
      {onAbrir ? <button type="button" className="cfp-card" onClick={onAbrir}>{contenido}</button> : <div className="cfp-card">{contenido}</div>}
    </>
  )
}

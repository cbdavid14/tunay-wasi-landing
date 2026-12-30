// Contenido del perfil público del caficultor. Lo que no llenó en Mi Finca no se muestra.
import React from 'react'
import { miniatura } from '../../imagenes'
import { aniosCultivando, type FichaCaficultor } from '../../ficha'
import { AvatarCaficultor, ChipsCaficultor, CSS_CAFICULTOR, lugarDe } from './TarjetaCaficultor'

const titulo: React.CSSProperties = { margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em' }
const sello: React.CSSProperties = { fontSize: 11, fontWeight: 700, padding: '5px 11px', borderRadius: 999, background: 'var(--tw-sage-muted)', color: 'var(--tw-text)' }
const cuerpo: React.CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.7, color: 'var(--tw-text-muted)', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }

export const PortadaFicha: React.FC<{ ficha: FichaCaficultor; alto: number }> = ({ ficha: f, alto }) => (
  <div style={{ height: alto, borderRadius: 18, position: 'relative', overflow: 'hidden', background: 'linear-gradient(135deg, var(--tw-section-dark), var(--tw-sage-d))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {f.portadaUrl
      ? <img src={miniatura(f.portadaUrl, 1280)} alt={`Finca de ${f.nombre}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <span aria-hidden style={{ fontSize: 64 }}>🌱</span>}
  </div>
)

const CSS_PERFIL = `
  .pf { display: flex; flex-direction: column; gap: 14px; font-family: Montserrat, sans-serif; color: var(--tw-text); }
  .pf-cols { display: grid; grid-template-columns: minmax(0, 1fr) 320px; grid-template-rows: auto 1fr; column-gap: 32px; align-items: start; }
  .pf-principal { grid-row: 1 / 3; min-width: 0; display: flex; flex-direction: column; gap: 18px; }
  .pf-lado, .pf-acciones { background: var(--tw-card); border: 1px solid var(--tw-border); padding: 18px; }
  .pf-lado { border-bottom: none; border-radius: 14px 14px 0 0; padding-bottom: 0; display: flex; flex-direction: column; gap: 16px; }
  .pf-acciones { border-top: none; border-radius: 0 0 14px 14px; display: flex; flex-direction: column; gap: 10px; }
  .pf-datos { display: grid; grid-template-columns: 1fr 1fr; gap: 1px; background: var(--tw-border); border: 1px solid var(--tw-border); border-radius: 12px; overflow: hidden; }
  .pf-datos > div { background: var(--tw-card); padding: 13px 6px; text-align: center; }
  .pf-datos > .ancho { grid-column: 1 / -1; }
  .pf-datos b { display: block; font-family: 'Cormorant Garamond', serif; font-size: 28px; line-height: 1; }
  .pf-datos span { display: block; margin-top: 4px; font-size: 10px; color: var(--tw-text-muted); }
  @media (max-width: 860px) {
    .pf-cols { display: flex; flex-direction: column; align-items: stretch; gap: 18px; }
    .pf-lado { order: -1; }
    .pf-lado, .pf-acciones { background: none; border: none; border-radius: 0; padding: 0; }
  }
`

/** children: los lotes, bajo la historia. acciones: botones, al costado en computadora y al final en celular. */
export const PerfilFicha: React.FC<{ ficha: FichaCaficultor; children?: React.ReactNode; acciones?: React.ReactNode }> = ({ ficha: f, children, acciones }) => {
  const anios = aniosCultivando(f)
  const lugar = [f.distrito, f.provincia, f.region].filter((x, i, a) => x && a.indexOf(x) === i).join(', ')
  const datos: [React.ReactNode, string][] = [
    f.scoreConfianza && f.totalCalificaciones
      ? [`★ ${f.scoreConfianza.toFixed(1)}`, `${f.totalCalificaciones} ${f.totalCalificaciones === 1 ? 'reseña' : 'reseñas'}`] : ['Nuevo', 'Sin reseñas aún'],
    ...(f.altitudMsnm ? [[f.altitudMsnm, 'msnm'] as [React.ReactNode, string]] : []),
    ...(f.hectareas ? [[f.hectareas, 'Hectáreas'] as [React.ReactNode, string]] : []),
    ...(anios ? [[anios, anios === 1 ? 'Año cultivando' : 'Años cultivando'] as [React.ReactNode, string]] : []),
  ]
  return (
    <div className="pf">
      <style>{CSS_CAFICULTOR + CSS_PERFIL}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <AvatarCaficultor ficha={f} lado={64} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(24px, 6vw, 34px)', lineHeight: 1.1 }}>{f.nombre}</h1>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--tw-text-muted)' }}><em style={{ color: 'var(--tw-terra)' }}>{f.nombreFinca}</em>{lugarDe(f).length > 0 && ` · 📍 ${lugar}`}</p>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <span style={sello}>✓ Verificado por TunayWasi</span>
        {f.certsVerificadas.map(c => <span key={c} style={sello}>🏅 {c}</span>)}
      </div>
      <div className="pf-cols">
        <div className="pf-principal">
          {f.frase && <p style={{ margin: 0, borderLeft: '3px solid var(--tw-terra)', padding: '10px 14px', background: 'var(--tw-terra-muted)', borderRadius: '0 8px 8px 0', fontFamily: 'Cormorant Garamond, serif', fontStyle: 'italic', fontSize: 18, lineHeight: 1.45, overflowWrap: 'anywhere' }}>“{f.frase}”</p>}
          {f.historia && <div><h2 style={titulo}>Historia de la finca</h2><p style={cuerpo}>{f.historia}</p></div>}
          {!!f.fotos?.length && (
            <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
              {f.fotos.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" style={{ flex: '0 0 170px' }}><img src={miniatura(u, 170)} alt={`Finca de ${f.nombre}, foto ${i + 1}`} loading="lazy" style={{ width: 170, height: 116, objectFit: 'cover', borderRadius: 12, display: 'block' }} /></a>)}
            </div>
          )}
          {f.impacto && <div style={{ background: 'var(--tw-sage-muted)', borderRadius: 12, padding: '14px 16px' }}><h2 style={titulo}>🌿 Impacto en su comunidad</h2><p style={cuerpo}>{f.impacto}</p></div>}
          {children}
        </div>
        <aside className="pf-lado">
          <div className="pf-datos">
            {datos.map(([v, t], i) => (
              <div key={t} className={i === datos.length - 1 && i % 2 === 0 ? 'ancho' : undefined}>
                <b style={String(v).startsWith('★') ? { color: '#b7791f' } : undefined}>{v}</b>
                <span>{t}</span>
              </div>
            ))}
          </div>
          <div><h2 style={titulo}>Variedades y procesos</h2><ChipsCaficultor ficha={f} /></div>
        </aside>
        <div className="pf-acciones">{acciones}</div>
      </div>
    </div>
  )
}

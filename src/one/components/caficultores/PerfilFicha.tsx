// Contenido del perfil público del caficultor. Lo que no llenó en Mi Finca no se muestra.
import React from 'react'
import { miniatura } from '../../imagenes'
import { aniosCultivando, type FichaCaficultor } from '../../ficha'
import { AvatarCaficultor, ChipsCaficultor, CSS_CAFICULTOR, lugarDe } from './TarjetaCaficultor'

const titulo: React.CSSProperties = { margin: '0 0 6px', fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em' }
const sello: React.CSSProperties = { fontSize: 11, fontWeight: 700, padding: '5px 11px', borderRadius: 999, background: 'var(--tw-sage-muted)', color: 'var(--tw-text)' }
const cuerpo: React.CSSProperties = { margin: 0, fontSize: 14, lineHeight: 1.7, color: 'var(--tw-text-muted)', whiteSpace: 'pre-line', overflowWrap: 'anywhere' }

export const PortadaFicha: React.FC<{ ficha: FichaCaficultor; alto: number }> = ({ ficha: f, alto }) => (
  <div style={{ height: alto, position: 'relative', overflow: 'hidden', background: 'linear-gradient(135deg, var(--tw-section-dark), var(--tw-sage-d))', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    {f.portadaUrl
      ? <img src={miniatura(f.portadaUrl, 700)} alt={`Finca de ${f.nombre}`} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      : <span aria-hidden style={{ fontSize: 64 }}>🌱</span>}
  </div>
)

export const PerfilFicha: React.FC<{ ficha: FichaCaficultor }> = ({ ficha: f }) => {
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
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18, fontFamily: 'Montserrat, sans-serif', color: 'var(--tw-text)' }}>
      <style>{CSS_CAFICULTOR}</style>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
        <AvatarCaficultor ficha={f} lado={64} />
        <div style={{ minWidth: 0 }}>
          <h1 style={{ margin: 0, fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(24px, 6vw, 32px)', lineHeight: 1.1 }}>{f.nombre}</h1>
          <p style={{ margin: '4px 0 0', fontSize: 12, color: 'var(--tw-text-muted)' }}><em style={{ color: 'var(--tw-terra)' }}>{f.nombreFinca}</em>{lugarDe(f).length > 0 && ` · 📍 ${lugar}`}</p>
        </div>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
        <span style={sello}>✓ Verificado por TunayWasi</span>
        {f.certsVerificadas.map(c => <span key={c} style={sello}>🏅 {c}</span>)}
      </div>
      {f.frase && <p style={{ margin: 0, borderLeft: '3px solid var(--tw-terra)', padding: '10px 14px', background: 'var(--tw-terra-muted)', borderRadius: '0 8px 8px 0', fontFamily: 'Cormorant Garamond, serif', fontStyle: 'italic', fontSize: 18, lineHeight: 1.45, overflowWrap: 'anywhere' }}>“{f.frase}”</p>}
      <div style={{ display: 'grid', gridTemplateColumns: `repeat(${datos.length}, 1fr)`, border: '1px solid var(--tw-border)', borderRadius: 12 }}>
        {datos.map(([v, t], i) => (
          <div key={t} style={{ padding: '13px 6px', textAlign: 'center', borderLeft: i ? '1px solid var(--tw-border)' : 'none' }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(20px, 5vw, 28px)', fontWeight: 700, lineHeight: 1 }}>{v}</div>
            <div style={{ marginTop: 4, fontSize: 10, color: 'var(--tw-text-muted)' }}>{t}</div>
          </div>
        ))}
      </div>
      <ChipsCaficultor ficha={f} />
      {f.historia && <section><h2 style={titulo}>Historia de la finca</h2><p style={cuerpo}>{f.historia}</p></section>}
      {!!f.fotos?.length && (
        <div style={{ display: 'flex', gap: 8, overflowX: 'auto', scrollbarWidth: 'none' }}>
          {f.fotos.map((u, i) => <a key={u} href={u} target="_blank" rel="noopener noreferrer" style={{ flex: '0 0 170px' }}><img src={miniatura(u, 170)} alt={`Finca de ${f.nombre}, foto ${i + 1}`} loading="lazy" style={{ width: 170, height: 116, objectFit: 'cover', borderRadius: 12, display: 'block' }} /></a>)}
        </div>
      )}
      {f.impacto && <section style={{ background: 'var(--tw-sage-muted)', borderRadius: 12, padding: '14px 16px' }}><h2 style={titulo}>🌿 Impacto en su comunidad</h2><p style={cuerpo}>{f.impacto}</p></section>}
    </div>
  )
}

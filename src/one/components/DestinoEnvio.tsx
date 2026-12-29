/** Paso Envío del checkout: distrito de destino. Con él se consulta el precio real de cada agencia. */
import React, { useState } from 'react'
import ubigeoInei from '@/data/peru-ubigeo-inei.json'

const INEI = ubigeoInei as unknown as Record<string, Record<string, Array<[string, string]>>>
const ordenar = (xs: string[]) => [...xs].sort((a, b) => a.localeCompare(b, 'es'))

export interface DestinoEnvioONE { ubigeo: string; texto: string }   // texto: «Miraflores, Lima, Lima»

function lugarDe(ubigeo?: string): { depto: string; prov: string } {
  for (const [depto, provs] of Object.entries(INEI)) {
    for (const [prov, distritos] of Object.entries(provs)) {
      if (distritos.some(([codigo]) => codigo === ubigeo)) return { depto, prov }
    }
  }
  return { depto: '', prov: '' }
}

export function nombreDistrito(ubigeo: string): string | undefined {
  const { depto, prov } = lugarDe(ubigeo)
  return INEI[depto]?.[prov]?.find(([codigo]) => codigo === ubigeo)?.[1]
}

export const DestinoEnvio: React.FC<{
  destino?: DestinoEnvioONE
  onChange: (d: DestinoEnvioONE | undefined) => void
  titulo?: string
  ayuda?: string
}> = ({ destino, onChange, titulo = '¿A qué distrito enviamos tu pedido?', ayuda = 'Con tu distrito y el peso del carrito consultamos el precio del envío.' }) => {
  const [{ depto, prov }, setLugar] = useState(() => lugarDe(destino?.ubigeo))
  const distritos = [...(INEI[depto]?.[prov] ?? [])].sort((a, b) => a[1].localeCompare(b[1], 'es'))
  const cambiar = (d: string, p: string) => { setLugar({ depto: d, prov: p }); if (destino) onChange(undefined) }

  const campo = (id: string, etiqueta: string, valor: string, opciones: Array<[string, string]>, alCambiar: (v: string) => void) => (
    <div style={{ minWidth: 0 }}>
      <label htmlFor={id} style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', display: 'block', marginBottom: 4 }}>{etiqueta}</label>
      <select id={id} value={valor} disabled={!opciones.length} onChange={e => alCambiar(e.target.value)} style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', border: '1px solid var(--tw-border)', borderRadius: 7, background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif' }}>
        <option value="">Elige</option>
        {opciones.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
    </div>
  )
  const iguales = (xs: string[]) => ordenar(xs).map(x => [x, x] as [string, string])

  return (
    <div style={{ background: 'var(--tw-card)', border: `1px solid ${destino ? 'var(--tw-border)' : 'var(--tw-terra)'}`, borderRadius: 12, padding: '14px 16px', marginBottom: 12 }}>
      <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif' }}>📍 {titulo}</div>
      <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', margin: '2px 0 10px' }}>{ayuda}</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', gap: 8 }}>
        {campo('destino-depto', 'Departamento', depto, iguales(Object.keys(INEI)), v => cambiar(v, ''))}
        {campo('destino-prov', 'Provincia', prov, iguales(Object.keys(INEI[depto] ?? {})), v => cambiar(depto, v))}
        {campo('destino-dist', 'Distrito', destino?.ubigeo ?? '', distritos, v => {
          const nombre = distritos.find(([codigo]) => codigo === v)?.[1]
          onChange(nombre ? { ubigeo: v, texto: `${nombre}, ${prov}, ${depto}` } : undefined)
        })}
      </div>
    </div>
  )
}

// /caficultores — todos los caficultores con perfil visible.
import React, { useEffect, useMemo, useState } from 'react'
import { navigate } from '@/router'
import { fetchProductos } from '../../service'
import { fetchFichas } from '../../fichas'
import type { FichaCaficultor } from '../../ficha'
import { TarjetaCaficultor } from './TarjetaCaficultor'

const PaginaCaficultores: React.FC = () => {
  const [fichas, setFichas] = useState<FichaCaficultor[] | null>(null)
  const [lotes, setLotes] = useState<Map<string, number>>(new Map())
  const [fallo, setFallo] = useState(false)
  const [busca, setBusca] = useState('')

  useEffect(() => {
    fetchFichas().then(setFichas).catch(e => { console.error('caficultores', e); setFallo(true) })
    fetchProductos().then(ps => {
      const m = new Map<string, number>()
      for (const p of ps) if (p.status === 'activo') m.set(p.caficultorId, (m.get(p.caficultorId) ?? 0) + 1)
      setLotes(m)
    }).catch(() => {})
  }, [])

  const visibles = useMemo(() => {
    const q = busca.trim().toLowerCase()
    return (fichas ?? [])
      .filter(f => !q || [f.nombre, f.nombreFinca, f.distrito, f.provincia, f.region, ...(f.variedades ?? []), ...(f.procesos ?? [])].join(' ').toLowerCase().includes(q))
      .sort((a, b) => (lotes.get(b.uid) ?? 0) - (lotes.get(a.uid) ?? 0) || a.nombre.localeCompare(b.nombre))
  }, [fichas, lotes, busca])

  const aviso = (t: string) => <p style={{ padding: 30, textAlign: 'center', fontSize: 13, color: 'var(--tw-text-muted)' }}>{t}</p>
  return (
    <div style={{ minHeight: '70vh', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', padding: '14px 20px 48px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 1280, margin: '0 auto' }}>
        <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', padding: '4px 0 10px', cursor: 'pointer', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif' }}>← Volver al catálogo</button>
        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap', marginBottom: 18 }}>
          <div>
            <h1 style={{ margin: 0, fontFamily: 'Cormorant Garamond, serif', fontSize: 30 }}>Caficultores</h1>
            <p style={{ margin: '3px 0 0', fontSize: 13, color: 'var(--tw-text-muted)' }}>Conoce a quienes cultivan y publican cada lote</p>
          </div>
          <input type="search" aria-label="Buscar caficultor" value={busca} onChange={e => setBusca(e.target.value)} placeholder="Nombre, región, variedad…"
            style={{ padding: '10px 14px', borderRadius: 999, border: '1px solid var(--tw-border-dark)', background: 'var(--tw-card)', color: 'var(--tw-text)', fontSize: 16, fontFamily: 'Montserrat, sans-serif', width: 'min(100%, 280px)', boxSizing: 'border-box' }} />
        </div>
        {fallo ? aviso('No se pudo cargar la lista. Vuelve a intentarlo en un momento.')
          : !fichas ? aviso('Cargando…')
          : !fichas.length ? aviso('Muy pronto conocerás aquí a nuestros caficultores.')
          : !visibles.length ? aviso('Sin caficultores para esa búsqueda.')
          : <div className="cfp-grid">{visibles.map(f => <TarjetaCaficultor key={f.uid} ficha={f} lotes={lotes.get(f.uid) ?? 0} onAbrir={() => navigate(`/caficultor/${encodeURIComponent(f.uid)}`)} />)}</div>}
      </div>
    </div>
  )
}

export default PaginaCaficultores

/**
 * ActivacionB2B.tsx — Portal B2B con documentación pendiente
 * Estado: estadoActivacion === 'PENDING_DOCS'
 * El buyer_b2b puede navegar el portal pero las compras mayoristas están bloqueadas
 * hasta completar los 3 documentos requeridos.
 */
import React, { useState, type ReactNode } from 'react'
import { NavIcon } from '@/shared/NavIcon'

type DocEstado = 'pendiente' | 'subido' | 'aprobado' | 'rechazado'

interface DocPaso {
  n: number
  titulo: string
  desc: string
  estado: DocEstado
}

interface Props {
  nombre?: string
  razonSocial?: string
  ruc?: string
  docEstados?: { ruc: DocEstado; dni: DocEstado; fichaRuc: DocEstado }
  onSubirDoc?: (tipo: 'ruc' | 'dni' | 'fichaRuc') => void
}

const badgeStyle = (estado: DocEstado): React.CSSProperties => {
  const map: Record<DocEstado, { bg: string; color: string; text: string }> = {
    pendiente: { bg: 'rgba(201,110,75,.1)', color: 'var(--tw-terra)', text: 'Pendiente' },
    subido: { bg: 'rgba(212,168,0,.1)', color: '#d4a800', text: 'En revisión' },
    aprobado: { bg: 'rgba(143,175,138,.12)', color: 'var(--tw-sage)', text: 'Aprobado ✓' },
    rechazado: { bg: 'rgba(239,68,68,.1)', color: '#ef4444', text: 'Rechazado' },
  }
  const s = map[estado]
  return { display: 'inline-block', padding: '2px 10px', borderRadius: 20, background: s.bg, color: s.color, fontSize: 10, fontWeight: 700 }
}

const ActivacionB2B: React.FC<Props> = ({
  nombre = 'Representante',
  razonSocial = 'Mi Empresa S.A.C.',
  ruc = '',
  docEstados = { ruc: 'pendiente', dni: 'pendiente', fichaRuc: 'pendiente' },
  onSubirDoc,
}) => {
  const [tabActivo, setTabActivo] = useState<'inicio' | 'catalogo' | 'cotizaciones' | 'pedidos' | 'config'>('inicio')

  const pasos: DocPaso[] = [
    {
      n: 1,
      titulo: 'Datos de empresa',
      desc: 'RUC → auto-completa razón social, valida en SUNAT',
      estado: docEstados.ruc,
    },
    {
      n: 2,
      titulo: 'Identidad del representante',
      desc: 'DNI + nombre del encargado + foto/documento del DNI para validar identidad',
      estado: docEstados.dni,
    },
    {
      n: 3,
      titulo: 'Ficha RUC',
      desc: 'PDF o foto — confirma que la empresa existe',
      estado: docEstados.fichaRuc,
    },
  ]

  const docTipos: Array<'ruc' | 'dni' | 'fichaRuc'> = ['ruc', 'dni', 'fichaRuc']
  const pendientes = pasos.filter(p => p.estado === 'pendiente' || p.estado === 'rechazado').length
  const todasAprobadas = pasos.every(p => p.estado === 'aprobado')

  const tabs: Array<{ key: 'inicio' | 'catalogo' | 'cotizaciones' | 'pedidos' | 'config'; icon: ReactNode; label: string }> = [
    { key: 'inicio',       icon: <NavIcon name="home" />,      label: 'Inicio' },
    { key: 'catalogo',     icon: <NavIcon name="coffee" />,    label: 'Catálogo' },
    { key: 'cotizaciones', icon: <NavIcon name="clipboard" />, label: 'Cotizaciones' },
    { key: 'pedidos',      icon: <NavIcon name="package" />,   label: 'Pedidos' },
    { key: 'config',       icon: <NavIcon name="settings" />,  label: 'Configuración' },
  ]

  return (
    <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif' }}>
      {/* Header */}
      <header style={{
        height: 52, padding: '0 32px', borderBottom: '1px solid var(--tw-border)',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        background: 'var(--tw-card)', position: 'sticky', top: 0, zIndex: 10,
      }}>
        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>Tunay · Wasi</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <span style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{nombre}</span>
          <div style={{ width: 30, height: 30, borderRadius: '50%', background: 'var(--tw-sage-muted)', border: '1px solid var(--tw-sage)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tw-sage)' }}><NavIcon name="building" size={16} /></div>
        </div>
      </header>

      {/* Banner documentación pendiente */}
      {!todasAprobadas && (
        <div style={{
          background: 'rgba(201,110,75,.08)', borderBottom: '1px solid rgba(201,110,75,.2)',
          padding: '10px 32px', display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <NavIcon name="clipboard" size={16} style={{ color: 'var(--tw-terra)', flexShrink: 0 }} />
          <p style={{ margin: 0, fontSize: 11, color: 'var(--tw-terra)', flex: 1 }}>
            <strong>Completa tu documentación</strong> para habilitar compras mayoristas.{' '}
            <span style={{ fontWeight: 400 }}>{pendientes} paso{pendientes !== 1 ? 's' : ''} pendiente{pendientes !== 1 ? 's' : ''}.</span>
          </p>
          <button
            onClick={() => setTabActivo('inicio')}
            style={{ padding: '5px 14px', borderRadius: 20, background: 'var(--tw-terra)', color: '#fff', border: 'none', fontSize: 11, fontWeight: 700, cursor: 'pointer', flexShrink: 0 }}
          >
            Ver pasos
          </button>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: '200px 1fr', maxWidth: 1100, margin: '0 auto', padding: '32px 24px', gap: 32, alignItems: 'start' }}>
        {/* Nav lateral */}
        <nav style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, overflow: 'hidden' }}>
          {tabs.map(tab => (
            <button
              key={tab.key}
              onClick={() => setTabActivo(tab.key)}
              style={{
                width: '100%', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 10,
                background: tabActivo === tab.key ? 'var(--tw-terra-muted)' : 'transparent',
                borderLeft: `3px solid ${tabActivo === tab.key ? 'var(--tw-terra)' : 'transparent'}`,
                border: 'none', borderBottom: '1px solid var(--tw-border)', cursor: 'pointer',
                fontSize: 12, fontWeight: tabActivo === tab.key ? 700 : 400,
                color: tabActivo === tab.key ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                textAlign: 'left', transition: 'background 0.15s',
              }}
            >
              <span>{tab.icon}</span>
              <span>{tab.label}</span>
            </button>
          ))}
        </nav>

        {/* Contenido */}
        <div>
          {tabActivo === 'inicio' && (
            <div>
              {/* Info empresa */}
              <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '20px 24px', marginBottom: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>
                  <div style={{ width: 48, height: 48, borderRadius: 10, background: 'var(--tw-sage-muted)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>🏢</div>
                  <div>
                    <p style={{ margin: '0 0 2px', fontSize: 15, fontWeight: 700, color: 'var(--tw-text)' }}>{razonSocial}</p>
                    {ruc && <p style={{ margin: 0, fontSize: 11, color: 'var(--tw-text-muted)' }}>RUC {ruc}</p>}
                  </div>
                  <div style={{ marginLeft: 'auto' }}>
                    <span style={badgeStyle(todasAprobadas ? 'aprobado' : 'pendiente')}>
                      {todasAprobadas ? 'Mayorista activo' : 'Documentación pendiente'}
                    </span>
                  </div>
                </div>
                {/* Barra de progreso */}
                <div style={{ display: 'flex', gap: 4 }}>
                  {pasos.map(p => (
                    <div key={p.n} style={{
                      flex: 1, height: 3, borderRadius: 2,
                      background: p.estado === 'aprobado' ? 'var(--tw-sage)' : p.estado === 'subido' ? '#d4a800' : p.estado === 'rechazado' ? '#ef4444' : 'var(--tw-border)',
                    }} />
                  ))}
                </div>
              </div>

              {/* Timeline estado */}
              <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '20px 24px', marginBottom: 24 }}>
                <p style={{ margin: '0 0 16px', fontSize: 11, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Estado de activación</p>
                {[
                  { label: 'Cuenta creada', done: true },
                  { label: `Documentación (${pendientes} pendiente${pendientes !== 1 ? 's' : ''})`, done: todasAprobadas },
                  { label: 'Admin aprueba → compras mayoristas', done: false },
                ].map((item, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                    <div style={{
                      width: 18, height: 18, borderRadius: '50%', flexShrink: 0,
                      background: item.done ? 'var(--tw-sage)' : 'var(--tw-border)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 10, color: item.done ? '#fff' : 'var(--tw-text-faint)',
                    }}>{item.done ? '✓' : ''}</div>
                    <span style={{ fontSize: 12, color: item.done ? 'var(--tw-text)' : 'var(--tw-text-muted)', fontWeight: item.done ? 600 : 400 }}>{item.label}</span>
                  </div>
                ))}
              </div>

              {/* Cards de documentos */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                {pasos.map((p, i) => (
                  <div
                    key={p.n}
                    onClick={() => onSubirDoc?.(docTipos[i])}
                    style={{
                      background: 'var(--tw-card)', border: `1px solid ${p.estado === 'aprobado' ? 'rgba(143,175,138,.4)' : p.estado === 'rechazado' ? 'rgba(239,68,68,.3)' : 'var(--tw-border)'}`,
                      borderRadius: 12, padding: '16px 20px',
                      display: 'flex', alignItems: 'center', gap: 16,
                      cursor: p.estado !== 'aprobado' ? 'pointer' : 'default',
                      transition: 'border-color 0.15s',
                    }}
                  >
                    <div style={{
                      width: 36, height: 36, borderRadius: '50%', flexShrink: 0,
                      background: p.estado === 'aprobado' ? 'var(--tw-sage-muted)' : 'var(--tw-terra-muted)',
                      display: 'flex', alignItems: 'center', justifyContent: 'center',
                      fontSize: 16, fontWeight: 700,
                      color: p.estado === 'aprobado' ? 'var(--tw-sage)' : 'var(--tw-terra)',
                    }}>
                      {p.estado === 'aprobado' ? '✓' : p.n}
                    </div>
                    <div style={{ flex: 1 }}>
                      <p style={{ margin: '0 0 2px', fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>{p.titulo}</p>
                      <p style={{ margin: 0, fontSize: 11, color: 'var(--tw-text-muted)' }}>{p.desc}</p>
                    </div>
                    <span style={badgeStyle(p.estado)}>{badgeStyle(p.estado) && (
                      { pendiente: 'Pendiente', subido: 'En revisión', aprobado: 'Aprobado ✓', rechazado: 'Rechazado' }[p.estado]
                    )}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tabActivo !== 'inicio' && (
            <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '32px 28px', textAlign: 'center' }}>
              {!todasAprobadas ? (
                <>
                  <div style={{ fontSize: 36, marginBottom: 12 }}>🔒</div>
                  <h2 style={{ margin: '0 0 8px', fontSize: 20, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>
                    Sección bloqueada
                  </h2>
                  <p style={{ margin: '0 0 20px', fontSize: 12, color: 'var(--tw-text-muted)' }}>
                    Completa tu documentación para habilitar compras mayoristas.
                  </p>
                  <button
                    onClick={() => setTabActivo('inicio')}
                    style={{ padding: '11px 24px', borderRadius: 10, background: 'var(--tw-terra)', color: '#fff', border: 'none', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                  >
                    Ir a documentación →
                  </button>
                </>
              ) : (
                <>
                  <div style={{ fontSize: 36, marginBottom: 12 }}>✓</div>
                  <h2 style={{ margin: '0 0 8px', fontSize: 20, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>
                    {tabs.find(t => t.key === tabActivo)?.label}
                  </h2>
                  <p style={{ margin: 0, fontSize: 12, color: 'var(--tw-text-muted)' }}>Contenido disponible pronto.</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default ActivacionB2B

import React from 'react'
import { CafLayout, useCaficultorContext } from './_shared/CafLayout'
import PrecioPergaminoWidget from '../../components/PrecioPergaminoWidget'

// ─── Vista onboarding (PENDING_REVIEW) ───────────────────────────────────────
const InicioRevision: React.FC = () => {
  const { caficultor } = useCaficultorContext()
  const nombre = caficultor?.nombre ?? 'Hola'

  const paso: React.CSSProperties = {
    display: 'flex', alignItems: 'center', gap: 10,
    padding: '10px 0', borderBottom: '1px solid var(--tw-border)',
  }
  const pasoDot = (done: boolean, active: boolean): React.CSSProperties => ({
    width: 28, height: 28, borderRadius: '50%', flexShrink: 0,
    display: 'flex', alignItems: 'center', justifyContent: 'center',
    fontSize: 12, fontWeight: 700,
    background: done ? 'var(--tw-sage)' : active ? 'rgba(201,110,75,.15)' : 'rgba(0,0,0,.06)',
    color: done ? '#fff' : active ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
    border: `1.5px solid ${done ? 'var(--tw-sage)' : active ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
  })
  const ctaTerra: React.CSSProperties = {
    padding: '7px 14px', borderRadius: 8, border: 'none',
    background: 'var(--tw-terra)', color: '#fff',
    fontSize: 11, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif',
    whiteSpace: 'nowrap',
  }
  const ctaOutline: React.CSSProperties = {
    padding: '7px 14px', borderRadius: 8,
    border: '1px solid var(--tw-border)', background: 'none',
    color: 'var(--tw-text-muted)', fontSize: 11, fontWeight: 700,
    cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', whiteSpace: 'nowrap',
  }

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Banner bienvenida */}
      <div style={{
        display: 'flex', gap: 14, padding: '16px 18px', borderRadius: 14,
        background: 'rgba(232,184,75,.1)', border: '1px solid rgba(232,184,75,.4)',
        marginBottom: 24,
      }}>
        <div style={{ fontSize: 28, lineHeight: 1, flexShrink: 0 }}>👋</div>
        <div>
          <div style={{ fontSize: 14, fontWeight: 700, color: '#c9a060', marginBottom: 4 }}>
            ¡Hola, {nombre}! Tu cuenta está en revisión.
          </div>
          <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>
            Completa los siguientes pasos para publicar tus lotes en TunayWasi.
          </div>
        </div>
      </div>

      {/* Checklist pasos */}
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>
        Pasos para publicar
      </div>
      <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '4px 16px', marginBottom: 24 }}>
        {/* Paso 1: cuenta creada */}
        <div style={{ ...paso, borderBottom: '1px solid var(--tw-border)' }}>
          <div style={pasoDot(true, false)}>✓</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>Cuenta creada</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>DNI y WhatsApp verificados · Completado</div>
          </div>
          <span style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.3)', borderRadius: 6, padding: '2px 8px' }}>✓ Listo</span>
        </div>
        {/* Paso 2a: identidad */}
        <div style={{ ...paso, borderBottom: '1px solid var(--tw-border)' }}>
          <div style={pasoDot(false, true)}>🪪</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)' }}>Validar mi identidad</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Foto de DNI (anverso + reverso) y selfie con DNI</div>
          </div>
          <button style={ctaTerra}>Subir fotos →</button>
        </div>
        {/* Paso 2b: finca */}
        <div style={{ ...paso, borderBottom: 'none' }}>
          <div style={pasoDot(false, false)}>🌾</div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text-muted)' }}>Datos de mi finca</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Nombre, región, altitud y variedades · Obligatorio para publicar</div>
          </div>
          <button style={ctaOutline}>Registrar →</button>
        </div>
      </div>

      {/* Mientras esperas */}
      <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>
        Mientras esperas
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
        <div>
          <a
            href="/mis-lotes"
            style={{ display: 'block', width: '100%', padding: '13px', borderRadius: 11, border: 'none', background: '#25D366', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', marginBottom: 6, textAlign: 'center', textDecoration: 'none', boxSizing: 'border-box' }}
          >
            + Crear mi primer lote (Borrador)
          </a>
          <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', textAlign: 'center', marginBottom: 12 }}>
            Puedes preparar tu lote ahora · Se publicará al aprobar
          </div>
          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8, padding: '10px 13px', borderRadius: 9, background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.2)' }}>
            <span style={{ fontSize: 14, flexShrink: 0 }}>🔒</span>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.5 }}>
              Para publicar en el catálogo, primero completa <strong style={{ color: 'var(--tw-text)' }}>Identidad</strong> y obtén aprobación del Admin.
            </div>
          </div>
        </div>
        <PrecioPergaminoWidget />
      </div>
    </div>
  )
}

// ─── Vista inicio ACTIVO — resumen del portal ─────────────────────────────────
const InicioActivo: React.FC = () => {
  const { caficultor, productos, pedidos } = useCaficultorContext()
  const pedidosActivos = pedidos.filter(p => p.logisticaStatus === 'preparando' || p.logisticaStatus === 'en_agencia')
  const nombre = caficultor?.nombre?.split(' ')[0] ?? 'Caficultor'

  return (
    <div style={{ maxWidth: 720 }}>
      {/* Bienvenida */}
      <div style={{ marginBottom: 24 }}>
        <h1 style={{ margin: '0 0 4px', fontSize: 22, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>
          Hola, {nombre} 👋
        </h1>
        <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>
          Bienvenido a tu portal de ventas · {caficultor?.region ?? ''}
        </div>
      </div>

      {/* Tarjetas resumen */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
        <a href="/mis-lotes" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ fontSize: 20, marginBottom: 6 }}>☕</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{productos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Lotes publicados</div>
        </a>
        <a href="/mis-pedidos" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ fontSize: 20, marginBottom: 6 }}>📦</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{pedidosActivos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Pedidos activos</div>
        </a>
        <a href="/mis-pedidos" style={{ textDecoration: 'none', display: 'block', padding: '14px 16px', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, cursor: 'pointer' }}>
          <div style={{ fontSize: 20, marginBottom: 6 }}>💰</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>{pedidos.length}</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>Total ventas</div>
        </a>
      </div>

      {/* Widget precio */}
      <div style={{ maxWidth: 300 }}>
        <PrecioPergaminoWidget />
      </div>
    </div>
  )
}

// ─── Spinner de carga ─────────────────────────────────────────────────────────
const CargandoSpinner: React.FC = () => (
  <div style={{ minHeight: '50vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
    <div style={{ textAlign: 'center' }}>
      <div style={{ width: 40, height: 40, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', margin: '0 auto 16px', animation: 'spin 0.8s linear infinite' }} />
      <p style={{ color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 13 }}>Cargando...</p>
    </div>
    <style>{`@keyframes spin { to { transform: rotate(360deg) } }`}</style>
  </div>
)

// ─── Componente principal ─────────────────────────────────────────────────────
interface CafInicioInnerProps {}

const CafInicioInner: React.FC<CafInicioInnerProps> = () => {
  const { loading, estadoKyc } = useCaficultorContext()

  if (loading) return <CargandoSpinner />

  if (estadoKyc === 'PENDING_REVIEW') return <InicioRevision />

  return <InicioActivo />
}

// ─── Página pública exportable ────────────────────────────────────────────────
interface Props {
  caficultorId: string
  isDemo?: boolean
}

const CafInicio: React.FC<Props> = ({ caficultorId, isDemo = false }) => {
  return (
    <CafLayout caficultorId={caficultorId} isDemo={isDemo} activeTab="inicio">
      <CafInicioInner />
    </CafLayout>
  )
}

export default CafInicio

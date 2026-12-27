// v1.1.1
/**
 * AppONE.tsx — App principal TunayWasi ONE
 *
 * Rutas (History API — ver estructura-proyecto.md para lista completa):
 *   /                     → CatalogoPublicoV2 (público)
 *   /caficultor/:id       → PerfilCaficultor (público)
 *   /login                → AuthScreen (único punto de entrada — Google o WhatsApp OTP)
 *   /carrito              → CheckoutONEv2 paso 1 (carrito — visible a visitantes)
 *   /checkout             → CheckoutONEv2 pasos 2-4 (requiere auth)
 *   /portal               → PortalEmprendedor (requiere auth + rol negocio)
 *   /consumo/*            → PortalEmprendedor B2C (inicio, favoritos, mi-cuenta, mis-pedidos…)
 *   /negocio/*            → PortalEmprendedor B2B (inicio, mi-empresa, muestras, pedidos…)
 *   /inicio               → PortalEmprendedor caficultor (requiere auth + rol seller)
 *   /mis-lotes            → CafMisLotes
 *   /mis-pedidos          → CafMisPedidos
 *   /mis-ofertas          → CafMisOfertas
 *   /mis-muestras         → CafMisMuestras
 *   /mi-finca             → CafMiFinca
 *   /mi-cuenta            → CafMiCuenta
 *   /mi-configuracion     → CafMiConfiguracion
 *   /admin                → AdminONE (requiere auth + admin)
 */
import React, { useState, useEffect, useRef, lazy, Suspense } from 'react'
import { NavIcon } from '@/shared/NavIcon'
import { Helmet } from 'react-helmet-async'
import { onAuthStateChanged } from 'firebase/auth'
import { auth } from '@/shared/firebase'
import type { User } from 'firebase/auth'
import { fetchUsuario, createCotizacion } from '@/one/service'
import { cerrarSesion } from '@/one/authService'
import type { UsuarioONE, ProductoONE, FormatoONE } from '@/one/types'
import { calcularPrecioFinal } from '@/one/config'
import { track, setAnalyticsUser, initAnalytics, setupErrorTracking } from '@/one/analytics'
import { esRutaOnboarding, EVENTO_PERFIL_ACTUALIZADO, iniciarOnboarding, puertaDeRuta, sellerIncompleto } from '@/one/onboarding'
import { confirmacionPendiente, destinoTrasAcceso, guardarCheckoutMayorista, guardarRetorno, irALogin, limpiarCheckoutMayorista, limpiarConfirmacion, limpiarRetorno } from '@/one/retorno'

import CatalogoPublicoV2 from '@/one/components/CatalogoPublicoV2'
const CheckoutONEv2 = lazy(() => import('@/one/components/CheckoutONEv2'))
import { limpiarCheckoutState } from '@/one/checkoutEstado'
const AuthScreen = lazy(() => import('@/one/components/AuthScreen'))
const AdminONE = lazy(() => import('@/one/components/AdminONE'))
const PortalEmprendedor = lazy(() => import('@/one/components/PortalEmprendedor'))
const CafInicio = lazy(() => import('@/one/pages/caficultor/CafInicio'))
const CafMisLotes = lazy(() => import('@/one/pages/caficultor/CafMisLotes'))
const CafMisPedidos = lazy(() => import('@/one/pages/caficultor/CafMisPedidos'))
const CafMisOfertas = lazy(() => import('@/one/pages/caficultor/CafMisOfertas'))
const CafMisMuestras = lazy(() => import('@/one/pages/caficultor/CafMisMuestras'))
const CafMisCobros = lazy(() => import('@/one/pages/caficultor/CafMisCobros'))
const CafMiFinca = lazy(() => import('@/one/pages/caficultor/CafMiFinca'))
const CafMiCuenta = lazy(() => import('@/one/pages/caficultor/CafMiCuenta'))
const CafMiConfiguracion = lazy(() => import('@/one/pages/caficultor/CafMiConfiguracion'))
const CafAgregarLote = lazy(() => import('@/one/pages/caficultor/CafAgregarLote'))
const CafLoteDetalle = lazy(() => import('@/one/pages/caficultor/CafLoteDetalle'))
const PortalCaficultor = lazy(() => import('@/one/components/PortalCaficultor'))
const ConsumoInicio = lazy(() => import('@/one/pages/consumo/ConsumoInicio'))
const ConsumoFavoritos = lazy(() => import('@/one/pages/consumo/ConsumoFavoritos'))
const ConsumoMiCuenta = lazy(() => import('@/one/pages/consumo/ConsumoMiCuenta'))
const ConsumoPerfilB2C = lazy(() => import('@/one/pages/consumo/ConsumoPerfilB2C'))
const ConsumoMisPedidos = lazy(() => import('@/one/pages/consumo/ConsumoMisPedidos'))
const NegocioInicio = lazy(() => import('@/one/pages/negocio/NegocioInicio'))
const NegocioMiCuenta = lazy(() => import('@/one/pages/negocio/NegocioMiCuenta'))
const NegocioMiConfiguracion = lazy(() => import('@/one/pages/negocio/NegocioMiConfiguracion'))
import NegocioBellNotificaciones from '@/one/pages/negocio/_shared/NegocioBellNotificaciones'
import NegocioCuentaDropdown from '@/one/pages/negocio/_shared/NegocioCuentaDropdown'
import CuentaDropdownGenerico from '@/one/pages/negocio/_shared/CuentaDropdownGenerico'
const NegocioPedidos = lazy(() => import('@/one/pages/negocio/NegocioPedidos'))
const NegocioMuestras = lazy(() => import('@/one/pages/negocio/NegocioMuestras'))
const NegocioMisOfertas = lazy(() => import('@/one/pages/negocio/NegocioMisOfertas'))
const NegocioMisDirecciones = lazy(() => import('@/one/pages/negocio/NegocioMisDirecciones'))
const PerfilCaficultor = lazy(() => import('@/one/components/PerfilCaficultor'))
const LandingCaficultores = lazy(() => import('@/one/components/LandingCaficultores'))
const LandingEmprendedor = lazy(() => import('@/one/components/LandingEmprendedor'))
const SelectorComprador = lazy(() => import('@/one/components/SelectorComprador'))
const LandingCompradorB2B = lazy(() => import('@/one/components/LandingCompradorB2B'))
const LandingCafeVerde = lazy(() => import('@/one/components/LandingCafeVerde'))
const DocsONE = lazy(() => import('@/one/components/DocsONE'))
const SoporteONE = lazy(() => import('@/one/components/SoporteONE'))
const TerminosONE = lazy(() => import('@/one/components/TerminosONE'))
const ContratoCompradorONE = lazy(() => import('@/one/components/ContratoCompradorONE'))
const PrivacidadONE = lazy(() => import('@/one/components/PrivacidadONE'))
const LibroReclamacionesONE = lazy(() => import('@/one/components/LibroReclamacionesONE'))
import Footer from '@/components/layout/Footer'
import { DEMO_USER } from '@/one/demoService'
import { useTheme, setTheme as applyTheme, getStoredTheme } from '@/shared/useTheme'
import type { Theme } from '@/shared/useTheme'
import { navigate } from './router'

// ─── PaginaCaficultores ───────────────────────────────────────────────────────

const CAFICULTORES_DATA = [
  { id:1, nombre:'Jorge Quispe Condori', finca:'Finca Vista Hermosa', distrito:'San Ignacio', region:'Cajamarca', altitud:1850, ha:3, años:12, sca:86, lotes:4, variedades:['Gesha','Caturra'], procesos:['Lavado','Honey'], foto_emoji:'🌄', bio_corta:'"Productor de microlotes de especialidad en las alturas de San Ignacio. Jorge trabaja con proceso Lavado y Honey, obteniendo perfiles cítricos y florales únicos."', bio:'Jorge Quispe Condori lleva 12 años cultivando café en las alturas de San Ignacio, Cajamarca. Su finca Vista Hermosa, situada a 1850 msnm, produce microlotes de alta calidad gracias a la dedicación familiar y un terroir privilegiado.', impacto:'Con el sobreprecio pagado por cada lote, Jorge reinvierte en infraestructura de beneficio húmedo y en la educación de sus hijos, fortaleciendo la finca para la próxima generación.' },
  { id:2, nombre:'María Condori Quispe', finca:'Finca El Sol', distrito:'Pisac', region:'Cusco', altitud:1720, ha:2, años:8, sca:83, lotes:3, variedades:['Caturra','Typica'], procesos:['Natural'], foto_emoji:'🌿', bio_corta:'"Productora de cafés naturales con perfil frutal intenso en el Valle Sagrado de Cusco. María fue la primera mujer de su comunidad en exportar café de especialidad."', bio:'María Condori Quispe es una de las pocas productoras de café de especialidad del Valle Sagrado del Cusco. Su finca El Sol, a 1720 msnm, se especializa en proceso Natural que resalta las notas de fresa y miel características de la variedad Caturra cusqueña.', impacto:'El 100% del sobreprecio pagado a María financia el acceso a agua potable para su comunidad de 40 familias productoras, un proyecto que ella lidera desde 2023.' },
  { id:3, nombre:'Pedro Huanca Mamani', finca:'Finca Lomas Altas', distrito:'Sandia', region:'Puno', altitud:1950, ha:4, años:15, sca:84, lotes:5, variedades:['Typica','Bourbon'], procesos:['Honey','Natural'], foto_emoji:'⛰️', bio_corta:'"Caficultor con 15 años de experiencia en las alturas de Sandia, Puno. Pedro es referente del proceso Honey en la región, logrando notas de durazno y caramelo únicas."', bio:'Pedro Huanca Mamani cultiva café en Sandia, la zona cafetalera más alta de Puno, a casi 2000 msnm. Con 15 años de experiencia, desarrolló su propio protocolo de proceso Honey adaptado al clima frío de la región andina.', impacto:'Pedro comparte su técnica de proceso Honey con 8 productores vecinos, multiplicando el impacto del modelo de comercio directo en toda la provincia de Sandia.' },
  { id:4, nombre:'Ana Flores Vega', finca:'Finca Alta', distrito:'Moyobamba', region:'San Martín', altitud:1600, ha:5, años:10, sca:88, lotes:6, variedades:['Bourbon','Sidra'], procesos:['Lavado'], foto_emoji:'🌱', bio_corta:'"Productora de Bourbon y Sidra en Moyobamba, San Martín. El Bourbon Washed de Ana alcanzó 88 SCA en la cata de 2025, el puntaje más alto de la región."', bio:'Ana Flores Vega gestiona Finca Alta en Moyobamba, San Martín, donde cultiva variedades Premium como Bourbon y Sidra bajo sombra de árboles nativos. Su Bourbon Lavado obtuvo 88 puntos SCA en la cata independiente de 2025.', impacto:'Ana lidera la primera asociación de mujeres cafetaleras de Moyobamba, integrando a 12 productoras que ahora acceden directamente a compradores de especialidad.' },
  { id:5, nombre:'Carlos Vega Ríos', finca:'Finca Bella', distrito:'La Coipa', region:'Cajamarca', altitud:1780, ha:2, años:7, sca:91, lotes:2, variedades:['Gesha'], procesos:['Natural'], foto_emoji:'✨', bio_corta:'"Productor de Gesha Natural en La Coipa, Cajamarca. El lote de Carlos alcanzó 91 SCA, el más alto del catálogo de TunayWasi, con notas de frambuesa, bergamota y flores."', bio:'Carlos Vega Ríos produce Gesha Natural en su pequeña finca de 2 hectáreas en La Coipa, Cajamarca. A sus 7 años de experiencia, Carlos ha logrado el puntaje SCA más alto del catálogo de TunayWasi con su lote de Gesha Natural 2025.', impacto:'Carlos invierte el sobreprecio de sus lotes en la compra de equipos de fermentación controlada, mejorando la consistencia de sus cafés y sirviendo como modelo para otros productores jóvenes de La Coipa.' },
]

const PROC_CHIP_STYLE: Record<string, { bg: string; color: string; border: string }> = {
  Lavado:  { bg: 'rgba(59,130,246,.15)',  color: '#60a5fa', border: '1px solid rgba(59,130,246,.3)' },
  Natural: { bg: 'rgba(239,68,68,.15)',   color: '#f87171', border: '1px solid rgba(239,68,68,.3)' },
  Honey:   { bg: 'rgba(245,158,11,.15)',  color: '#fbbf24', border: '1px solid rgba(245,158,11,.3)' },
}

function ModalCaficultor({ id, onClose, onNav }: { id: number; onClose: () => void; onNav: (dir: 1|-1) => void }) {
  const c = CAFICULTORES_DATA.find(x => x.id === id)!
  const idx = CAFICULTORES_DATA.findIndex(x => x.id === id)
  const num = String(idx + 1).padStart(2, '0')
  const total = String(CAFICULTORES_DATA.length).padStart(2, '0')
  const chipVar: React.CSSProperties = { display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: 'rgba(244,236,225,.1)', color: '#f4ece1', border: '1px solid rgba(244,236,225,.2)' }
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') onNav(-1)
      if (e.key === 'ArrowRight') onNav(1)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose, onNav])
  return (
    <div onClick={e => { if (e.target === e.currentTarget) onClose() }}
      style={{ position: 'fixed', inset: 0, zIndex: 400, background: 'rgba(0,0,0,0.78)', backdropFilter: 'blur(5px)', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', fontFamily: 'Montserrat, sans-serif' }}>
      <div style={{ background: '#111', borderRadius: '20px 20px 0 0', width: '100%', maxWidth: 680, maxHeight: '92vh', overflowY: 'auto', position: 'relative', border: '1px solid #2a2a2a', borderBottom: 'none', scrollbarWidth: 'none' }}>
        <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', background: 'linear-gradient(135deg,#0d1f0d,#1a3020,#0a1a0a)', flexShrink: 0, overflow: 'hidden' }}>
          <div style={{ fontSize: 72, filter: 'drop-shadow(0 4px 16px rgba(0,0,0,.5))' }}>{c.foto_emoji}</div>
          <div style={{ position: 'absolute', top: 12, left: 14, color: 'rgba(255,255,255,0.5)', fontSize: 11, fontWeight: 600 }}>N° {num} / {total}</div>
          <div style={{ position: 'absolute', top: 12, right: 44, background: '#c96e4b', color: '#fff', fontSize: 10, fontWeight: 700, padding: '5px 12px', borderRadius: 20 }}>SCA {c.sca} · Cata lote 2025</div>
          <button onClick={onClose} style={{ position: 'absolute', top: 10, right: 10, width: 28, height: 28, borderRadius: '50%', border: '1px solid rgba(255,255,255,.2)', background: 'rgba(0,0,0,.5)', color: '#fff', fontSize: 14, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✕</button>
          <button onClick={() => onNav(-1)} style={{ position: 'absolute', top: '50%', left: 10, transform: 'translateY(-50%)', width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>‹</button>
          <button onClick={() => onNav(1)} style={{ position: 'absolute', top: '50%', right: 10, transform: 'translateY(-50%)', width: 32, height: 32, borderRadius: '50%', border: '1px solid rgba(255,255,255,.25)', background: 'rgba(0,0,0,.55)', color: '#fff', fontSize: 16, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>›</button>
        </div>
        <div style={{ padding: '24px 20px 36px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#8faf8a', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 5 }}>{c.region.toUpperCase()} · {c.distrito.toUpperCase()}</div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 28, fontWeight: 700, color: '#f4ece1', lineHeight: 1.1, marginBottom: 7 }}>{c.nombre}</div>
          <div style={{ fontSize: 12, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' as const }}>
            <em style={{ color: '#c96e4b', fontStyle: 'italic' }}>{c.finca}</em>
            <span style={{ color: '#444' }}>·</span>
            <span style={{ color: '#888' }}>📍 {c.distrito}, {c.region}</span>
          </div>
          <div style={{ borderLeft: '3px solid #c96e4b', padding: '10px 14px', marginBottom: 16, background: 'rgba(201,110,75,.05)', borderRadius: '0 7px 7px 0' }}>
            <p style={{ fontSize: 13, fontStyle: 'italic', color: '#8faf8a', lineHeight: 1.65, margin: 0 }}>{c.bio_corta}</p>
          </div>
          <p style={{ fontSize: 13, color: '#c4b297', lineHeight: 1.7, marginBottom: 20 }}>{c.bio}</p>
          <div style={{ background: 'rgba(15,30,18,.8)', border: '1px solid rgba(143,175,138,.25)', borderRadius: 12, padding: '14px 16px', marginBottom: 20 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 10, fontWeight: 700, color: '#8faf8a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 7 }}>
              <span>🌿</span><span>Impacto Social</span>
            </div>
            <p style={{ fontSize: 12, color: '#c4b297', lineHeight: 1.65, margin: 0 }}>{c.impacto}</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', border: '1px solid #2a2a2a', borderRadius: 12, overflow: 'hidden', marginBottom: 20 }}>
            {[{ num: c.años, label: 'Años de exp.' }, { num: c.ha, label: 'Ha de cafetal' }].map((s, i) => (
              <div key={i} style={{ padding: '14px 10px', textAlign: 'center', borderRight: '1px solid #2a2a2a' }}>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 34, fontWeight: 700, color: '#f4ece1', lineHeight: 1 }}>{s.num}</div>
                <div style={{ fontSize: 8, color: '#888', textTransform: 'uppercase', letterSpacing: '0.1em', marginTop: 3 }}>{s.label}</div>
              </div>
            ))}
            <div style={{ padding: '14px 10px', textAlign: 'center' }}>
              <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 18, fontWeight: 700, color: '#c96e4b', lineHeight: 1.2 }}>SCA {c.sca} ·<br/>Cata lote 2025</div>
              <div style={{ fontSize: 8, color: '#888', textTransform: 'uppercase', letterSpacing: '0.08em', marginTop: 4 }}>Cata confirmada</div>
            </div>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center', marginBottom: 22 }}>
            <span style={{ fontSize: 11, color: '#888', fontWeight: 600, marginRight: 2 }}>Variedades:</span>
            {c.variedades.map(v => <span key={v} style={chipVar}>{v}</span>)}
            <span style={{ fontSize: 11, color: '#888', fontWeight: 600, marginLeft: 6, marginRight: 2 }}>Procesos:</span>
            {c.procesos.map(p => {
              const s = PROC_CHIP_STYLE[p] ?? { bg: 'rgba(255,255,255,.1)', color: '#fff', border: '1px solid rgba(255,255,255,.2)' }
              return <span key={p} style={{ display: 'inline-block', padding: '3px 10px', borderRadius: 20, fontSize: 11, fontWeight: 700, background: s.bg, color: s.color, border: s.border }}>{p}</span>
            })}
          </div>
          <div style={{ display: 'flex', gap: 10 }}>
            <button onClick={onClose} style={{ flex: 1, padding: 13, borderRadius: 10, border: 'none', background: '#c96e4b', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              Ver cafés de {c.nombre.split(' ')[0]} →
            </button>
            <button onClick={() => window.open(`https://wa.me/51905933391?text=Hola, me interesa el café de ${c.nombre}`, '_blank')} style={{ flex: 1, padding: 13, borderRadius: 10, border: '1px solid rgba(37,211,102,.4)', background: 'rgba(37,211,102,.08)', color: '#25d366', fontSize: 12, fontWeight: 700, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
              💬 Contactar por WhatsApp
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

function PaginaCaficultores() {
  const [modalId, setModalId] = React.useState<number | null>(null)
  const goTo = (dir: 1|-1) => {
    if (modalId === null) return
    const idx = CAFICULTORES_DATA.findIndex(x => x.id === modalId)
    const next = CAFICULTORES_DATA[(idx + dir + CAFICULTORES_DATA.length) % CAFICULTORES_DATA.length]
    setModalId(next.id)
  }
  return (
    <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontFamily: 'Montserrat, sans-serif', padding: '24px 16px 48px', boxSizing: 'border-box' }}>
      <div style={{ maxWidth: 900, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
          <div>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 28, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>🌱 Caficultores Destacados</div>
            <div style={{ fontSize: 12, color: 'var(--tw-text-muted)' }}>Conoce a quienes cultivan tu café · Directo del productor</div>
          </div>
          <a href="/" onClick={e => { e.preventDefault(); navigate('/') }} style={{ fontSize: 12, color: 'var(--tw-terra)', textDecoration: 'none', fontWeight: 600 }}>← Catálogo</a>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {CAFICULTORES_DATA.map(c => (
            <div key={c.id} onClick={() => setModalId(c.id)}
              style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 16px', display: 'flex', gap: 14, alignItems: 'center', cursor: 'pointer' }}>
              <div style={{ fontSize: 36, flexShrink: 0, lineHeight: 1 }}>{c.foto_emoji}</div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 17, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 1 }}>{c.nombre}</div>
                <div style={{ fontSize: 11, color: 'var(--tw-terra)', fontStyle: 'italic', marginBottom: 2 }}>{c.finca}</div>
                <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6 }}>📍 {c.distrito}, {c.region} · {c.altitud} msnm</div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 4 }}>
                  {c.variedades.map(v => <span key={v} style={{ padding: '2px 8px', borderRadius: 20, fontSize: 9, fontWeight: 700, background: 'rgba(244,236,225,.1)', color: 'var(--tw-text)', border: '1px solid rgba(244,236,225,.2)' }}>{v}</span>)}
                  {c.procesos.map(p => {
                    const s = PROC_CHIP_STYLE[p] ?? { bg: 'rgba(255,255,255,.1)', color: '#fff', border: '1px solid rgba(255,255,255,.2)' }
                    return <span key={p} style={{ padding: '2px 8px', borderRadius: 20, fontSize: 9, fontWeight: 700, background: s.bg, color: s.color, border: s.border }}>{p}</span>
                  })}
                </div>
              </div>
              <div style={{ flexShrink: 0, textAlign: 'right' }}>
                <div style={{ background: 'var(--tw-terra)', color: '#fff', fontSize: 11, fontWeight: 800, padding: '3px 10px', borderRadius: 20, marginBottom: 3 }}>{c.sca} SCA</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{c.años} años · {c.lotes} lotes</div>
              </div>
            </div>
          ))}
        </div>
      </div>
      {modalId !== null && (
        <ModalCaficultor id={modalId} onClose={() => setModalId(null)} onNav={goTo} />
      )}
    </div>
  )
}

// ─── GlobalHeader ─────────────────────────────────────────────────────────────

function GlobalHeader({
  carritoCount,
  onIrAlCheckout,
  usuarioONE,
  hash: currentPath,
  avatarBadge = 0,
  portalTab: _portalTab,
  onPortalTabChange: _onPortalTabChange,
  searchValue,
  onSearchChange,
  mostrarCarrito = true,
}: {
  carritoCount: number
  onIrAlCheckout: () => void
  usuarioONE: UsuarioONE | null
  hash: string
  avatarBadge?: number
  mostrarCarrito?: boolean
  portalTab?: string
  onPortalTabChange?: (t: string) => void
  searchValue?: string
  onSearchChange?: (q: string) => void
}) {
  const [tema, setTema] = useState<Theme>(getStoredTheme() || 'cream')
  const [menuAbierto, setMenuAbierto] = useState(false)

  const cambiarTema = (t: Theme) => { setTema(t); applyTheme(t) }
  const cerrarMenu = () => setMenuAbierto(false)

  const inicial = usuarioONE?.nombre ? usuarioONE.nombre[0].toUpperCase() : (usuarioONE ? 'U' : null)
  const esCaficultor = usuarioONE?.rol === 'seller'
  const esAdmin = usuarioONE?.rol === 'admin'
  const esNegocio = usuarioONE?.rol === 'buyer_b2b'

  const navExplorar = [
    { href: '/',             label: 'Catálogo',    icon: <NavIcon name="coffee" /> },
    { href: '/caficultores', label: 'Caficultores', icon: <NavIcon name="plant" /> },
  ]
  const navSoporte = [
    { href: '/soporte', label: 'Asesor',      icon: <NavIcon name="chat" /> },
    { href: '/docs',    label: 'Guías y Docs', icon: <NavIcon name="book" /> },
  ]

  return (
    <>
      <header style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 200,
        background: 'var(--tw-header-bg, var(--tw-bg))', borderBottom: '1px solid var(--tw-border)',
        fontFamily: 'Montserrat, sans-serif',
      }}>
        {/* ── Fila principal ── */}
        <div style={{ height: 52, display: 'flex', alignItems: 'center', padding: '0 12px', gap: 8, minWidth: 0, position: 'relative', maxWidth: 1380, margin: '0 auto', width: '100%', boxSizing: 'border-box' }}>
          {/* Hamburguesa */}
          <button
            onClick={() => setMenuAbierto(o => !o)}
            style={{
              background: 'none', border: 'none', cursor: 'pointer',
              padding: '0', width: 36, height: 36, flexShrink: 0,
              display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 4,
              borderRadius: 8,
            }}
            aria-label="Menú"
          >
            <span style={{ display: 'block', width: 18, height: 2, background: 'var(--tw-text)', borderRadius: 2, transition: 'all 0.2s', transform: menuAbierto ? 'translateY(6px) rotate(45deg)' : 'none' }} />
            <span style={{ display: 'block', width: 18, height: 2, background: 'var(--tw-text)', borderRadius: 2, transition: 'all 0.2s', opacity: menuAbierto ? 0 : 1 }} />
            <span style={{ display: 'block', width: 18, height: 2, background: 'var(--tw-text)', borderRadius: 2, transition: 'all 0.2s', transform: menuAbierto ? 'translateY(-6px) rotate(-45deg)' : 'none' }} />
          </button>

          {/* Logo */}
          <a href="/" onClick={e => { e.preventDefault(); navigate('/') }} className="header-logo" style={{ textDecoration: 'none', flexShrink: 0 }}>
            <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 17, fontWeight: 700, color: 'var(--tw-text)', whiteSpace: 'nowrap' }}>
              Tunay <span style={{ color: 'var(--tw-text)' }}>·</span> <span style={{ color: 'var(--tw-terra)' }}>Wasi</span>
            </span>
          </a>

          {/* Barca de búsqueda — flex: 1, alineada con maxWidth del catálogo */}
          <input
            className="header-search-catalog"
            placeholder="🔎  Buscar café, variedad, región..."
            style={{
              flex: 1, minWidth: 0,
              background: 'var(--tw-card)',
              border: '1px solid var(--tw-border)', borderRadius: 8,
              padding: '6px 14px', fontSize: 11, fontFamily: 'Montserrat, sans-serif',
              color: 'var(--tw-text)', outline: 'none',
            }}
            value={searchValue ?? ''}
            onChange={e => { if (currentPath !== '/') navigate('/'); onSearchChange?.(e.target.value) }}
            onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
            onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border)')}
          />

          {/* Acciones derechas — siempre visibles, compactas */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0, marginLeft: 'auto' }}>

            {/* Theme dots — ocultos en mobile */}
            <div className="header-theme-dots" style={{ display: 'flex', gap: 4, alignItems: 'center' }}>
              {(['cream', 'dark', 'white'] as const).map(t => (
                <div key={t} onClick={() => cambiarTema(t)} style={{
                  width: 14, height: 14, borderRadius: '50%', cursor: 'pointer',
                  border: tema === t ? '2px solid var(--tw-terra)' : '1px solid var(--tw-border)',
                  background: t === 'cream' ? '#f4ece1' : t === 'dark' ? '#141414' : '#f5f5f5',
                }} />
              ))}
            </div>

            {/* Carrito — oculto para sellers (TIPO-02) */}
            {mostrarCarrito && (
              <div style={{ position: 'relative', cursor: 'pointer', flexShrink: 0 }} onClick={onIrAlCheckout}>
                <NavIcon name="cart" size={20} />
                {carritoCount > 0 && (
                  <span style={{ position: 'absolute', top: -4, right: -4, background: 'var(--tw-terra)', color: '#fff', fontSize: 8, fontWeight: 700, borderRadius: 8, padding: '1px 5px', minWidth: 14, textAlign: 'center' }}>
                    {carritoCount}
                  </span>
                )}
              </div>
            )}

            {/* Bell — todos los roles logueados excepto admin */}
            {inicial && !esAdmin && <NegocioBellNotificaciones usuarioId={usuarioONE?.uid} />}

            {/* Avatar — B2B: dropdown negocio | caficultor/B2C: dropdown genérico | admin: link */}
            {inicial ? (
              esNegocio && usuarioONE?.uid ? (
                <NegocioCuentaDropdown usuarioId={usuarioONE.uid} inicial={inicial} avatarBadge={avatarBadge} />
              ) : (esCaficultor || usuarioONE?.rol === 'buyer_b2c') && usuarioONE?.uid ? (
                <CuentaDropdownGenerico
                  usuarioId={usuarioONE.uid}
                  inicial={inicial}
                  rol={esCaficultor ? 'seller' : 'buyer_b2c'}
                  avatarBadge={avatarBadge}
                />
              ) : (
              <a
                href={esAdmin ? '/admin' : '/'}
                onClick={(e) => { e.preventDefault(); navigate(esAdmin ? '/admin' : '/') }}
                style={{ display: 'flex', alignItems: 'center', textDecoration: 'none', position: 'relative' }}
              >
                <div style={{ width: 28, height: 28, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 12, fontWeight: 700, color: '#fff', flexShrink: 0 }}>
                  {inicial}
                </div>
                {avatarBadge > 0 && (
                  <span style={{ position: 'absolute', top: -4, right: -4, minWidth: 14, height: 14, borderRadius: 7, background: '#ef4444', border: '2px solid var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 8, fontWeight: 700, color: '#fff', padding: '0 2px' }}>
                    {avatarBadge > 9 ? '9+' : avatarBadge}
                  </span>
                )}
              </a>
              )
            ) : (
              <>
                <a href="/login?rol=productor" onClick={e => { e.preventDefault(); irALogin({ rol: 'productor' }) }} className="header-producer-btn" style={{ padding: '5px 8px', borderRadius: 7, border: '1px dashed var(--tw-sage)', background: 'transparent', color: 'var(--tw-sage)', fontSize: 10, fontWeight: 600, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  <span className="header-producer-full">🌱 Soy productor</span>
                  <span className="header-producer-short">🌱 Soy Productor</span>
                </a>
                <a href="/login" onClick={e => { e.preventDefault(); irALogin() }} className="header-login-btn" style={{ padding: '5px 8px', borderRadius: 7, border: '1px solid var(--tw-terra)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 10, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  <span className="header-btn-full">Ingresar</span>
                  <span className="header-btn-short">Ingresar</span>
                </a>
                <a href="/login" onClick={e => { e.preventDefault(); irALogin({ registro: true }) }} className="header-register-btn" style={{ padding: '5px 8px', borderRadius: 7, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, textDecoration: 'none', whiteSpace: 'nowrap' }}>
                  <span className="header-btn-full">Registrarse</span>
                  <span className="header-btn-short">Registrarse</span>
                </a>
              </>
            )}
          </div>
        </div>

        {/* ── Segunda fila: búsqueda mobile ── */}
        <div className="header-search-mobile-row" style={{ display: 'none', padding: '0 12px 8px' }}>
          <input
            placeholder="🔎  Buscar café, variedad, región..."
            style={{ width: '100%', boxSizing: 'border-box', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 8, padding: '7px 14px', fontSize: 12, fontFamily: 'Montserrat, sans-serif', color: 'var(--tw-text)', outline: 'none' }}
            value={searchValue ?? ''}
            onChange={e => { if (currentPath !== '/') navigate('/'); onSearchChange?.(e.target.value) }}
            onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
            onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border)')}
          />
        </div>
      </header>

      {/* Overlay */}
      {menuAbierto && (
        <div
          onClick={cerrarMenu}
          style={{ position: 'fixed', inset: 0, zIndex: 198, background: 'rgba(0,0,0,0.35)' }}
        />
      )}

      {/* Panel lateral izquierdo */}
      <nav style={{
        position: 'fixed', top: 'var(--header-h)', left: 0, bottom: 0, zIndex: 199,
        width: 220,
        background: 'var(--tw-header-bg, var(--tw-card))',
        borderRight: '1px solid var(--tw-border)',
        transform: menuAbierto ? 'translateX(0)' : 'translateX(-100%)',
        transition: 'transform 0.25s ease',
        overflowY: 'auto',
        overscrollBehavior: 'contain',
        paddingBottom: 'env(safe-area-inset-bottom, 0px)',
        display: 'flex', flexDirection: 'column',
        fontFamily: 'Montserrat, sans-serif',
      }}>
        {/* Sección Explorar + Soporte — ocultas para caficultor, b2b y b2c (tienen sidebar propio con estas secciones) */}
        {!esCaficultor && usuarioONE?.rol !== 'buyer_b2b' && usuarioONE?.rol !== 'buyer_b2c' && (
          <>
            <div style={{ padding: '12px 0 4px' }}>
              <p style={{ margin: '0 16px 4px', fontSize: 8, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', fontFamily: 'Montserrat, sans-serif' }}>Explorar</p>
              {navExplorar.map(item => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={e => { e.preventDefault(); navigate(item.href); cerrarMenu() }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '10px 16px', textDecoration: 'none',
                    color: currentPath === item.href ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                    background: currentPath === item.href ? 'rgba(201,110,75,.1)' : 'transparent',
                    fontSize: 12, fontWeight: 600,
                    borderLeft: currentPath === item.href ? '3px solid var(--tw-terra)' : '3px solid transparent',
                    fontFamily: 'Montserrat, sans-serif',
                  }}
                >
                  <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</span>
                  {item.label}
                </a>
              ))}
            </div>

            <div style={{ padding: '0 0 8px' }}>
              <p style={{ margin: '0 16px 4px', fontSize: 8, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', fontFamily: 'Montserrat, sans-serif' }}>Soporte</p>
              {navSoporte.map(item => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={e => { e.preventDefault(); navigate(item.href); cerrarMenu() }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10,
                    padding: '12px 16px', textDecoration: 'none',
                    color: currentPath === item.href ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                    background: currentPath === item.href ? 'rgba(201,110,75,.1)' : 'transparent',
                    fontSize: 12, fontWeight: 600,
                    borderLeft: currentPath === item.href ? '3px solid var(--tw-terra)' : '3px solid transparent',
                    fontFamily: 'Montserrat, sans-serif',
                  }}
                >
                  <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{item.icon}</span>
                  {item.label}
                </a>
              ))}
            </div>
          </>
        )}

        {/* Sección usuario (autenticado) */}
        {usuarioONE && (
          <div style={{ flex: 1 }}>
            {esCaficultor ? (
              <div style={{ padding: '16px', borderBottom: '1px solid var(--tw-border)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 1, fontFamily: 'Montserrat, sans-serif' }}>{usuarioONE.nombre}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                  {usuarioONE.telefono ? `${usuarioONE.telefono} · ` : ''}{usuarioONE.caficultor?.region ?? ''}
                </div>
              </div>
            ) : (
              <div style={{ padding: '16px', borderBottom: '1px solid var(--tw-border)' }}>
                <div style={{ fontSize: 12, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 1, fontFamily: 'Montserrat, sans-serif' }}>{usuarioONE.nombre}</div>
                <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif' }}>
                  {usuarioONE.telefono ? `${usuarioONE.telefono} · ` : ''}{(usuarioONE.negocio as any)?.distritoLocal ?? (usuarioONE.empresa as any)?.ciudad ?? ''}
                </div>
              </div>
            )}

            {/* Tabs del portal según rol — GAP-B2C-01 · GAP-B2B-01 */}
            {(() => {
              const sectionLabel = (text: string) => (
                <p key={`sec-${text}`} style={{ margin: '0', padding: '12px 16px 6px', fontSize: 8, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', fontFamily: 'Montserrat, sans-serif' }}>{text}</p>
              )
              const menuExternalLink = (key: string, icon: React.ReactNode, label: string, href: string) => (
                <a
                  key={key}
                  href={href}
                  onClick={e => { e.preventDefault(); navigate(href); cerrarMenu() }}
                  style={{
                    display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                    padding: '12px 16px', background: 'transparent',
                    borderLeft: '3px solid transparent', textDecoration: 'none',
                    color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600,
                    fontFamily: 'Montserrat, sans-serif',
                  }}
                >
                  <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
                  {label}
                </a>
              )
              if (esCaficultor) {
                const navBtn = (href: string, icon: React.ReactNode, label: string, paddingLeft = 16, fontSize = 12) => {
                  const isActive = currentPath === href
                  return (
                    <button
                      key={href}
                      onClick={() => { navigate(href); cerrarMenu() }}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 10, width: '100%',
                        padding: `12px 16px 12px ${paddingLeft}px`,
                        background: isActive ? 'rgba(201,110,75,.1)' : 'transparent',
                        border: 'none', borderLeft: isActive ? '3px solid var(--tw-terra)' : '3px solid transparent',
                        color: isActive ? 'var(--tw-terra)' : 'var(--tw-text-muted)',
                        fontSize, fontWeight: 600, cursor: 'pointer',
                        fontFamily: 'Montserrat, sans-serif', textAlign: 'left',
                      }}
                    >
                      <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{icon}</span>
                      {label}
                    </button>
                  )
                }
                return [
                  sectionLabel('PRINCIPAL'),
                  navBtn('/inicio',    <NavIcon name="home" />,    'Inicio'),
                  navBtn('/mis-lotes', <NavIcon name="coffee" />,  'Mis Lotes'),
                  <div key="mis-ventas-parent" style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, cursor: 'default', pointerEvents: 'none' as const, fontFamily: 'Montserrat, sans-serif', borderLeft: '3px solid transparent' }}>
                    <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><NavIcon name="package" /></span>Mis Ventas
                  </div>,
                  navBtn('/mis-pedidos',  <NavIcon name="package" size={14} />,   'Pedidos',    38, 11),
                  navBtn('/mis-ofertas',  <NavIcon name="handshake" size={14} />, 'Ofertas B2B', 38, 11),
                  navBtn('/mis-muestras', <NavIcon name="lab" size={14} />,       'Muestras',   38, 11),
                  sectionLabel('COBROS'),
                  navBtn('/mis-cobros', <NavIcon name="card" />, 'Mis Cobros'),
                  sectionLabel('MI PERFIL'),
                  navBtn('/mi-finca',         <NavIcon name="wheat" />,    'Mi Finca'),
                  navBtn('/mi-cuenta',        <NavIcon name="person" />,   'Mi Cuenta'),
                  navBtn('/mi-configuracion', <NavIcon name="settings" />, 'Configuración'),
                  sectionLabel('EXPLORAR'),
                  navBtn('/', <NavIcon name="coffee" />, 'Catálogo'),
                  menuExternalLink('caficultores', <NavIcon name="plant" />, 'Caficultores', '/caficultores'),
                  sectionLabel('SOPORTE'),
                  menuExternalLink('asesor', <NavIcon name="chat" />, 'Asesor',       '/soporte'),
                  menuExternalLink('docs',   <NavIcon name="book" />, 'Guías y Docs', '/docs'),
                ]
              }
              if (usuarioONE?.rol === 'buyer_b2c') return [
                sectionLabel('TIENDA'),
                menuExternalLink('c-inicio',    <NavIcon name="home" />,    'Inicio',    '/consumo/inicio'),
                menuExternalLink('c-catalogo',  <NavIcon name="coffee" />,  'Catálogo',  '/'),
                sectionLabel('MIS PEDIDOS'),
                menuExternalLink('c-pedidos',   <NavIcon name="package" />, 'Mis Pedidos',  '/consumo/mis-pedidos'),
                menuExternalLink('c-carrito',   <NavIcon name="cart" />,    'Mi Carrito',   '/carrito'),
                menuExternalLink('c-favoritos', <NavIcon name="star" />,    'Favoritos',    '/consumo/favoritos'),
                sectionLabel('CUENTA'),
                menuExternalLink('c-perfil',    <NavIcon name="person" />,   'Mi Perfil',      '/consumo/mi-cuenta'),
                menuExternalLink('c-config',    <NavIcon name="settings" />, 'Configuración',  '/consumo/mi-configuracion'),
                sectionLabel('EXPLORAR'),
                menuExternalLink('exp-caficultores-b2c', <NavIcon name="plant" />, 'Caficultores', '/caficultores'),
                sectionLabel('SOPORTE'),
                menuExternalLink('asesor-b2c', <NavIcon name="chat" />, 'Asesor',       '/soporte'),
                menuExternalLink('docs-b2c',   <NavIcon name="book" />, 'Guías y Docs', '/docs'),
              ]
              if (usuarioONE?.rol === 'buyer_b2b' || esAdmin) return [
                sectionLabel('COMPRAS'),
                menuExternalLink('n-inicio',    <NavIcon name="home" />,    'Dashboard',         '/negocio/inicio'),
                menuExternalLink('n-catalogo',  <NavIcon name="coffee" />,  'Catálogo de Lotes', '/'),
                menuExternalLink('n-carrito',   <NavIcon name="cart" />,    'Mi Carrito',        '/carrito'),
                menuExternalLink('n-pedidos',   <NavIcon name="package" />, 'Pedidos',           '/negocio/pedidos'),
                menuExternalLink('n-muestras',  <NavIcon name="lab" />,     'Muestras',          '/negocio/muestras'),
                menuExternalLink('n-ofertas',   <NavIcon name="handshake" />,'Mis Ofertas',      '/negocio/mis-ofertas'),
                sectionLabel('EMPRESA'),
                menuExternalLink('n-empresa',   <NavIcon name="building" />, 'Mi Empresa',       '/negocio/mi-empresa'),
                menuExternalLink('n-cuenta',    <NavIcon name="person" />,   'Mi Cuenta',        '/negocio/mi-cuenta'),
                menuExternalLink('n-config',    <NavIcon name="settings" />, 'Configuración',    '/negocio/mi-configuracion'),
                sectionLabel('EXPLORAR'),
                menuExternalLink('exp-caficultores-b2b', <NavIcon name="plant" />, 'Caficultores', '/caficultores'),
                sectionLabel('SOPORTE'),
                menuExternalLink('asesor-b2b', <NavIcon name="chat" />, 'Asesor',       '/soporte'),
                menuExternalLink('docs-b2b',   <NavIcon name="book" />, 'Guías y Docs', '/docs'),
              ]
            })()}

            {esAdmin && (
              <a href="/admin" onClick={e => { e.preventDefault(); navigate('/admin'); cerrarMenu() }} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 16px', textDecoration: 'none', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', borderLeft: '3px solid transparent' }}>
                <NavIcon name="settings" size={16} /> Administración
              </a>
            )}

            {/* BUG-REG-06 · Cerrar sesión para todos los roles (☰ en escritorio y móvil) */}
            <button
              data-testid="menu-cerrar-sesion"
              onClick={() => { cerrarMenu(); void cerrarSesion() }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', marginTop: 4, padding: '12px 16px', background: 'transparent', border: 'none', borderLeft: '3px solid transparent', color: '#ef4444', fontSize: 12, fontWeight: 600, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', textAlign: 'left' }}
            >
              <span style={{ width: 18, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}><NavIcon name="logout" /></span>
              Cerrar sesión
            </button>
          </div>
        )}

        {/* Spacer */}
        <div style={{ flex: 1 }} />

        {/* Footer guest — solo visible cuando no hay sesión */}
        {!usuarioONE && (
          <div style={{ padding: '8px 12px 10px', display: 'flex', flexDirection: 'column', gap: 6, borderTop: '1px solid var(--tw-border)' }}>
            <a href="/login?rol=productor" onClick={e => { e.preventDefault(); irALogin({ rol: 'productor' }); cerrarMenu() }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-sage)', background: 'rgba(143,175,138,.07)', textDecoration: 'none' }}>
              <div style={{ width: 24, height: 24, borderRadius: 6, background: 'rgba(143,175,138,.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>🌱</div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text)' }}>Soy caficultor</div>
                <div style={{ fontSize: 8, color: 'var(--tw-text-muted)' }}>Vende directo</div>
              </div>
              <span style={{ fontSize: 12, color: 'var(--tw-sage)' }}>›</span>
            </a>
            <div style={{ display: 'flex', gap: 5 }}>
              <a href="/login" onClick={e => { e.preventDefault(); irALogin(); cerrarMenu() }}
                style={{ flex: 1, padding: 7, borderRadius: 7, border: '1px solid var(--tw-terra)', background: 'transparent', color: 'var(--tw-terra)', fontSize: 10, fontWeight: 700, textDecoration: 'none', textAlign: 'center' }}>
                Ingresar
              </a>
              <a href="/login" onClick={e => { e.preventDefault(); irALogin({ registro: true }); cerrarMenu() }}
                style={{ flex: 1, padding: 7, borderRadius: 7, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 10, fontWeight: 700, textDecoration: 'none', textAlign: 'center' }}>
                Registrarse
              </a>
            </div>
          </div>
        )}

        {/* Selector de tema */}
        <div style={{ padding: '12px 20px 16px', borderTop: '1px solid var(--tw-border)' }}>
          <p style={{ margin: '0 0 8px', fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Tema</p>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
            {(['cream', 'dark', 'white'] as const).map(t => (
              <div key={t} onClick={() => { cambiarTema(t); cerrarMenu() }} style={{
                width: 20, height: 20, borderRadius: '50%', cursor: 'pointer',
                border: tema === t ? '2px solid var(--tw-terra)' : '1px solid var(--tw-border)',
                background: t === 'cream' ? '#f4ece1' : t === 'dark' ? '#141414' : '#f5f5f5',
              }} />
            ))}
          </div>
        </div>
      </nav>
    </>
  )
}

// ─── Tipo carrito ─────────────────────────────────────────────────────────────

export interface ItemCarrito {
  producto: ProductoONE
  formato: FormatoONE
  qty: number
}

// ─── Auth state ───────────────────────────────────────────────────────────────

function useAuthONE(isDemo = false) {
  const [user, setUser] = useState<User | null>(null)
  const [usuarioONE, setUsuarioONE] = useState<UsuarioONE | null>(null)
  const [loading, setLoading] = useState(true)
  const [loadingUsuario, setLoadingUsuario] = useState(true)

  // Cuando el usuario está autenticado pero sin doc (registro Google en proceso),
  // reintentar fetchUsuario cada 1.5s hasta encontrar el doc recién creado.
  // BUG-REG-04: también mientras el perfil es un seller a medias (sin bloque caficultor), por si
  // se pierde el aviso EVENTO_PERFIL_ACTUALIZADO al terminar el alta.
  useEffect(() => {
    if (!user || loading || (usuarioONE && !!usuarioONE.rol && !sellerIncompleto(usuarioONE))) return
    let stopped = false
    const id = setInterval(async () => {
      try {
        const u = await fetchUsuario(user.uid)
        if (stopped) return
        if (usuarioONE && !!usuarioONE.rol && sellerIncompleto(u)) return   // sigue a medias: nada que actualizar
        setUsuarioONE(u)
        setAnalyticsUser(user.uid, u.rol)
        clearInterval(id)
      } catch { /* doc aún no existe, reintentar */ }
    }, 1500)
    return () => { stopped = true; clearInterval(id) }
  }, [user, loading, usuarioONE])

  // BUG-REG-04: AuthScreen avisa al terminar el alta de caficultor → recargar el perfil
  // (el de memoria puede no tener aún el bloque `caficultor`).
  useEffect(() => {
    if (isDemo) return
    const recargar = async () => {
      const uid = auth.currentUser?.uid
      if (!uid) return
      try {
        const u = await fetchUsuario(uid)
        setUsuarioONE(u)
        setAnalyticsUser(uid, u.rol)
      } catch { /* aún sin doc: el reintento periódico lo encontrará */ }
    }
    window.addEventListener(EVENTO_PERFIL_ACTUALIZADO, recargar)
    return () => window.removeEventListener(EVENTO_PERFIL_ACTUALIZADO, recargar)
  }, [isDemo])

  useEffect(() => {
    // Inicializar analytics (restaura uid/rol de sessionStorage si existía)
    initAnalytics()
    setupErrorTracking()

    if (isDemo) {
      setUser({ uid: DEMO_USER.uid, email: DEMO_USER.email, displayName: DEMO_USER.nombre } as User)
      setUsuarioONE({ uid: DEMO_USER.uid, rol: DEMO_USER.rol, nombre: DEMO_USER.nombre, email: DEMO_USER.email, telefono: DEMO_USER.telefono, createdAt: '2026-01-01T00:00:00.000Z' })
      setAnalyticsUser(DEMO_USER.uid, DEMO_USER.rol)
      setLoading(false)
      setLoadingUsuario(false)
      return
    }
    // Fallback: si onAuthStateChanged no dispara en 5s (ej: emuladores E2E lentos), quitar el splash
    const authTimeout = setTimeout(() => { setLoading(false); setLoadingUsuario(false) }, 5000)
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      clearTimeout(authTimeout)
      setUser(firebaseUser)
      if (firebaseUser) {
        // Quitar el splash de inmediato — el usuario ya está autenticado (sesión cacheada).
        // usuarioONE llega en background; las rutas que lo necesitan tienen su propio guard.
        setLoadingUsuario(true)
        setLoading(false)
        try {
          const u = await fetchUsuario(firebaseUser.uid)
          setUsuarioONE(u)
          setAnalyticsUser(firebaseUser.uid, u.rol)
        } catch {
          setUsuarioONE(null)
        } finally {
          setLoadingUsuario(false)
        }
      } else {
        setUsuarioONE(null)
        setLoading(false)
        setLoadingUsuario(false)
      }
    })
    return () => { clearTimeout(authTimeout); unsub() }
  }, [isDemo])

  const ADMIN_EMAILS = ['tunaywasi@gmail.com']
  const isAdmin = isDemo ? false : (
    (user?.email?.endsWith('@tunaywasi.pe') ?? false) ||
    ADMIN_EMAILS.includes(user?.email ?? '') ||
    (usuarioONE?.rol === 'admin' && !!user)
  )

  return { user, usuarioONE, loading, loadingUsuario, isAdmin }
}

// ─── History router ───────────────────────────────────────────────────────────

function usePathname() {
  const getPath = () => window.location.pathname + window.location.search || '/'
  const [path, setPath] = useState(getPath)
  useEffect(() => {
    const handler = () => setPath(getPath())
    window.addEventListener('popstate', handler)
    return () => window.removeEventListener('popstate', handler)
  }, [])
  // Embudo de onboarding (iter.16): al entrar a /login o a un /registro* desde otra ruta se abre
  // un intento nuevo con su puerta (P1/P2/P3/directo) y su origen (ruta previa o pista explícita).
  const prevPath = useRef<string | null>(null)
  useEffect(() => {
    const [pathname, query = ''] = path.split('?')
    const prev = prevPath.current
    const prevEraOnboarding = prev !== null && esRutaOnboarding(prev.split('?')[0])
    if (esRutaOnboarding(pathname) && !prevEraOnboarding) {
      iniciarOnboarding(prev, puertaDeRuta(pathname, query ? `?${query}` : ''))
    }
    prevPath.current = path
  }, [path])
  return path
}

// ─── Helpers localStorage — carrito persistente ───────────────────────────────

const CARRITO_KEY = 'one_carrito_items'
const CARRITO_META_KEY = 'one_carrito_meta'

function leerCarritoStorage(): ItemCarrito[] {
  try {
    // Prioridad: localStorage (persiste entre sesiones)
    const stored = localStorage.getItem(CARRITO_KEY)
    if (stored) return JSON.parse(stored) as ItemCarrito[]
    // Retrocompatibilidad: sessionStorage antiguo
    const session = sessionStorage.getItem('one_carrito_items')
    if (session) {
      sessionStorage.removeItem('one_carrito_items')
      return JSON.parse(session) as ItemCarrito[]
    }
    const legacy = sessionStorage.getItem('one_carrito_producto')
    if (legacy) {
      sessionStorage.removeItem('one_carrito_producto')
      const p = JSON.parse(legacy) as ProductoONE
      return [{ producto: p, formato: '1kg', qty: 1 }]
    }
  } catch { /* ok */ }
  return []
}

function guardarCarritoStorage(items: ItemCarrito[]) {
  try {
    if (items.length > 0) {
      localStorage.setItem(CARRITO_KEY, JSON.stringify(items))
    } else {
      localStorage.removeItem(CARRITO_KEY)
    }
    window.dispatchEvent(new CustomEvent('one_carrito_changed'))
  } catch { /* ok */ }
}

/** Registra el paso actual del carrito para análisis de abandono */
function trackCarritoMeta(paso: string, extra?: Record<string, unknown>) {
  try {
    const meta = {
      paso,
      timestamp: new Date().toISOString(),
      itemCount: 0,
      ...extra,
    }
    localStorage.setItem(CARRITO_META_KEY, JSON.stringify(meta))
  } catch { /* ok */ }
}


// ─── App ──────────────────────────────────────────────────────────────────────

const BASE_URL = 'https://tunaywasi.com'
const DEFAULT_OG_IMAGE = `${BASE_URL}/og-image.jpg`

function breadcrumbLD(items: { name: string; url: string }[]) {
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: item.name,
      item: item.url,
    })),
  })
}

function PageMeta({ title, description, image, canonical, breadcrumb, schema }: {
  title: string
  description: string
  image?: string
  canonical?: string
  breadcrumb?: { name: string; url: string }[]
  schema?: object
}) {
  const fullTitle = title.includes('Tunay Wasi') ? title : `${title} | Tunay Wasi`
  const img = image ?? DEFAULT_OG_IMAGE
  const url = canonical ?? BASE_URL
  return (
    <Helmet>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={url} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:image" content={img} />
      <meta property="og:url" content={url} />
      <meta name="twitter:title" content={fullTitle} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={img} />
      {breadcrumb && (
        <script type="application/ld+json">{breadcrumbLD(breadcrumb)}</script>
      )}
      {schema && (
        <script type="application/ld+json">{JSON.stringify(schema)}</script>
      )}
    </Helmet>
  )
}

const SPLASH_MIN_MS = 300

/** Mientras se baja el código de una pantalla. */
const CargandoPantalla: React.FC = () => (
  <div role="status" aria-live="polite" style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--tw-text-muted)', fontFamily: 'Montserrat, sans-serif', fontSize: 13 }}>
    Cargando…
  </div>
)

const AppONE: React.FC = () => {
  useTheme()
  const isDemo = !import.meta.env.PROD && new URLSearchParams(window.location.search).get('demo') === '1'
  const { user, usuarioONE, loading, loadingUsuario, isAdmin } = useAuthONE(isDemo)
  const esCaficultor = usuarioONE?.rol === 'seller'

  // Splash visible al menos SPLASH_MIN_MS. Si Firebase ya resolvió auth antes del mínimo, se sale igual.
  const [splashMinDone, setSplashMinDone] = useState(() => performance.now() >= SPLASH_MIN_MS)
  useEffect(() => {
    if (splashMinDone) return
    const id = setTimeout(() => setSplashMinDone(true), SPLASH_MIN_MS - performance.now())
    return () => clearTimeout(id)
  }, [splashMinDone])
  const path = usePathname()
  // GAP-F01-23: las rutas se comparan sin query (antes '/portal?demo=1' caía al catálogo)
  const ruta = path.split('?')[0]

  const [carritoItems, setCarritoItems] = useState<ItemCarrito[]>(leerCarritoStorage)
  const [kitSeleccionados, setKitSeleccionados] = useState<Set<string>>(new Set())
  const [kitConfirmando, setKitConfirmando] = useState(false)
  const [portalTabNeg, setPortalTabNeg] = useState(() => new URLSearchParams(window.location.search).get('tab') ?? 'mis_compras')
  // Un enlace a /portal?tab=… abre esa pestaña aunque el portal ya se haya visitado antes.
  useEffect(() => {
    if (ruta !== '/portal') return
    const tab = new URLSearchParams(window.location.search).get('tab')
    if (tab) setPortalTabNeg(tab)
  }, [path, ruta])
  const [catalogoSearch, setCatalogoSearch] = useState('')

  // ── Modal cotización (para cuando CatalogoPublico se usa fuera del portal) ──
  const [modalCotizProducto, setModalCotizProducto] = useState<ProductoONE | null>(null)
  const [cotizForm, setCotizForm] = useState({ kg: '', precioCents: '', plazo: '', mensaje: '' })
  const [cotizEnviando, setCotizEnviando] = useState(false)
  const [cotizToast, setCotizToast] = useState<{ msg: string; tipo: 'ok' | 'error' } | null>(null)
  const [carritoBlockToast, setCarritoBlockToast] = useState(false)

  function showCotizToast(msg: string, tipo: 'ok' | 'error' = 'ok') {
    setCotizToast({ msg, tipo })
    setTimeout(() => setCotizToast(null), 3000)
  }

  async function handleEnviarCotizacion() {
    if (!modalCotizProducto || !user) return
    const kg     = parseFloat(cotizForm.kg)
    const precio = parseFloat(cotizForm.precioCents)
    if (!kg || kg <= 0)        { showCotizToast('Ingresa una cantidad válida', 'error'); return }
    if (!precio || precio <= 0) { showCotizToast('Ingresa un precio válido', 'error'); return }
    if (!cotizForm.plazo.trim()) { showCotizToast('Indica el plazo de entrega', 'error'); return }
    setCotizEnviando(true)
    try {
      await createCotizacion({
        productoId:          modalCotizProducto.id,
        productoNombre:      modalCotizProducto.nombre,
        caficultorId:        modalCotizProducto.caficultorId,
        caficultorNombre:    modalCotizProducto.caficultorNombre ?? '',
        negocioId:           user.uid,
        negocioNombre:       usuarioONE?.nombre ?? user.displayName ?? '',
        negocioRazonSocial:  usuarioONE?.empresa?.razonSocial ?? usuarioONE?.nombre ?? '',
        kgSolicitados:       kg,
        precioOfertadoCents: Math.round(precio * 100),
        plazoEntrega:        cotizForm.plazo.trim(),
        mensaje:             cotizForm.mensaje.trim(),
      })
      showCotizToast('Cotización enviada. El caficultor responderá en 72 h.', 'ok')
      setModalCotizProducto(null)
      setCotizForm({ kg: '', precioCents: '', plazo: '', mensaje: '' })
    } catch (err) {
      console.error('[Cotizacion] Error al enviar cotización:', err)
      showCotizToast('Error al enviar cotización', 'error')
    } finally {
      setCotizEnviando(false)
    }
  }

  // Badge en avatar: cuenta novedades no vistas en pedidos activos
  const BADGE_SEEN_KEY = 'one_badge_seen_states' // JSON: { [pedidoId]: "pagoStatus|logisticaStatus" }
  const [avatarBadge, setAvatarBadge] = useState(0)

  // Fetch periódico de pedidos para detectar cambios de estado no vistos
  useEffect(() => {
    if (!usuarioONE || usuarioONE.rol === 'admin') return
    let cancelled = false

    // Dev helper: desde consola → window.__tw_mock_badge(2) para forzar badge
    if (import.meta.env.DEV) {
      (window as any).__tw_mock_badge = (n: number) => setAvatarBadge(n)
    }

    async function checkBadge() {
      try {
        const { fetchPedidosByNegocio, fetchPedidosByCaficultor } = await import('./one/service')
        let pedidos = usuarioONE!.rol === 'seller'
          ? await fetchPedidosByCaficultor(usuarioONE!.uid)
          : await fetchPedidosByNegocio(usuarioONE!.uid)
        if (cancelled) return

        // En dev: si no hay pedidos reales, inyectar mock según rol para visualizar el badge
        if (import.meta.env.DEV && pedidos.length === 0) {
          pedidos = usuarioONE!.rol === 'seller'
            ? [
                { id: 'mock-pedido-1', pagoStatus: 'voucher_subido', logisticaStatus: 'preparando' } as any,
                { id: 'mock-pedido-2', pagoStatus: 'pendiente',      logisticaStatus: 'preparando' } as any,
              ]
            : [
                { id: 'mock-pedido-1', pagoStatus: 'verificado',  logisticaStatus: 'preparando' } as any,
                { id: 'mock-pedido-2', pagoStatus: 'pendiente',   logisticaStatus: 'en_agencia' } as any,
              ]
        }

        // Novedades según rol:
        // comprador → pago verificado/rechazado, envío despachado/entregado
        // caficultor → pedido nuevo (sin prev), voucher subido para revisar
        const esCaf = usuarioONE!.rol === 'seller'
        let seen: Record<string, string> = {}
        try { seen = JSON.parse(localStorage.getItem(BADGE_SEEN_KEY) ?? '{}') } catch { /* ok */ }

        let count = 0
        for (const p of pedidos) {
          const key = `${p.pagoStatus}|${p.logisticaStatus}`
          const prev = seen[p.id]
          if (prev === key) continue // sin cambio
          if (esCaf) {
            // caficultor: pedido nuevo o voucher listo para revisar
            if (!prev || p.pagoStatus === 'voucher_subido') count++
          } else {
            // comprador: pago confirmado/rechazado o paquete en movimiento
            if (p.pagoStatus === 'verificado' || p.pagoStatus === 'rechazado' ||
                p.logisticaStatus === 'en_agencia' || p.logisticaStatus === 'entregado') count++
          }
        }
        setAvatarBadge(count)
      } catch { /* red error — ignorar */ }
    }

    checkBadge()
    const id = setInterval(checkBadge, 60_000) // revisar cada 60s
    return () => { cancelled = true; clearInterval(id) }
  }, [usuarioONE?.uid])

  // Al entrar al portal: marcar todos los estados actuales como vistos
  useEffect(() => {
    if ((ruta !== '/portal' && !ruta.startsWith('/caficultor') && ruta !== '/mis-lotes' && ruta !== '/mis-pedidos' && ruta !== '/mis-ofertas' && ruta !== '/mis-muestras' && ruta !== '/mi-finca' && ruta !== '/mi-cuenta' && ruta !== '/mi-configuracion') || !usuarioONE) return
    async function marcarVisto() {
      try {
        const { fetchPedidosByNegocio, fetchPedidosByCaficultor } = await import('./one/service')
        const pedidos = usuarioONE!.rol === 'seller'
          ? await fetchPedidosByCaficultor(usuarioONE!.uid)
          : await fetchPedidosByNegocio(usuarioONE!.uid)
        const seen: Record<string, string> = {}
        for (const p of pedidos) seen[p.id] = `${p.pagoStatus}|${p.logisticaStatus}`
        localStorage.setItem(BADGE_SEEN_KEY, JSON.stringify(seen))
        setAvatarBadge(0)
      } catch { /* ok */ }
    }
    marcarVisto()
  }, [path, usuarioONE?.uid])

  function irAlCarritoPortal() {
    if (esCaficultor) return  // TIPO-02: seller no tiene carrito
    sessionStorage.setItem('tw_carrito_origen', window.location.pathname + window.location.search)
    navigate('/carrito')
  }

  // Persistir carrito en localStorage en cada cambio
  useEffect(() => {
    guardarCarritoStorage(carritoItems)
    if (carritoItems.length > 0) {
      trackCarritoMeta('catalogo', { itemCount: carritoItems.length })
    }
  }, [carritoItems])

  function agregarAlCarrito(producto: ProductoONE, formato: FormatoONE = '1kg') {
    if (esCaficultor) {
      // TIPO-02: seller no puede comprar con su cuenta de caficultor
      setCarritoBlockToast(true)
      setTimeout(() => setCarritoBlockToast(false), 3500)
      return
    }
    setCarritoItems(prev => {
      const existente = prev.find(i => i.producto.id === producto.id && i.formato === formato)
      const siguiente = existente
        ? prev.map(i => i.producto.id === producto.id && i.formato === formato ? { ...i, qty: i.qty + 1 } : i)
        : [...prev, { producto, formato, qty: 1 }]
      track('carrito_agregado', {
        productoId: producto.id,
        productoNombre: producto.nombre,
        caficultorId: producto.caficultorId,
        itemCount: siguiente.length,
      })
      return siguiente
    })
  }

  const hayCarrito = carritoItems.length > 0
  const carritoConMayorista = carritoItems.some(i => (i.producto as unknown as { mayorista?: boolean }).mayorista === true)
  const totalCarritoCents = carritoItems.reduce((s, i) => {
    const precio = calcularPrecioFinal(i.producto.precioBaseKgCents, i.formato)
    return s + precio * i.qty
  }, 0)
  const carritoProductoIds = new Set(carritoItems.map(i => i.producto.id))
  const carritoQtyPorId = new Map(carritoItems.map(i => [i.producto.id, i.qty]))

  function quitarDeCarrito(productoId: string) {
    setCarritoItems(prev => {
      const existente = prev.find(i => i.producto.id === productoId)
      if (!existente) return prev
      if (existente.qty <= 1) return prev.filter(i => i.producto.id !== productoId)
      return prev.map(i => i.producto.id === productoId ? { ...i, qty: i.qty - 1 } : i)
    })
  }

  // AUTH-04: el retorno se consume cuando el usuario, ya con sesión y perfil, llega a una ruta
  // fuera del onboarding (antes de cualquier return condicional — rules of hooks)
  // CHK-RETORNO-01: excluir /checkout para no limpiar el retorno mientras hay carrito activo
  useEffect(() => {
    const cleanPath = path.split('?')[0]
    if (user && usuarioONE?.rol && !esRutaOnboarding(cleanPath) && cleanPath !== '/checkout' && cleanPath !== '/carrito') {
      limpiarRetorno(); limpiarConfirmacion()
    }
  }, [path, user, usuarioONE])

  // Guard global: si el usuario está autenticado y aún no tiene rol asignado,
  // no puede acceder a ninguna otra ruta hasta elegir su rol en /login.
  const esRutaLogin = ruta === '/login' || ruta.startsWith('/login/')
  useEffect(() => {
    if (loading || loadingUsuario || isDemo || isAdmin) return
    if (user && !usuarioONE?.rol && !esRutaLogin) {
      navigate('/login')
    }
  }, [loading, loadingUsuario, isDemo, isAdmin, user, usuarioONE?.rol, esRutaLogin])

  if (loading || splashMinDone === false) {
    return (
      <div data-testid="tw-splash" style={{ position: 'fixed', inset: 0, background: '#0a0a0a', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', zIndex: 9999 }}>
        {/* Sin animación de entrada: continúa el splash estático de index.html sin saltos */}
        {/* Anillos decorativos */}
        {[300, 460, 620].map((size, i) => (
          <div key={i} style={{ position: 'absolute', width: size, height: size, borderRadius: '50%', border: `1px solid rgba(201,110,75,${0.08 - i * 0.025})`, top: '50%', left: '50%', transform: 'translate(-50%, -55%)', pointerEvents: 'none' }} />
        ))}
        {/* Glow */}
        <div style={{ position: 'absolute', width: 240, height: 240, borderRadius: '50%', background: 'radial-gradient(circle, rgba(201,110,75,0.12) 0%, transparent 70%)', top: '50%', left: '50%', transform: 'translate(-50%, -60%)', pointerEvents: 'none' }} />
        {/* Logo block */}
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 0, position: 'relative', zIndex: 1 }}>
          <div style={{ fontSize: 64, marginBottom: 18, lineHeight: 1 }}>☕</div>
          <div style={{ fontSize: 38, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, color: '#f4ece1', letterSpacing: '-0.01em', marginBottom: 8 }}>
            Tunay <span style={{ color: '#f4ece1' }}>·</span> <span style={{ color: '#c96e4b' }}>Wasi</span>
          </div>
          <div style={{ fontSize: 12, color: '#6b6b6b', fontFamily: 'Montserrat, sans-serif', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 48 }}>Del campo a tu negocio</div>
          {/* Dots pulsantes */}
          <div style={{ display: 'flex', gap: 8 }}>
            {[0, 1, 2].map(d => (
              <div key={d} style={{ width: 7, height: 7, borderRadius: '50%', background: '#c96e4b', animation: `splashDot 1.2s ${d * 0.2}s ease-in-out infinite` }} />
            ))}
          </div>
        </div>
        <div style={{ position: 'absolute', bottom: 24, fontSize: 9, color: '#333', letterSpacing: '0.1em', fontFamily: 'JetBrains Mono, monospace' }}>v1.1.0</div>
        <style>{`
          @keyframes splashIn { from { opacity:0; transform:scale(0.88) } to { opacity:1; transform:scale(1) } }
          @keyframes splashDot { 0%,100%{opacity:0.25;transform:scale(1)} 50%{opacity:1;transform:scale(1.4)} }
        `}</style>
      </div>
    )
  }

  // Bloqueo estricto: usuario autenticado sin rol asignado no puede entrar a ninguna ruta fuera de /login
  if (user && !isDemo && !isAdmin && !esRutaLogin) {
    if (loadingUsuario) {
      return (
        <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style>
        </div>
      )
    }
    if (!usuarioONE?.rol) {
      return null
    }
  }

  // ─── Helper: envuelve contenido con el header global ─────────────────────

  // Rutas que no muestran el header (fullscreen)
  const sinHeader = ruta === '/login' || ruta.startsWith('/login') || ruta === '/registro' || ruta === '/para-caficultores' || ruta === '/para-compradores' || ruta === '/para-compras-b2c' || ruta === '/para-compras-b2b' || ruta === '/cafe-verde-peru' || ruta === '/soporte' || ruta === '/docs' || ruta.startsWith('/docs/')

  function withHeader(contenido: React.ReactNode) {
    // Las pantallas se bajan al abrirlas (lazy); el header queda visible mientras carga
    const content = <Suspense fallback={<CargandoPantalla />}>{contenido}</Suspense>
    if (sinHeader) return <>{content}</>
    return (
      <>
        <GlobalHeader
          carritoCount={carritoItems.length}
          onIrAlCheckout={() => {
            navigate('/carrito')
          }}
          usuarioONE={usuarioONE}
          hash={path}
          avatarBadge={avatarBadge}
          portalTab={ruta === '/portal' ? portalTabNeg : undefined}
          onPortalTabChange={ruta === '/portal' ? setPortalTabNeg : undefined}
          searchValue={catalogoSearch}
          onSearchChange={setCatalogoSearch}
          mostrarCarrito={!esCaficultor}
        />
        {carritoBlockToast && (
          <div style={{ position: 'fixed', bottom: 20, right: 20, background: 'rgba(239,68,68,.95)', color: '#fff', borderRadius: 10, padding: '10px 16px', fontSize: 12, fontWeight: 700, zIndex: 1000, fontFamily: 'Montserrat, sans-serif', boxShadow: '0 4px 20px rgba(0,0,0,.3)' }}>
            Para comprar necesitas una cuenta de comprador
          </div>
        )}
        <style>{`
          :root { --header-h: 52px; }
          .header-search-catalog { display: block; }
          .header-search-mobile-row { display: none; }
          .header-search-row { display: none; }
          .header-producer-short { display: none; }
          .header-btn-short { display: none; }
          @media (max-width: 768px) {
            .header-search-catalog { display: none !important; }
            .header-search-mobile-row { display: block !important; }
            :root { --header-h: 90px; }
          }
          @media (max-width: 480px) {
            :root { --header-h: 90px; }
            .header-ubicacion { display: none !important; }
            .header-avatar-label { display: none !important; }
            .header-register-btn { display: none !important; }
            .header-producer-btn { display: none !important; }
            .header-login-btn { display: none !important; }
            .header-theme-dots { display: none !important; }
            .header-search-desktop { display: none !important; }
            .header-spacer-mobile { display: flex !important; }
            .header-search-row { display: none !important; }
            .header-logo { position: absolute; left: 50%; transform: translateX(-50%); }
          }
        `}</style>
        <div style={{ paddingTop: 'var(--header-h)', background: 'var(--tw-bg)', minHeight: '100vh' }}>
          <div className="tw-page">
            {content}
          </div>
          {ruta !== '/carrito' && ruta !== '/checkout' && <Footer />}
        </div>
      </>
    )
  }

  // ─── Rutas ────────────────────────────────────────────────────────────────

  if (ruta.startsWith('/caficultor/') && !ruta.endsWith('/portal')) {
    const caficultorId = ruta.replace('/caficultor/', '')
    return withHeader(
      <>
        <PageMeta title="Perfil del caficultor" description="Conoce al caficultor, su finca y los cafés de especialidad que produce directamente." canonical={`${BASE_URL}/caficultor/${caficultorId}`} />
        <PerfilCaficultor caficultorId={caficultorId} isDemo={isDemo} />
      </>
    )
  }


  if (ruta === '/caficultores') {
    return withHeader(<PaginaCaficultores />)
  }

  if (ruta === '/para-caficultores') {
    return withHeader(
      <>
        <PageMeta
          title="Vende tu Café de Especialidad Online | TunayWasi para Caficultores"
          description="Conecta directamente con cafeterías y negocios. Sin intermediarios. Publica tus lotes, fija tu precio y recibe pagos protegidos. Caficultores peruanos — plataforma gratuita en fase beta."
          canonical={`${BASE_URL}/para-caficultores`}
          breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Para caficultores', url: `${BASE_URL}/para-caficultores` }]}
          schema={{
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'TunayWasi para Caficultores',
            description: 'Plataforma marketplace para caficultores peruanos. Vende café de especialidad online — verde, tostado o molido — directamente a cafeterías y negocios. Sin intermediarios. Marketplace café productor Perú.',
            url: `${BASE_URL}/para-caficultores`,
            inLanguage: 'es-PE',
            audience: { '@type': 'Audience', audienceType: 'Caficultores peruanos' },
          }}
        />
        <LandingCaficultores />
      </>
    )
  }

  if (ruta === '/para-compradores') {
    return withHeader(
      <>
        <PageMeta title="¿Cómo compras café? — Tunay Wasi" description="Compra café de especialidad peruano para tu hogar o tu negocio. Elige tu perfil y encuentra lotes con evidencia verificada directamente del productor." canonical={`${BASE_URL}/para-compradores`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Para compradores', url: `${BASE_URL}/para-compradores` }]} />
        <SelectorComprador />
      </>
    )
  }

  if (ruta === '/para-compras-b2c') {
    return withHeader(
      <>
        <PageMeta title="Compra café de especialidad — Tunay Wasi" description="Café peruano de especialidad para tu hogar. Verde o tostado fraccionado, compra inmediata, envío a Lima y provincias." canonical={`${BASE_URL}/para-compras-b2c`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Para compradores', url: `${BASE_URL}/para-compradores` }, { name: 'Persona', url: `${BASE_URL}/para-compras-b2c` }]} />
        <LandingEmprendedor />
      </>
    )
  }

  if (ruta === '/para-compras-b2b') {
    return withHeader(
      <>
        <PageMeta title="Abastecimiento B2B de café de especialidad — Tunay Wasi" description="Marketplace de café de especialidad peruano para cafeterías, tostadores y negocios. Lotes con evidencia verificada, pago protegido y 0% comisión en beta." canonical={`${BASE_URL}/para-compras-b2b`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Para compradores', url: `${BASE_URL}/para-compradores` }, { name: 'Negocio', url: `${BASE_URL}/para-compras-b2b` }]} />
        <LandingCompradorB2B />
      </>
    )
  }

  if (ruta === '/cafe-verde-peru') {
    return withHeader(
      <>
        <PageMeta
          title="Comprar Café Verde Peruano | Lotes de Especialidad B2B — TunayWasi"
          description="Accede a lotes de café verde sin tostar directamente de caficultores peruanos. Transparencia de origen, proceso y altitud. Plataforma B2B — registro de empresa gratuito."
          canonical={`${BASE_URL}/cafe-verde-peru`}
          breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Café Verde Peruano', url: `${BASE_URL}/cafe-verde-peru` }]}
        />
        <Helmet>
          <script type="application/ld+json">{JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'WebPage',
            name: 'Comprar Café Verde Peruano — TunayWasi',
            description: 'Plataforma B2B para comprar café verde sin tostar directamente de caficultores peruanos. Trazabilidad de origen, variedad, altitud y proceso.',
            url: `${BASE_URL}/cafe-verde-peru`,
            inLanguage: 'es-PE',
            about: {
              '@type': 'Product',
              name: 'Café verde peruano sin tostar',
              description: 'Lotes de café verde sin tostar (TYPE_A) de caficultores peruanos de especialidad. Regiones: Cajamarca, San Martín, Puno, Cusco, Junín.',
              brand: { '@type': 'Brand', name: 'TunayWasi' },
              countryOfOrigin: 'PE',
            },
            audience: { '@type': 'Audience', audienceType: 'Tostadores, importadores y cafeterías B2B' },
          })}</script>
        </Helmet>
        <LandingCafeVerde />
      </>
    )
  }

  // INV-05 (business-rules §6): PAUSED/SOLD_OUT accesibles por URL directa en solo lectura
  if (ruta.startsWith('/lotes/')) {
    const loteId = ruta.replace('/lotes/', '')
    if (loteId) {
      navigate(`/?detalle=${encodeURIComponent(loteId)}`)
      return null
    }
  }

  if (ruta === '/docs' || ruta.startsWith('/docs/')) {
    return withHeader(
      <>
        <PageMeta title="Documentación" description="Guías y documentación para caficultores y emprendedores en Tunay Wasi." canonical={`${BASE_URL}/docs`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Documentación', url: `${BASE_URL}/docs` }]} />
        <DocsONE path={path} />
      </>
    )
  }

  if (ruta === '/soporte') {
    return withHeader(
      <>
        <PageMeta title="Soporte — Tunay Wasi | Marketplace de Café de Especialidad Peruano" description="¿Tienes alguna duda? El equipo de Tunay Wasi está aquí para ayudarte. Soporte para caficultores y negocios compradores." canonical={`${BASE_URL}/soporte`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Soporte', url: `${BASE_URL}/soporte` }]} />
        <SoporteONE />
      </>
    )
  }

  if (ruta === '/terminos') {
    return withHeader(<><PageMeta title="Términos y Condiciones — Tunay Wasi" description="Condiciones de uso de la plataforma Tunay Wasi." canonical={`${BASE_URL}/terminos`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Términos y Condiciones', url: `${BASE_URL}/terminos` }]} /><TerminosONE /></>)
  }

  if (ruta === '/contrato') {
    return withHeader(<><PageMeta title="Contrato de Comprador — Tunay Wasi" description="Condiciones específicas para compradores en Tunay Wasi." canonical={`${BASE_URL}/contrato`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Contrato de Comprador', url: `${BASE_URL}/contrato` }]} /><ContratoCompradorONE /></>)
  }

  if (ruta === '/privacidad') {
    return withHeader(<><PageMeta title="Política de Privacidad — Tunay Wasi" description="Cómo tratamos tus datos personales en Tunay Wasi." canonical={`${BASE_URL}/privacidad`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Política de Privacidad', url: `${BASE_URL}/privacidad` }]} /><PrivacidadONE /></>)
  }

  if (ruta === '/reclamaciones') {
    return withHeader(<><PageMeta title="Libro de Reclamaciones — Tunay Wasi" description="Registra tu reclamo o queja conforme al D.Leg. 1510 y Ley 29571." canonical={`${BASE_URL}/reclamaciones`} breadcrumb={[{ name: 'Inicio', url: BASE_URL }, { name: 'Libro de Reclamaciones', url: `${BASE_URL}/reclamaciones` }]} /><LibroReclamacionesONE /></>)
  }

  if (ruta === '/armar-kit') {
    function handleKitConfirmar() {
      setKitConfirmando(true)
      setTimeout(() => {
        if (!user && !isDemo) {
          trackCarritoMeta('ir_a_login', { itemCount: carritoItems.length })
          irALogin()
        } else {
          irAlCarritoPortal()
        }
        setKitConfirmando(false)
      }, 50)
    }

    return withHeader(
      <CatalogoPublicoV2
        onSeleccionar={(producto, fmt) => agregarAlCarrito(producto, fmt ?? '1kg')}
        isDemo={isDemo}
        embeddedMode={true}
        modoSeleccion={{
          seleccionados: kitSeleccionados,
          max: 3,
          confirmando: kitConfirmando,
          onToggle: (p) => {
            setKitSeleccionados(prev => {
              const next = new Set(prev)
              if (next.has(p.id)) {
                next.delete(p.id)
                setCarritoItems(ci => ci.filter(i => i.producto.id !== p.id))
              } else if (next.size < 3) {
                next.add(p.id)
                agregarAlCarrito(p, '1kg')
              }
              return next
            })
          },
          onConfirmar: handleKitConfirmar,
        }}
      />
    )
  }

  // Limpiar flag de pedido confirmado al salir del checkout
  if (ruta !== '/checkout' && ruta !== '/carrito') {
    sessionStorage.removeItem('one_pedido_confirmado')
  }

  // /carrito — CheckoutONEv2 en paso 1 (carrito visible a visitas también)
  if (ruta === '/carrito') {
    // B2C autenticado con lotes mayoristas → no puede comprar, debe crear cuenta B2B
    if (user && usuarioONE?.rol === 'buyer_b2c' && carritoConMayorista) {
      return withHeader(
        <div style={{ maxWidth: 440, margin: '48px auto', padding: '0 16px', fontFamily: 'Montserrat, sans-serif', textAlign: 'center' }}>
          <div style={{ fontSize: 48, marginBottom: 12 }}>🌿</div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--tw-text)', marginBottom: 8 }}>Tu cuenta actual no permite esta compra</div>
          <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.7, marginBottom: 16 }}>
            Tu carrito incluye <strong>lotes mayoristas de café verde</strong>. Solo cuentas <strong>B2B verificadas</strong> pueden adquirirlos.
          </div>
          <div style={{ background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.3)', borderRadius: 10, padding: '12px 16px', fontSize: 10, color: '#c9a060', lineHeight: 1.6, marginBottom: 20, textAlign: 'left' }}>
            Tu sesión actual es <strong>Comprador B2C</strong> (persona). Para comprar lotes mayoristas necesitas una <strong>cuenta Negocio B2B</strong> con RUC y validación de empresa.
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <a href="/negocio/inicio" style={{ display: 'block', padding: '12px 20px', borderRadius: 11, background: 'var(--tw-terra)', color: '#fff', fontSize: 12, fontWeight: 700, textDecoration: 'none' }}>
              Crear cuenta B2B →
            </a>
            <button onClick={() => navigate('/')} style={{ padding: '10px 0', borderRadius: 9, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text)', fontSize: 11, fontWeight: 600, cursor: 'pointer' }}>
              Ver otros cafés
            </button>
          </div>
        </div>
      )
    }
    return withHeader(<CheckoutONEv2
      key="carrito"
      items={carritoItems}
      usuarioId={user?.uid ?? DEMO_USER.uid}
      usuarioNombre={usuarioONE?.nombre ?? user?.displayName ?? 'Visitante'}
      usuarioEmail={user?.email ?? ''}
      usuarioTelefono={usuarioONE?.telefono ?? ''}
      nombreLocalInicial={usuarioONE?.negocio?.nombreLocal ?? ''}
      distritoLocalInicial={usuarioONE?.negocio?.distritoLocal ?? ''}
      isDemo={isDemo}
      rolUsuario={(usuarioONE?.rol === 'buyer_b2b' ? 'buyer_b2b' : usuarioONE?.rol === 'buyer_b2c' ? 'buyer_b2c' : usuarioONE?.rol === 'seller' ? 'seller' : null) ?? null}
      estadoAprobacionB2B={usuarioONE?.empresa?.estadoAprobacion ?? null}
      rucEmpresa={usuarioONE?.empresa?.ruc ?? null}
      razonSocialEmpresa={usuarioONE?.empresa?.razonSocial ?? null}
      pasoInicial={1}
      esVisita={!user && !isDemo}
      onPasoChange={(paso) => {
        trackCarritoMeta(`paso${paso}`, { itemCount: carritoItems.length })
      }}
      onPedidoConfirmado={() => {
        track('checkout_confirmado', { itemCount: carritoItems.length, totalCents: totalCarritoCents })
        sessionStorage.setItem('one_pedido_confirmado', '1')
        localStorage.removeItem(CARRITO_KEY)
        localStorage.removeItem(CARRITO_META_KEY)
        setCarritoItems([])
        limpiarRetorno()
        limpiarCheckoutMayorista()
        limpiarCheckoutState()
      }}
      onAbrirLogin={() => {
        guardarRetorno('/carrito')
        if (carritoConMayorista) guardarCheckoutMayorista()
        irALogin()
      }}
      onItemsChange={setCarritoItems}
      onVerDetalle={(item) => {
        window.history.pushState({ detalleProducto: item.producto }, '', `/?detalle=${encodeURIComponent(item.producto.id)}`)
        window.dispatchEvent(new PopStateEvent('popstate', { state: { detalleProducto: item.producto } }))
      }}
    />)
  }

  if (ruta === '/checkout') {
    // CHK-VISITANTE-01: visitante sin ítems → catálogo
    if (!user && !isDemo && carritoItems.length === 0) {
      navigate('/')
      return null
    }
    // Usuario autenticado (p. ej. Google) sin perfil en one_usuarios → completar registro en /login
    if (user && !usuarioONE && !isDemo) {
      if (loadingUsuario) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
      guardarRetorno('/checkout')
      irALogin()
      return null
    }
    trackCarritoMeta('checkout', { itemCount: carritoItems.length })
    track('checkout_inicio', { itemCount: carritoItems.length, totalCents: totalCarritoCents })
    return (hayCarrito || sessionStorage.getItem('one_pedido_confirmado'))
      ? withHeader(<CheckoutONEv2
          key="checkout"
          items={carritoItems}
          usuarioId={user?.uid ?? DEMO_USER.uid}
          usuarioNombre={usuarioONE?.nombre ?? user?.displayName ?? 'Visitante'}
          usuarioEmail={user?.email ?? ''}
          usuarioTelefono={usuarioONE?.telefono ?? ''}
          nombreLocalInicial={usuarioONE?.negocio?.nombreLocal ?? ''}
          distritoLocalInicial={usuarioONE?.negocio?.distritoLocal ?? ''}
          isDemo={isDemo}
          rolUsuario={(usuarioONE?.rol === 'buyer_b2b' ? 'buyer_b2b' : usuarioONE?.rol === 'buyer_b2c' ? 'buyer_b2c' : usuarioONE?.rol === 'seller' ? 'seller' : null) ?? null}
          estadoAprobacionB2B={usuarioONE?.empresa?.estadoAprobacion ?? null}
          rucEmpresa={usuarioONE?.empresa?.ruc ?? null}
          razonSocialEmpresa={usuarioONE?.empresa?.razonSocial ?? null}
          pasoInicial={2}
          esVisita={!user && !isDemo}
          onPasoChange={(paso) => {
            trackCarritoMeta(`paso${paso}`, { itemCount: carritoItems.length })
            track(paso === 2 ? 'checkout_paso2' : 'checkout_inicio', { itemCount: carritoItems.length })
          }}
          onAbrirLogin={() => {
            guardarRetorno('/checkout')
            if (carritoConMayorista) guardarCheckoutMayorista()
            irALogin()
          }}
          onItemsChange={setCarritoItems}
          onPedidoConfirmado={() => {
            track('checkout_confirmado', { itemCount: carritoItems.length, totalCents: totalCarritoCents })
            sessionStorage.setItem('one_pedido_confirmado', '1')
            localStorage.removeItem(CARRITO_KEY)
            localStorage.removeItem(CARRITO_META_KEY)
            setCarritoItems([])
            limpiarRetorno()
            limpiarCheckoutState()
          }}
        />)
      : withHeader(<CatalogoPublicoV2
          onSeleccionar={(p, fmt) => { agregarAlCarrito(p, fmt) }}
          onSolicitarCotizacion={usuarioONE?.empresa?.estadoAprobacion === 'APPROVED' ? (p) => setModalCotizProducto(p) : undefined}
          carritoCount={carritoItems.length}
          totalCarritoCents={totalCarritoCents}
          carritoProductoIds={carritoProductoIds}
          carritoQtyPorId={carritoQtyPorId}
          onQuitarDeCarrito={quitarDeCarrito}
          onIrAlCheckout={() => { navigate('/checkout') }}
          isDemo={isDemo}
          embeddedMode={true}
          rolUsuario={usuarioONE?.rol ?? null}
          userNombre={usuarioONE?.nombre ?? user?.displayName ?? null}
          userUid={user?.uid ?? null}
          estadoAprobacionB2B={usuarioONE?.empresa?.estadoAprobacion ?? null}
        />)
  }

  // ─── Rutas B2C /consumo/* ────────────────────────────────────────────────────
  if (ruta.startsWith('/consumo/')) {
    if (!user && !isDemo) { irALogin(); return null }
    if (user && !usuarioONE && !isDemo) {
      if (loadingUsuario) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
      irALogin(); return null
    }
    if (usuarioONE?.rol === 'seller') { navigate('/inicio'); return null }
    const uid = user?.uid ?? DEMO_USER.uid

    if (ruta === '/consumo/inicio')
      return withHeader(<ConsumoInicio usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/consumo/favoritos')
      return withHeader(<ConsumoFavoritos usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/consumo/mi-cuenta')
      return withHeader(<ConsumoPerfilB2C usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/consumo/mi-configuracion')
      return withHeader(<ConsumoMiCuenta usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/consumo/mis-pedidos')
      return withHeader(<ConsumoMisPedidos usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta.startsWith('/consumo/mis-pedidos/')) {
      const pedidoId = decodeURIComponent(ruta.slice('/consumo/mis-pedidos/'.length).replace(/\/+$/, ''))
      if (pedidoId) return withHeader(<ConsumoMisPedidos usuarioId={uid} isDemo={isDemo} currentPath={ruta} pedidoId={pedidoId} />)
      navigate('/consumo/mis-pedidos'); return null
    }

    navigate('/consumo/inicio'); return null
  }

  // ─── Rutas B2B /negocio/* ────────────────────────────────────────────────────
  if (ruta.startsWith('/negocio/')) {
    if (!user && !isDemo) { irALogin(); return null }
    if (user && !usuarioONE && !isDemo) {
      if (loadingUsuario) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
      irALogin(); return null
    }
    if (usuarioONE?.rol === 'seller') { navigate('/inicio'); return null }
    const uid = user?.uid ?? DEMO_USER.uid

    if (ruta === '/negocio/inicio')
      return withHeader(<NegocioInicio usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/negocio/mi-empresa' || ruta === '/negocio/mi-cuenta')
      return withHeader(<NegocioMiCuenta usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/negocio/mi-configuracion')
      return withHeader(<NegocioMiConfiguracion usuarioId={uid} isDemo={isDemo} />)
    if (ruta === '/negocio/mis-compras') { navigate('/negocio/pedidos'); return null }
    if (ruta === '/negocio/pedidos')
      return withHeader(<NegocioPedidos usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    // El detalle B2B (mensajes, recepción, reclamo, reseña) sigue en el portal, abierto por ruta.
    if (ruta.startsWith('/negocio/pedidos/')) {
      const pedidoId = decodeURIComponent(ruta.slice('/negocio/pedidos/'.length).replace(/\/+$/, ''))
      if (!pedidoId) { navigate('/negocio/pedidos'); return null }
      return withHeader(
        <PortalEmprendedor
          key={pedidoId}
          usuarioId={uid}
          nombreUsuario={usuarioONE?.nombre ?? user?.displayName ?? 'Negocio'}
          isDemo={isDemo}
          pedidoInicialId={pedidoId}
          onCerrarPedido={() => navigate('/negocio/pedidos')}
        />
      )
    }
    if (ruta === '/negocio/muestras') {
      const aprobado = isDemo || usuarioONE?.empresa?.estadoAprobacion === 'APPROVED'
      if (!aprobado) { navigate('/negocio/inicio'); return null }
      return withHeader(<NegocioMuestras usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    }
    if (ruta === '/negocio/mis-ofertas')
      return withHeader(<NegocioMisOfertas usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)
    if (ruta === '/negocio/mis-direcciones')
      return withHeader(<NegocioMisDirecciones usuarioId={uid} isDemo={isDemo} currentPath={ruta} />)

    navigate('/negocio/inicio'); return null
  }

  if (ruta === '/portal') {
    if (!user && !isDemo) {
      irALogin()
      return null
    }
    // Sin doc en Firestore — registro Google incompleto, debe elegir rol
    if (user && !usuarioONE && !isDemo) {
      irALogin()
      return null
    }
    // TIPO-02 INVARIANTE: caficultor no accede al portal de negocio
    if (usuarioONE?.rol === 'seller') {
      navigate('/inicio')
      return null
    }
    // tab=carrito ya no existe — redirigir a la ruta dedicada
    if (portalTabNeg === 'carrito') {
      sessionStorage.setItem('tw_carrito_origen', '/portal')
      navigate('/carrito')
      return null
    }
    track('portal_negocio_visto', { rolUsuario: usuarioONE?.rol ?? 'buyer_b2b' })
    return withHeader(
      <PortalEmprendedor
        usuarioId={user?.uid ?? DEMO_USER.uid}
        nombreUsuario={usuarioONE?.nombre ?? user?.displayName ?? 'Negocio'}
        isDemo={isDemo}
        tab={portalTabNeg as Parameters<typeof PortalEmprendedor>[0]['tab']}
        onTabChange={setPortalTabNeg}
      />
    )
  }

  if (ruta === '/inicio' || ruta === '/portal-caficultores' || ruta === '/caficultor-portal' ||
      ruta === '/mis-lotes' || ruta === '/mis-lotes/nuevo' || ruta.startsWith('/mis-lotes/') || ruta === '/mis-pedidos' || ruta === '/mis-ofertas' ||
      ruta === '/mis-muestras' || ruta === '/mis-cobros' || ruta === '/mi-finca' || ruta === '/mi-cuenta' || ruta === '/mi-configuracion') {
    if (!user && !isDemo) { irALogin(); return null }
    if (user && !usuarioONE && !isDemo) {
      // Si aún está cargando el perfil, mostrar spinner mínimo en vez de redirigir
      if (loadingUsuario) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
      irALogin(); return null
    }
    if (!isDemo && sellerIncompleto(usuarioONE)) { navigate('/login'); return null }
    track('portal_caficultor_visto', { rolUsuario: 'seller' })
    const caficultorId = user?.uid ?? DEMO_USER.uid

    if (ruta === '/inicio' || ruta === '/portal-caficultores')
      return withHeader(<CafInicio caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mis-pedidos')
      return withHeader(<CafMisPedidos caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mis-ofertas')
      return withHeader(<CafMisOfertas caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mis-muestras')
      return withHeader(<CafMisMuestras caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mis-cobros')
      return withHeader(<CafMisCobros caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mi-finca')
      return withHeader(<CafMiFinca caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mi-cuenta')
      return withHeader(<CafMiCuenta caficultorId={caficultorId} isDemo={isDemo} />)
    if (ruta === '/mi-configuracion')
      return withHeader(<CafMiConfiguracion caficultorId={caficultorId} isDemo={isDemo} />)

    if (ruta === '/mis-lotes')
      return withHeader(<CafMisLotes caficultorId={caficultorId} isDemo={isDemo} />)

    if (ruta === '/mis-lotes/nuevo')
      return withHeader(<CafAgregarLote caficultorId={caficultorId} isDemo={isDemo} />)

    if (ruta.startsWith('/mis-lotes/') && ruta !== '/mis-lotes/nuevo') {
      const productoId = ruta.replace('/mis-lotes/', '')
      return withHeader(<CafLoteDetalle caficultorId={caficultorId} productoId={productoId} isDemo={isDemo} />)
    }

    // Rutas aún en el monolito — tab directo
    const tabPorRuta: Record<string, Parameters<typeof PortalCaficultor>[0]['tab']> = {
      '/mis-lotes':        'productos',
      '/mis-pedidos':      'pedidos',
      '/mis-ofertas':      'pedidos',
      '/mi-finca':         'perfil',
      '/mi-cuenta':        'mi_cuenta',
      '/mi-configuracion': 'configuracion',
    }
    const onTabChange = (t: string) => {
      const rutaPorTab: Record<string, string> = {
        inicio: '/inicio', productos: '/mis-lotes',
        pedidos: '/mis-pedidos', ofertas: '/mis-ofertas',
        muestras: '/mis-muestras', perfil: '/mi-finca',
        mi_cuenta: '/mi-cuenta', configuracion: '/mi-configuracion',
      }
      navigate(rutaPorTab[t] ?? '/inicio')
    }
    return withHeader(
      <PortalCaficultor
        usuarioId={user?.uid ?? DEMO_USER.uid}
        caficultorId={caficultorId}
        isDemo={isDemo}
        tab={tabPorRuta[ruta] ?? 'inicio'}
        onTabChange={onTabChange}
      />
    )
  }

  if (ruta === '/admin') {
    if (!isAdmin && !isDemo) {
      if (!user) irALogin()        // GAP-F01-23: sin sesión → login (antes al inicio)
      else if (loadingUsuario) return <div style={{ minHeight: '60vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><div style={{ width: 32, height: 32, border: '3px solid var(--tw-terra)', borderTopColor: 'transparent', borderRadius: '50%', animation: 'spin 0.8s linear infinite' }} /><style>{`@keyframes spin{to{transform:rotate(360deg)}}`}</style></div>
      else navigate('/')
      return null
    }
    return withHeader(<AdminONE isDemo={isDemo} />)
  }

  // GAP-F01-17: /registro (P3) usa el mismo <AuthScreen> que /login: un solo formulario Persona.
  if (ruta === '/login' || ruta.startsWith('/login') || ruta === '/registro') {
    const esRegistro = ruta === '/registro'
    const meta = esRegistro
      ? <PageMeta title="Crear cuenta" description="Crea tu cuenta en Tunay Wasi para comprar café de especialidad directo del productor." canonical={`${BASE_URL}/registro`} />
      : null
    if (!esRegistro) track('login_iniciado', { itemCount: carritoItems.length })
    if (user || isDemo) {
      // GAP-F01-11: con sesión pero SIN rol asignado (Google o WhatsApp OTP por primera vez)
      // se completa "¿Quién eres?" aquí mismo en /login.
      // GAP-F01-18: mientras se muestra "¡Bienvenido/a!" no se redirige; el botón decide el destino.
      // Mismo elemento <AuthScreen> en la misma posición → React conserva su estado (el paso actual).
      // BUG-REG-04: un seller sin bloque `caficultor` (alta a medias) tampoco sale: completa Finca + Identidad.
      const sinRol = !isAdmin && !usuarioONE?.rol
      if (user && !isDemo && (loadingUsuario || sinRol || confirmacionPendiente() || sellerIncompleto(usuarioONE))) {
        const pasoInicialAuth = sellerIncompleto(usuarioONE)
          ? 'wa_verificado'
          : sinRol
            ? (loadingUsuario ? 'cargando' : 'seleccion_rol_registro')
            : usuarioONE?.rol
              ? 'wa_verificado'
              : 'cargando'
        return (
          <>
            {meta}
            <AuthScreen
              key="auth"
              onSuccess={() => { /* AuthScreen maneja la redirección directamente */ }}
              pasoInicial={pasoInicialAuth}
              completarSeller={sellerIncompleto(usuarioONE)}
              soloRolB2B={carritoConMayorista}
            />
          </>
        )
      }
      // GAP-F01-09/10: destino único (carrito → returnTo → portal del rol), igual que AuthScreen
      const destino = destinoTrasAcceso(isAdmin ? 'admin' : usuarioONE?.rol, false)
      navigate(destino)
      return null
    }
    return (
      <>
        {meta}
        <AuthScreen
          key="auth"
          mensajePrevia={hayCarrito && carritoConMayorista ? 'Tu carrito incluye lotes mayoristas. Solo puedes registrarte como Negocio B2B.' : hayCarrito ? 'Para continuar con tu pedido, ingresa o crea tu cuenta.' : undefined}
          onSuccess={() => { /* AuthScreen maneja la redirección directamente */ }}
          pasoInicial='inicio'
          soloRolB2B={carritoConMayorista}
        />
      </>
    )
  }

  // Ruta por defecto: catálogo público
  return withHeader(
    <>
      <PageMeta
        title="Tunay Wasi — Marketplace de Café de Especialidad Peruano | Compra Directa del Productor"
        description="Marketplace de café de especialidad en Perú. Compra café verde sin tostar, tostado en grano o molido directamente del caficultor peruano. Trazabilidad completa, precio justo, despacho a Lima y provincias."
        canonical={BASE_URL}
      />
      <CatalogoPublicoV2
        onSeleccionar={(producto, fmt) => { agregarAlCarrito(producto, fmt) }}
        carritoCount={carritoItems.length}
        totalCarritoCents={totalCarritoCents}
        carritoProductoIds={carritoProductoIds}
        carritoQtyPorId={carritoQtyPorId}
        onQuitarDeCarrito={quitarDeCarrito}
        carritoLineas={carritoItems}        isDemo={isDemo}
        embeddedMode={true}
        rolUsuario={usuarioONE?.rol ?? null}
        userNombre={usuarioONE?.nombre ?? user?.displayName ?? null}
        userUid={user?.uid ?? null}
        estadoAprobacionB2B={usuarioONE?.empresa?.estadoAprobacion ?? null}
        searchValue={catalogoSearch}
        onSearchChange={setCatalogoSearch}
        onSolicitarCotizacion={(producto) => {
          if (!user && !isDemo) {
            irALogin()
            return
          }
          setModalCotizProducto(producto)
          setCotizForm({ kg: '', precioCents: '', plazo: '', mensaje: '' })
        }}
        onIrAlCheckout={() => {
          track('checkout_intentado', { itemCount: carritoItems.length, totalCents: totalCarritoCents })
          navigate('/carrito')
        }}
      />

      {/* ── Modal solicitar cotización (catálogo fuera del portal) ── */}
      {modalCotizProducto && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.75)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 16 }}>
          <div style={{ background: 'var(--tw-card)', borderRadius: 16, padding: 24, width: '100%', maxWidth: 420, border: '1px solid var(--tw-border)', fontFamily: 'Montserrat, sans-serif' }}>
            <h3 style={{ margin: '0 0 4px', fontFamily: 'Cormorant Garamond, serif', fontSize: 20, color: 'var(--tw-text)' }}>Solicitar cotización</h3>
            <p style={{ fontSize: 12, color: 'var(--tw-terra)', marginBottom: 20 }}>{modalCotizProducto.nombre} · {modalCotizProducto.caficultorNombre}</p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <label style={{ fontSize: 11, color: 'var(--tw-text-muted)', display: 'block', marginBottom: 4 }}>Cantidad (kg)</label>
                <input type="number" min="1" value={cotizForm.kg}
                  onChange={e => setCotizForm(f => ({ ...f, kg: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 13, fontFamily: 'Montserrat, sans-serif' }} />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--tw-text-muted)', display: 'block', marginBottom: 4 }}>Precio ofertado por kg (S/)</label>
                <input type="number" step="0.01" min="0" value={cotizForm.precioCents}
                  onChange={e => setCotizForm(f => ({ ...f, precioCents: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 13, fontFamily: 'Montserrat, sans-serif' }} />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--tw-text-muted)', display: 'block', marginBottom: 4 }}>Plazo de entrega requerido</label>
                <input type="text" placeholder="Ej: 15 días" value={cotizForm.plazo}
                  onChange={e => setCotizForm(f => ({ ...f, plazo: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 13, fontFamily: 'Montserrat, sans-serif' }} />
              </div>
              <div>
                <label style={{ fontSize: 11, color: 'var(--tw-text-muted)', display: 'block', marginBottom: 4 }}>Mensaje / condiciones adicionales (opcional)</label>
                <textarea rows={3} value={cotizForm.mensaje}
                  onChange={e => setCotizForm(f => ({ ...f, mensaje: e.target.value }))}
                  style={{ width: '100%', boxSizing: 'border-box', padding: '8px 10px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-bg)', color: 'var(--tw-text)', fontSize: 13, fontFamily: 'Montserrat, sans-serif', resize: 'vertical' }} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 8, marginTop: 20 }}>
              <button onClick={handleEnviarCotizacion} disabled={cotizEnviando}
                style={{ flex: 1, padding: '10px 0', borderRadius: 8, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, cursor: cotizEnviando ? 'default' : 'pointer', opacity: cotizEnviando ? 0.6 : 1, fontFamily: 'Montserrat, sans-serif' }}>
                {cotizEnviando ? 'Enviando...' : 'Enviar cotización →'}
              </button>
              <button onClick={() => setModalCotizProducto(null)}
                style={{ padding: '10px 16px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'none', color: 'var(--tw-text-muted)', fontSize: 13, cursor: 'pointer', fontFamily: 'Montserrat, sans-serif' }}>
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast del modal de cotización */}
      {cotizToast && (
        <div style={{ position: 'fixed', bottom: 20, right: 20, background: cotizToast.tipo === 'ok' ? 'rgba(143,175,138,.95)' : 'rgba(239,68,68,.95)', color: '#fff', borderRadius: 10, padding: '10px 16px', fontSize: 12, fontWeight: 700, zIndex: 1000, fontFamily: 'Montserrat, sans-serif', boxShadow: '0 4px 20px rgba(0,0,0,.3)' }}>
          {cotizToast.msg}
        </div>
      )}
    </>
  )
}

const AppONEConCarga: React.FC = () => (
  <Suspense fallback={<CargandoPantalla />}>
    <AppONE />
  </Suspense>
)

export default AppONEConCarga

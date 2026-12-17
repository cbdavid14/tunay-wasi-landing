/**
 * LandingCaficultores.tsx — Landing pública para caficultores peruanos
 * Ruta: #/para-caficultores
 * CTA principal: descarga de la app Android en Play Store.
 * Modelo: TunayWasi es solo la plataforma. El caficultor cultiva, tuesta, muele y despacha.
 * Big domino: calculadora TunayWasi vs acopiador — el número habla solo.
 */
import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { WhatsAppGuia } from './WhatsAppGuia'
import { BetaRegistro } from './BetaRegistro'
import { useLandingCifras } from '../landingCifras'

// Paleta editorial dark-forest — se inyecta en html.cafi-ed-mode
// Siempre dark independientemente del tema global (esta página es siempre oscura)
const CSS_CAFI_GLOBAL = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Montserrat:wght@400;500;600;700;800&family=Bowlby+One+SC&family=JetBrains+Mono:wght@400;500&display=swap');

  html.cafi-ed-mode {
    --tw-bg:           #1f3028;
    --tw-bg-alt:       #182520;
    --tw-card:         #2a3d33;
    --tw-card-hover:   #324739;
    --tw-text:         #f4ece1;
    --tw-text-muted:   #c4b297;
    --tw-text-faint:   #c4b29799;
    --tw-text-inverse: #1f3028;
    --tw-terra:        #c96e4b;
    --tw-terra-h:      #b85a3a;
    --tw-sage:         #8faf8a;
    --tw-border:       #c4b29722;
    --tw-border-dark:  #c4b29755;
    --tw-section-dark: #0f1a14;
    --tw-shadow-sm:    0 4px 12px rgba(0,0,0,0.3);
    --tw-shadow-md:    0 30px 60px -28px rgba(0,0,0,0.65);
  }
`

// ─── Datos ────────────────────────────────────────────────────────────────────

const LO_QUE_GANAS = [
  {
    icono: '💰',
    titulo: 'Tú fijas el precio — nadie más',
    texto: 'Publicas tu café verde, tostado o molido al precio que vale tu trabajo. El negocio ve tu precio y compra. TunayWasi no negocia por ti ni te impone techo. El pago queda asegurado antes de que despaches.',
  },
  {
    icono: '🌐',
    titulo: 'Visibilidad nacional',
    texto: 'Tu perfil con región, altitud, variedad y proceso visible para cafeterías, negocios y consumidores finales en todo el país. Tu origen es el argumento — no solo el precio.',
  },
  {
    icono: '🆓',
    titulo: 'Cero comisión mientras arrancamos',
    texto: 'Cobras el 100% del precio de venta — sin comisión de TunayWasi durante la beta. Esto significa que no te descontamos por intermediación, aunque puedan existir cargos del medio de pago o transferencia. Te avisaremos antes de cualquier cambio.',
  },
  {
    icono: '🏔️',
    titulo: 'Tu origen tiene valor',
    texto: 'Destaca la región, altitud, variedad, proceso y características de tu café. Ayuda a los compradores a entender lo que hace especial cada lote — y a valorar mejor tu café.',
  },
]

const FAQ = [
  {
    p: '¿Cómo cobro? ¿Cuándo me llega el dinero?',
    r: 'Cuando el comprador confirma el pedido, el pago queda retenido en TunayWasi — antes de que despaches. Una vez que el comprador confirma la entrega (o tras 7 días calendario sin reclamo), TunayWasi libera el pago a tu cuenta en máximo 24 horas hábiles. Despachas con garantía: el dinero ya está separado antes de que salga el café.',
  },
  {
    p: '¿Qué pasa si el comprador no paga o devuelve el pedido?',
    r: 'El comprador paga antes de que despaches — los fondos quedan retenidos en TunayWasi. No puedes despachar sin pago confirmado. Si el comprador abre un reclamo después de recibir el pedido, el pago queda bloqueado hasta que TunayWasi resuelva el caso. Si el reclamo no procede, el dinero se libera normalmente a tu cuenta.',
  },
  {
    p: '¿Cuánto stock mínimo necesito para publicar?',
    r: 'Ninguno. Puedes publicar desde 1 kg de café. No hay mínimo de producción ni de stock. Si una vez publicado no puedes completar un pedido, actualizas el stock desde la app y comunicas al comprador.',
  },
  {
    p: '¿Y si no tengo suficiente stock para cubrir el pedido?',
    r: 'Puedes actualizar la disponibilidad de tus lotes desde la aplicación. Si recibes un pedido que no puedes completar, debes comunicarlo oportunamente al comprador para coordinar una solución.',
  },
  {
    p: '¿Tengo que tostar yo o puedo vender verde?',
    r: 'Café verde puedes publicar desde el inicio, solo con DNI. Para publicar café tostado en grano o molido (y venderlo con tu nombre y presentación propia) necesitas RUC propio activo y Registro Sanitario DIGESA para el producto. TunayWasi te guía en los pasos al crear tu primer lote tostado.',
  },
  {
    p: '¿Desde qué región del Perú puedo vender?',
    r: 'Desde cualquier región cafetalera del Perú. Queremos conectar productores de Cajamarca, Junín, San Martín, Amazonas, Cusco, Pasco, Puno y otras zonas productoras con compradores de todo el país.',
  },
]

// ─── Átomos ───────────────────────────────────────────────────────────────────

const Chip: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = 'var(--tw-sage)' }) => (
  <span style={{
    display: 'inline-block', padding: '4px 14px', borderRadius: 20,
    background: `${color}18`, border: `1px solid ${color}44`,
    color, fontSize: 11, fontWeight: 700,
    fontFamily: 'Bowlby One SC, sans-serif',
    letterSpacing: '0.28em', textTransform: 'uppercase',
  }}>
    {children}
  </span>
)

const CTABtn: React.FC<{ onClick: () => void; children: React.ReactNode; secondary?: boolean; fullWidth?: boolean }> = ({ onClick, children, secondary, fullWidth }) => (
  <button onClick={onClick} style={{
    padding: '20px 32px', borderRadius: 999,
    border: secondary ? `1px solid var(--tw-border)` : '1px solid #f4ece122',
    background: secondary ? 'transparent' : `linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)`,
    color: secondary ? 'var(--tw-text-muted)' : '#f4ece1',
    fontSize: 14, fontWeight: 600,
    fontFamily: 'Montserrat, sans-serif',
    cursor: 'pointer', letterSpacing: '0.08em', textTransform: 'uppercase',
    boxShadow: secondary ? 'none' : '0 18px 40px -16px #c96e4baa, inset 0 1px 0 #ffffff33',
    width: fullWidth ? '100%' : undefined,
    transition: 'all .3s ease',
    display: 'inline-flex', alignItems: 'center', gap: 10,
  }}
    onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)' }}
    onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)' }}
  >
    {children}
  </button>
)

const H2: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <h2 style={{
    fontFamily: 'Cormorant Garamond, serif',
    fontSize: 'clamp(28px, 4vw, 46px)',
    fontWeight: 700, color: 'var(--tw-text)',
    margin: '16px 0 0', lineHeight: 1.15,
  }}>
    {children}
  </h2>
)

// ─── Nav ──────────────────────────────────────────────────────────────────────

const Nav: React.FC<{ onRegistrar: () => void }> = ({ onRegistrar }) => {
  const [open, setOpen] = React.useState(false)
  const close = () => setOpen(false)
  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
      background: `${"var(--tw-bg)"}ee`, backdropFilter: 'blur(12px)',
      borderBottom: `1px solid ${"var(--tw-border)"}`,
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '0 24px', height: 64,
      }}>
        <button onClick={() => { navigate('/'); close() }} style={{
          background: 'none', border: 'none', cursor: 'pointer',
          fontFamily: 'Cormorant Garamond, serif',
          fontSize: 22, fontWeight: 700, color: 'var(--tw-text)',
        }}>
          TunayWasi
        </button>

        {/* Desktop links */}
        <div className="cafi-nav-desktop" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button onClick={() => { navigate('/para-compradores') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Soy negocio</button>
          <button onClick={() => { navigate('/') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Ver catálogo</button>
          <button onClick={() => { navigate('/docs') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Docs</button>
          <button onClick={() => { navigate('/soporte') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-sage)', fontWeight: 600 }}>Soporte</button>
          <button onClick={onRegistrar} style={{ padding: '8px 20px', borderRadius: 8, border: 'none', background: 'var(--tw-sage)', color: 'var(--tw-bg)', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
            Quiero acceso beta
          </button>
        </div>

        {/* Hamburger mobile */}
        <button className="cafi-nav-hamburger" onClick={() => setOpen(o => !o)} style={{
          display: 'none', background: 'none', border: 'none', cursor: 'pointer',
          padding: 8, color: 'var(--tw-text)',
        }}>
          {open
            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          }
        </button>
      </div>

      {/* Mobile menu desplegable */}
      {open && (
        <div className="cafi-nav-mobile-menu" style={{
          display: 'none',
          flexDirection: 'column',
          padding: '12px 24px 20px',
          borderTop: `1px solid ${"var(--tw-border)"}`,
          gap: 4,
        }}>
          <button onClick={() => { navigate('/para-compradores'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid ${"var(--tw-border)"}22` }}>Soy negocio</button>
          <button onClick={() => { navigate('/'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid ${"var(--tw-border)"}22` }}>Ver catálogo</button>
          <button onClick={() => { navigate('/docs'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid ${"var(--tw-border)"}22` }}>Docs</button>
          <button onClick={() => { navigate('/soporte'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-sage)', fontWeight: 600, textAlign: 'left', padding: '12px 0', borderBottom: `1px solid ${"var(--tw-border)"}22` }}>Soporte</button>
          <button onClick={() => { onRegistrar(); close() }} style={{ marginTop: 8, padding: '13px', borderRadius: 8, border: 'none', background: 'var(--tw-sage)', color: 'var(--tw-bg)', fontSize: 14, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
            Quiero acceso beta
          </button>
        </div>
      )}

      <style>{`
        @media (max-width: 640px) {
          .cafi-nav-desktop { display: none !important; }
          .cafi-nav-hamburger { display: flex !important; }
          .cafi-nav-mobile-menu { display: flex !important; }
        }
      `}</style>
    </nav>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

const WA_APP_URL = 'https://wa.me/51905933391?text=Quiero%20el%20link%20de%20descarga%20de%20la%20app%20Android'

const BetaModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const [tab, setTab] = React.useState<'email' | 'whatsapp'>('email')
  return (
    <div
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, zIndex: 9999,
        background: 'rgba(0,0,0,0.75)', backdropFilter: 'blur(4px)',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        padding: 20,
      }}
    >
      <div onClick={e => e.stopPropagation()} style={{ width: '100%', maxWidth: 440, position: 'relative' }}>
        {/* Close */}
        <button
          onClick={onClose}
          style={{
            position: 'absolute', top: -12, right: -12, zIndex: 1,
            width: 32, height: 32, borderRadius: '50%',
            border: '1px solid #f4ece133', background: '#1f3028',
            color: '#f4ece1', fontSize: 16, cursor: 'pointer',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >×</button>

        <div style={{
          background: 'linear-gradient(135deg, #1f3028, #2a3d30)',
          borderRadius: 20, padding: '28px 28px 32px',
          border: '1px solid #f4ece115',
        }}>
          <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 600, color: '#f4ece1', margin: '0 0 20px' }}>
            Descarga la app TunayWasi
          </p>

          {/* Tabs */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 24 }}>
            {(['email', 'whatsapp'] as const).map(t => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{
                  flex: 1, padding: '10px 8px', borderRadius: 10,
                  border: `1px solid ${tab === t ? 'var(--tw-sage)' : '#f4ece122'}`,
                  background: tab === t ? 'var(--tw-sage)22' : 'transparent',
                  color: tab === t ? 'var(--tw-sage)' : 'var(--tw-text-faint)',
                  fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700,
                  cursor: 'pointer', letterSpacing: '0.06em', textTransform: 'uppercase',
                  transition: 'all .2s',
                }}
              >
                {t === 'email' ? '✉️ Por correo' : '📲 Por WhatsApp'}
              </button>
            ))}
          </div>

          {/* Panel email */}
          {tab === 'email' && (
            <BetaRegistro
              rolDefecto="caficultor"
              acento="var(--tw-sage)"
              titulo=""
              subtitulo="Te enviamos el link de descarga para Android a tu correo."
              origen="landing-caficultores-modal"
              mostrarRol={false}
              textoBoton="📲 Enviarme el link de descarga"
            />
          )}

          {/* Panel WhatsApp */}
          {tab === 'whatsapp' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-faint)', margin: 0, lineHeight: 1.6 }}>
                Escríbenos por WhatsApp y te enviamos el link de descarga al instante — sin correo.
              </p>
              <a
                href={WA_APP_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onClose}
                style={{
                  display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                  padding: '16px 20px', borderRadius: 999,
                  background: 'linear-gradient(135deg, #25d366, #1da851)',
                  color: '#fff', fontSize: 14, fontWeight: 700,
                  fontFamily: 'Montserrat, sans-serif', letterSpacing: '0.06em',
                  textDecoration: 'none', textTransform: 'uppercase',
                  boxShadow: '0 12px 32px -10px #25d36666',
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/></svg>
                Pedir link por WhatsApp
              </a>
              <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--tw-text-faint)', margin: 0, textAlign: 'center' }}>
                Requiere Android 8.0+ · Gratis
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const Hero: React.FC = () => {
  const [showModal, setShowModal] = React.useState(false)
  return (
  <section style={{
    position: 'relative',
    minHeight: '80vh',
    overflow: 'hidden',
    paddingTop: 64,
  }}>
    <div style={{
      position: 'absolute', inset: 0,
      background: 'url(https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1400&q=80) center/cover no-repeat',
      filter: 'brightness(0.2)',
    }} />
    <div style={{
      position: 'absolute', inset: 0,
      background: `linear-gradient(135deg, var(--tw-bg) 0%, #0f1a1488 60%, transparent 100%)`,
    }} />
    <div style={{
      position: 'absolute', top: '-15%', right: '-10%',
      width: 760, height: 760, borderRadius: '50%',
      background: 'radial-gradient(circle, #c96e4b44 0%, #c96e4b00 65%)',
      filter: 'blur(40px)', pointerEvents: 'none',
    }} />
    <div style={{
      position: 'absolute', bottom: '-30%', left: '-10%',
      width: 620, height: 620, borderRadius: '50%',
      background: 'radial-gradient(circle, #8faf8a44 0%, #8faf8a00 65%)',
      filter: 'blur(40px)', pointerEvents: 'none',
    }} />
    <div style={{
      position: 'absolute', inset: 0, opacity: 0.08,
      backgroundImage: 'radial-gradient(#c4b29766 1px, transparent 1px)',
      backgroundSize: '28px 28px', pointerEvents: 'none',
    }} />

    <div className="cafi-hero-grid" style={{
      position: 'relative', zIndex: 1,
      boxSizing: 'border-box',
      width: '100%',
      maxWidth: 1140,
      margin: '0 auto',
      padding: '80px 48px',
      display: 'grid',
      gridTemplateColumns: '1fr 360px',
      gap: 64,
      alignItems: 'center',
      minHeight: 'calc(80vh - 64px)',
    }}>
      {/* Columna izquierda — propuesta de valor */}
      <div style={{ maxWidth: 600 }}>
        <Chip>Para caficultores peruanos</Chip>

        <h1 style={{
          fontFamily: 'Cormorant Garamond, serif',
          fontSize: 'clamp(40px, 6.5vw, 92px)',
          fontWeight: 700, color: 'var(--tw-text)',
          margin: '20px 0 18px', lineHeight: 0.98,
          letterSpacing: '-0.015em',
        }}>
          Tu café llega al comprador<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>como lo produces</span>{' '}
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>en tu finca.</span>
        </h1>

        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 400,
          fontSize: 17, lineHeight: 1.65,
          color: 'var(--tw-text-muted)', maxWidth: 520, margin: '0 0 36px',
        }}>
          Verde para tostadurías. Tostado o molido para cafeterías y hogares.
          Publica en TunayWasi, fija tu precio — el comprador paga antes de que despaches.
        </p>

        {/* CTAs */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, alignItems: 'flex-start' }}>
          {/* Primario */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <CTABtn onClick={() => navigate('/login')}>
              🌱 Quiero vender mi café
            </CTABtn>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--tw-sage)', paddingLeft: 4 }}>
              Acceso gratuito a la beta
            </span>
          </div>

          {/* Secundario — app Android → popup beta */}
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: 6 }}>
            <CTABtn onClick={() => setShowModal(true)} secondary>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style={{ flexShrink: 0 }}><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
              Descargar app Android
            </CTABtn>
            <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--tw-text-faint)', paddingLeft: 4 }}>
              Disponible en Google Play
            </span>
          </div>

        </div>

        <p style={{
          marginTop: 16,
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)',
        }}>
          Sin comisión · El comprador paga primero · Sin mínimo de stock
        </p>

      </div>

      {/* Columna derecha — formulario regalo */}
      <div className="cafi-hero-card" style={{ boxShadow: '0 16px 64px rgba(0,0,0,0.7)' }}>
        <WhatsAppGuia />
      </div>
    </div>

    {/* Formulario mobile */}
    <div id="beta-form" className="cafi-form-mobile" style={{
      position: 'relative', zIndex: 1,
      padding: '0 20px 48px',
      maxWidth: 480, margin: '0 auto',
    }}>
      <WhatsAppGuia />
    </div>

    <style>{`
      @media (min-width: 721px) {
        .cafi-form-mobile { display: none !important; }
      }
      @media (max-width: 720px) {
        .cafi-hero-card { display: none !important; }
        .cafi-hero-grid {
          grid-template-columns: 1fr !important;
          padding: 48px 20px 24px !important;
          min-height: auto !important;
        }
      }
    `}</style>

    {showModal && <BetaModal onClose={() => setShowModal(false)} />}
  </section>
  )
}


// ─── Lo que ganas ─────────────────────────────────────────────────────────────

const SeccionBeneficios: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 72 }}>
        <Chip>Lo que ganas</Chip>
        <H2>Marketplace café productor Perú:<br />una plataforma que trabaja para ti</H2>
      </div>
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 28,
      }}>
        {LO_QUE_GANAS.map((b, i) => (
          <div key={b.titulo} style={{
            background: 'linear-gradient(180deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
            border: `1px solid var(--tw-border)`,
            borderRadius: 22, padding: 32,
            position: 'relative', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }}
            className="cafi-landing-card"
          >
            <div style={{
              position: 'absolute', top: 20, right: 24,
              fontFamily: 'Cormorant Garamond, serif', fontWeight: 700,
              fontSize: 48, fontStyle: 'italic',
              color: 'var(--tw-terra)', opacity: 0.3, lineHeight: 1,
            }}>0{i + 1}</div>
            <div style={{ fontSize: 30, marginBottom: 20 }}>{b.icono}</div>
            <h3 style={{
              fontFamily: 'Cormorant Garamond, serif', fontWeight: 600,
              fontSize: 26, lineHeight: 1.1, margin: 0, color: 'var(--tw-text)',
              letterSpacing: '-0.005em',
            }}>
              {b.titulo}
            </h3>
            <p style={{
              fontFamily: 'Montserrat, sans-serif', fontSize: 14,
              color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: '14px 0 0',
            }}>
              {b.texto}
            </p>
          </div>
        ))}
      </div>
    </div>
    <style>{`
      .cafi-landing-card:hover { transform: translateY(-6px); border-color: var(--tw-border-dark) !important; box-shadow: var(--tw-shadow-md); }
    `}</style>
  </section>
)

// ─── Testimonios ──────────────────────────────────────────────────────────────

const TESTIMONIOS = [
  {
    texto: 'Siempre vendía pergamino al acopiador y esperaba que me pagara. Con TunayWasi, el dinero ya estaba apartado antes de despachar. Es otra cosa.',
    nombre: 'Aydee Rojas Saldívar',
    region: 'Finca Vista Hermosa · Jaén, Cajamarca',
    foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1778767831/aydeFinca_rm5arr.jpg',
    detalle: 'Caturra · Geisha · 1500 msnm',
    real: true,
  },
  {
    texto: 'El lote Las Travesuras de Milán sacó 88 puntos y la compró HELEN COFFEE. Este café merece llegar directamente al que lo va a apreciar.',
    nombre: 'Darlyn John Sánchez Hilario',
    region: 'Finca Bello Horizonte · Shoribamba, Oxapampa, Pasco',
    foto: 'https://res.cloudinary.com/dtc9meqbc/image/upload/v1796967194/nsvpy2bcmkcrzoulk4z6.png',
    detalle: 'Geisha Honey · 88 SCA · Vendida a HELEN COFFEE',
    real: true,
  },
  {
    texto: 'Somos la tercera generación. La abuela María fue quien introdujo el café — tostaba en ollas y sartenes. Con mi hija recorrimos el mundo buscando café. Mi padre dejó su trabajo, y yo volví porque algo me llamaba.',
    nombre: 'Jose Antonio Rever Cruz',
    region: 'Finca Don Pancho · Chanchamayo, Junín',
    foto: null,
    detalle: 'Geisha Lavado · 1800 msnm · 3ra generación',
    real: true,
  },
]

const SeccionTestimonios: React.FC = () => (
  <section style={{ background: 'var(--tw-section-dark)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 48 }}>
        <Chip color="var(--tw-sage)">Caficultores en la beta</Chip>
        <H2>Lo que dicen quienes<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>ya publican en TunayWasi.</span>
        </H2>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 24,
      }}>
        {TESTIMONIOS.map((t, i) => (
          <div key={i} style={{
            background: t.real
              ? 'linear-gradient(160deg, var(--tw-card) 0%, #1f3028 100%)'
              : 'transparent',
            border: `1px solid ${t.real ? 'var(--tw-border-dark)' : 'var(--tw-border)'}`,
            borderRadius: 20,
            padding: '32px 28px',
            position: 'relative',
            opacity: t.real ? 1 : 0.45,
          }}>
            {t.real ? (
              <>
                <div style={{
                  fontFamily: 'Cormorant Garamond, serif',
                  fontSize: 64, lineHeight: 0.6,
                  color: 'var(--tw-terra)', marginBottom: 20,
                  userSelect: 'none',
                }}>"</div>
                <p style={{
                  fontFamily: 'Cormorant Garamond, serif',
                  fontSize: 20, fontStyle: 'italic',
                  color: 'var(--tw-text)', lineHeight: 1.55,
                  margin: '0 0 24px',
                }}>
                  {t.texto}
                </p>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {t.foto ? (
                    <img src={t.foto} alt={t.nombre!} style={{
                      width: 44, height: 44, borderRadius: '50%',
                      objectFit: 'cover', flexShrink: 0,
                      border: '2px solid var(--tw-terra)',
                    }} />
                  ) : (
                    <div style={{
                      width: 44, height: 44, borderRadius: '50%',
                      background: 'var(--tw-terra)', display: 'flex',
                      alignItems: 'center', justifyContent: 'center',
                      fontFamily: 'Cormorant Garamond, serif',
                      fontSize: 18, fontWeight: 700, color: '#fff',
                      flexShrink: 0,
                    }}>{t.nombre!.charAt(0)}</div>
                  )}
                  <div>
                    <p style={{
                      fontFamily: 'Montserrat, sans-serif', fontSize: 13,
                      fontWeight: 600, color: 'var(--tw-text)', margin: 0,
                    }}>{t.nombre}</p>
                    <p style={{
                      fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
                      letterSpacing: '0.1em', textTransform: 'uppercase',
                      color: 'var(--tw-sage)', margin: '3px 0 0',
                    }}>{t.region}</p>
                    {t.detalle && (
                      <p style={{
                        fontFamily: 'JetBrains Mono, monospace', fontSize: 9,
                        letterSpacing: '0.08em', textTransform: 'uppercase',
                        color: 'var(--tw-text-faint)', margin: '2px 0 0',
                      }}>{t.detalle}</p>
                    )}
                  </div>
                </div>
              </>
            ) : (
              <div style={{ padding: '8px 0' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
                  <div style={{
                    width: 44, height: 44, borderRadius: '50%',
                    background: 'var(--tw-sage)22', border: '1px dashed var(--tw-sage)44',
                    display: 'flex', alignItems: 'center', justifyContent: 'center',
                    fontFamily: 'Cormorant Garamond, serif',
                    fontSize: 18, color: 'var(--tw-sage)', flexShrink: 0,
                  }}>☕</div>
                  <div>
                    <p style={{
                      fontFamily: 'Montserrat, sans-serif', fontSize: 13,
                      fontWeight: 600, color: 'var(--tw-text)', margin: 0,
                    }}>{t.nombre}</p>
                    <p style={{
                      fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
                      letterSpacing: '0.1em', textTransform: 'uppercase',
                      color: 'var(--tw-text-muted)', margin: '3px 0 0',
                    }}>{t.region}</p>
                  </div>
                </div>
                <p style={{
                  fontFamily: 'JetBrains Mono, monospace', fontSize: 9,
                  letterSpacing: '0.12em', textTransform: 'uppercase',
                  color: 'var(--tw-text-faint)', margin: '0 0 4px',
                }}>{t.detalle}</p>
                <p style={{
                  fontFamily: 'Montserrat, sans-serif', fontSize: 12,
                  color: 'var(--tw-text-muted)', margin: 0, fontStyle: 'italic',
                }}>Su café llegará pronto al catálogo.</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  </section>
)

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const SeccionFAQ: React.FC = () => {
  const [abierto, setAbierto] = useState<number | null>(null)
  return (
    <section style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <Chip>Preguntas frecuentes</Chip>
          <H2>Vende con transparencia.<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>Sin comisión durante la beta.</span></H2>
        </div>
        <div style={{ maxWidth: 700, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FAQ.map((f, i) => (
            <div key={i} style={{
              borderBottom: '1px solid var(--tw-border)',
              marginBottom: 4,
            }}>
              <button onClick={() => setAbierto(abierto === i ? null : i)} style={{
                width: '100%', padding: '18px 0',
                background: 'transparent', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                cursor: 'pointer', gap: 16, textAlign: 'left',
              }}>
                <span style={{
                  fontFamily: 'Georgia, serif',
                  fontSize: 16, fontWeight: 600,
                  color: 'var(--tw-text-muted)',
                }}>
                  {f.p}
                </span>
                <span style={{
                  fontSize: 20, color: 'var(--tw-text-muted)', opacity: 0.6,
                  flexShrink: 0, display: 'inline-block',
                  transform: abierto === i ? 'rotate(45deg)' : 'rotate(0deg)',
                  transition: 'transform .35s cubic-bezier(.2,.7,.2,1)',
                }}>+</span>
              </button>
              <div style={{
                maxHeight: abierto === i ? 500 : 0,
                overflow: 'hidden',
                transition: 'max-height .45s cubic-bezier(.2,.7,.2,1)',
              }}>
                <div style={{ paddingBottom: 18 }}>
                  <p style={{
                    fontFamily: 'Montserrat, sans-serif',
                    fontSize: 15, lineHeight: 1.8,
                    color: 'var(--tw-text-muted)',
                    margin: 0,
                  }}>
                    {f.r}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── Sección instalación y funcionalidades ───────────────────────────────────

const INSTALACION_PASOS = [
  {
    n: '1',
    titulo: 'Regístrate',
    subtitulo: 'Web o Android · número o correo',
    texto: 'Entra a TunayWasi desde tu celular o computadora. Crea tu cuenta con tu número de celular o correo — sin contraseña difícil. Selecciona el rol "Caficultor" para empezar.',
    color: '#c96e4b',
  },
  {
    n: '2',
    titulo: 'Completa tu perfil',
    subtitulo: 'Finca · DNI o RUC · validación',
    texto: 'Agrega región, altitud, foto de tu finca y tu información tributaria (DNI, RUC propio o cooperativa). La revisión tarda normalmente 2–3 días hábiles — te avisamos por WhatsApp cuando tu cuenta esté lista.',
    color: '#c96e4b',
  },
  {
    n: '3',
    titulo: 'Publica en borrador',
    subtitulo: 'Mientras validan · sin esperar',
    texto: 'No tienes que esperar a que validen tu cuenta para preparar tus lotes. Sube fotos, elige proceso, tipo, stock y precio. Tus publicaciones quedan en borrador — listas para activarse.',
    color: '#c96e4b',
  },
  {
    n: '4',
    titulo: 'Validado → catálogo',
    subtitulo: 'Revisión · publicación',
    texto: 'Una vez validada tu cuenta, tus borradores pasan a revisión. Cuando los aprobamos, tu lote queda visible en el catálogo para cafeterías, negocios y consumidores de todo el Perú.',
    color: '#8faf8a',
  },
  {
    n: '5',
    titulo: 'Recibe pedidos y cobra',
    subtitulo: 'Pago gestionado · courier',
    texto: 'Cuando un negocio compra, recibes una notificación. Confirma el pedido, coordina el despacho por el chat y sube el código de seguimiento. TunayWasi te acompaña durante la entrega y el pago.',
    color: '#8faf8a',
  },
]

const FUNCIONALIDADES_CAFICULTOR = [
  { icono: '🌿', titulo: 'Perfil de finca público', texto: 'Foto, región, altitud, variedades y proceso visible para todos los negocios en el catálogo.' },
  { icono: '📦', titulo: 'Gestión de productos', texto: 'Publica y edita tus lotes con galería de 4-5 fotos, tipo de molienda, stock y precio — todo desde el celular.' },
  { icono: '🔔', titulo: 'Notificaciones de pedido', texto: 'Badge en la navegación y alerta cuando un negocio hace un nuevo pedido.' },
  { icono: '💳', titulo: 'Pagos gestionados', texto: 'El comprador realiza el pago mediante la plataforma. Te notificamos el estado de la operación y el proceso para recibir tu dinero.' },
  { icono: '💬', titulo: 'Chat por pedido', texto: 'Cada pedido tiene su propio hilo de chat en tiempo real con el negocio. Sin WhatsApp separado.' },
  { icono: '⭐', titulo: 'Calificaciones verificadas', texto: 'Los negocios te califican al recibir su pedido. Tu reputación se construye con cada entrega.' },
]

const SeccionInstalacion: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 72 }}>
        <Chip color={'var(--tw-terra)'}>Cómo funciona</Chip>
        <h2 style={{
          fontFamily: 'Cormorant Garamond, serif',
          fontSize: 'clamp(40px, 5.5vw, 80px)',
          fontWeight: 700, color: 'var(--tw-text)',
          margin: '20px 0 0', lineHeight: 1.0, letterSpacing: '-0.01em',
        }}>
          Cinco pasos.<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Tú y el comprador.</span>
        </h2>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 15,
          color: 'var(--tw-text-muted)', lineHeight: 1.7,
          maxWidth: 520, margin: '20px auto 0',
        }}>
          Desde la descarga hasta tu primer pedido —
          sin intermediarios comerciales.
        </p>
      </div>

      <div className="cafi-pasos-row" style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: 0,
        overflowX: 'auto',
        paddingBottom: 8,
      }}>
        {INSTALACION_PASOS.map((paso, i) => (
          <div key={paso.n} style={{ display: 'flex', alignItems: 'flex-start', gap: 0, flexShrink: 0 }}>
            <div style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center',
              width: 180, textAlign: 'center', padding: '0 4px',
            }}>
              <div style={{
                width: 130, height: 130, borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
                border: `1px dashed ${paso.color}66`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                position: 'relative', marginBottom: 24, flexShrink: 0,
              }}>
                {i < INSTALACION_PASOS.length - 1 && (
                  <div style={{
                    position: 'absolute', right: -6, top: '50%',
                    transform: 'translateY(-50%)',
                    width: 10, height: 10, borderRadius: '50%',
                    background: paso.color,
                  }} />
                )}
                <span style={{
                  fontFamily: 'Cormorant Garamond, serif',
                  fontSize: 52, fontWeight: 400, fontStyle: 'italic',
                  color: paso.color, lineHeight: 1,
                }}>
                  0{i + 1}
                </span>
              </div>
              <h3 style={{
                fontFamily: 'Cormorant Garamond, serif',
                fontSize: 22, fontWeight: 700, color: 'var(--tw-text)',
                margin: '0 0 4px', lineHeight: 1.1, letterSpacing: '-0.01em',
              }}>
                {paso.titulo}
              </h3>
              <p style={{
                fontFamily: 'Cormorant Garamond, serif', fontSize: 14,
                fontStyle: 'italic', color: 'var(--tw-terra)',
                margin: '0 0 10px', lineHeight: 1.3,
              }}>
                {paso.subtitulo}
              </p>
              <p style={{
                fontFamily: 'Montserrat, sans-serif', fontSize: 12,
                color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: 0,
              }}>
                {paso.texto}
              </p>
            </div>
            {i < INSTALACION_PASOS.length - 1 && (
              <div style={{
                width: 56, flexShrink: 0,
                borderTop: `1px dashed ${paso.color}44`,
                marginTop: 65,
                alignSelf: 'flex-start',
              }} />
            )}
          </div>
        ))}
      </div>

      <div style={{ height: 60 }} />
    </div>
    <style>{`
      @media (max-width: 900px) {
        .cafi-pasos-row { justify-content: flex-start !important; }
      }
    `}</style>
  </section>
)

const SeccionFuncionalidades: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* Funcionalidades */}
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <Chip>Qué puedes hacer</Chip>
        <H2>De tu finca al comprador.<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>Tú decides cómo vender.</span></H2>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: 28,
      }}>
        {FUNCIONALIDADES_CAFICULTOR.map(f => (
          <div key={f.titulo} style={{
            background: 'linear-gradient(180deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
            border: `1px solid var(--tw-border)`,
            borderRadius: 22, padding: 32,
            position: 'relative', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }}
            className="cafi-landing-card"
          >
            <div style={{ fontSize: 28, marginBottom: 16 }}>{f.icono}</div>
            <h3 style={{
              fontFamily: 'Cormorant Garamond, serif', fontSize: 24,
              fontWeight: 600, color: 'var(--tw-text)', marginBottom: 10,
              letterSpacing: '-0.005em', lineHeight: 1.1,
            }}>
              {f.titulo}
            </h3>
            <p style={{
              fontFamily: 'Montserrat, sans-serif', fontSize: 13,
              color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: 0,
            }}>
              {f.texto}
            </p>
          </div>
        ))}
      </div>
    </div>
  </section>
)



const SeccionSocialProof: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '32px 36px', borderBottom: '1px solid var(--tw-border)' }}>
    <div style={{
      maxWidth: 900, margin: '0 auto',
      display: 'flex', gap: 48, justifyContent: 'center',
      flexWrap: 'wrap', alignItems: 'center',
    }}>
      {[
        { n: '5', label: 'caficultores en la beta' },
        { n: 'Cajamarca · Junín · Amazonas · Cusco', label: 'regiones productoras' },
        { n: 'S/16 → S/54+', label: 'JNC vs TunayWasi por kg' },
      ].map(({ n, label }) => (
        <div key={label} style={{ textAlign: 'center' }}>
          <p style={{
            fontFamily: label === 'regiones productoras' ? 'Montserrat, sans-serif' : 'Cormorant Garamond, serif',
            fontSize: label === 'regiones productoras' ? 'clamp(10px, 1.5vw, 13px)' : 'clamp(32px, 4vw, 48px)',
            fontWeight: 700, color: 'var(--tw-sage)', margin: 0, lineHeight: 1.3,
            letterSpacing: label === 'regiones productoras' ? '0.04em' : undefined,
          }}>{n}</p>
          <p style={{
            fontFamily: 'Montserrat, sans-serif', fontSize: 11,
            letterSpacing: '0.12em', textTransform: 'uppercase',
            color: 'var(--tw-text-faint)', margin: '6px 0 0',
          }}>{label}</p>
        </div>
      ))}
    </div>
  </section>
)

const SeccionDolor: React.FC = () => (
  <section style={{ background: 'var(--tw-section-dark)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
      <Chip color="var(--tw-terra)">Por qué existe TunayWasi</Chip>
      <h2 style={{
        fontFamily: 'Cormorant Garamond, serif',
        fontSize: 'clamp(32px, 4.5vw, 60px)',
        fontWeight: 700, color: 'var(--tw-text)',
        margin: '20px 0 0', lineHeight: 1.08, letterSpacing: '-0.01em',
      }}>
        Cajamarca, Junín, San Martín.<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>
          Regiones que producen café que vale S/80 el kilo en Lima.
        </span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.75,
        maxWidth: 580, margin: '28px auto 0',
      }}>
        El promedio de acopio en Perú en 2026 fue <strong style={{ color: 'var(--tw-terra)' }}>S/16/kg</strong> según la Junta Nacional del Café.<br />
        Una caficultora de Jaén vendió Caturra Honey en TunayWasi a <strong style={{ color: 'var(--tw-sage)' }}>S/54/kg</strong>.
      </p>
      <p style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 20,
        fontStyle: 'italic', color: 'var(--tw-sage)',
        margin: '24px auto 0', maxWidth: 540, lineHeight: 1.5,
      }}>
        "Cada kilo que vendiste a precio de acopiador ya no vuelve.<br />
        Los siguientes, dependen de ti."
      </p>
    </div>
  </section>
)

const SeccionCTA: React.FC = () => {
  // Cupos reales del job de pedidos; sin ellos no se muestra ningún número
  const cifras = useLandingCifras()
  return (
  <section style={{
    background: 'var(--tw-bg)',
    padding: '100px 36px', textAlign: 'center',
    position: 'relative', overflow: 'hidden',
  }}>
    <div style={{
      position: 'absolute', top: '-30%', left: '50%', transform: 'translateX(-50%)',
      width: 900, height: 900, borderRadius: '50%',
      background: 'radial-gradient(circle, #c96e4b22 0%, #c96e4b00 60%)',
      filter: 'blur(40px)', pointerEvents: 'none',
    }} />
    <div style={{ position: 'relative', maxWidth: 880, margin: '0 auto' }}>
      <h2 style={{
        fontFamily: 'Cormorant Garamond, serif',
        fontSize: 'clamp(36px, 5.5vw, 68px)',
        fontWeight: 700, color: 'var(--tw-text)',
        margin: 0, lineHeight: 1.0, letterSpacing: '-0.01em',
      }}>
        Tu finca. Tu precio.<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Tu comprador.</span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.65,
        maxWidth: 580, margin: '28px auto 0',
      }}>
        Súmate a la beta. Publica tu primer lote y conecta con compradores de todo el Perú — sin acopiador en el medio.
      </p>
      <button onClick={() => navigate('/login')} style={{
        marginTop: 40, display: 'inline-flex', alignItems: 'center', gap: 12,
        fontFamily: 'Montserrat, sans-serif', fontWeight: 600, fontSize: 14,
        letterSpacing: '0.08em', textTransform: 'uppercase',
        color: '#f4ece1',
        background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)',
        padding: '22px 36px', borderRadius: 999, border: '1px solid #f4ece122',
        textDecoration: 'none', cursor: 'pointer',
        boxShadow: '0 18px 40px -16px #c96e4baa, inset 0 1px 0 #ffffff33',
        transition: 'all .3s ease',
      }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)' }}
      >
        🌱 Registrar mi Finca Ahora →
      </button>

      <div style={{
        marginTop: 28,
        display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: 8,
      }}>
        <div style={{
          background: 'var(--tw-card)', border: '1px solid var(--tw-border-dark)',
          borderRadius: 12, padding: '10px 20px',
          display: 'flex', alignItems: 'center', gap: 10,
        }}>
          <div style={{ display: 'flex', gap: 3 }}>
            {Array.from({ length: cifras?.cuposBeta ?? 50 }).map((_, i) => (
              <div key={i} style={{
                width: 6, height: 6, borderRadius: '50%',
                background: cifras && i < cifras.cuposTomadosCaficultores ? 'var(--tw-terra)' : 'var(--tw-border)',
              }} />
            ))}
          </div>
        </div>
        <p style={{
          fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
          letterSpacing: '0.14em', textTransform: 'uppercase',
          color: 'var(--tw-text-muted)', margin: 0,
        }}>
          {cifras
            ? `${cifras.cuposTomadosCaficultores} de ${cifras.cuposBeta} cupos tomados · quedan ${cifras.cuposBeta - cifras.cuposTomadosCaficultores}`
            : 'Beta abierta · cupos limitados'}
        </p>
      </div>
      <p style={{
        marginTop: 16, fontFamily: 'JetBrains Mono, monospace',
        fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase',
        color: 'var(--tw-text-faint)',
      }}>
        Gratis · Sin comisión · Campaña 2026–2027
      </p>
    </div>
  </section>
  )
}

// ─── Componente principal ─────────────────────────────────────────────────────

const LandingCaficultores: React.FC = () => {
  useEffect(() => {
    const styleId = 'cafi-ed-global-style'
    document.documentElement.classList.add('cafi-ed-mode')
    if (!document.getElementById(styleId)) {
      const el = document.createElement('style')
      el.id = styleId
      el.textContent = CSS_CAFI_GLOBAL
      document.head.appendChild(el)
    }
    return () => {
      document.documentElement.classList.remove('cafi-ed-mode')
      document.getElementById(styleId)?.remove()
    }
  }, [])

  function irAFormulario() {
    const el = document.getElementById('beta-form')
    if (!el) { navigate('/para-caficultores'); return }
    const esMovil = window.matchMedia('(max-width: 720px)').matches
    if (esMovil) {
      el.style.display = 'block'
      el.style.marginTop = '24px'
    }
    el.scrollIntoView({ behavior: 'smooth', block: 'center' })
    setTimeout(() => el.querySelector('input')?.focus(), 400)
  }

  return (
    <div style={{ background: 'var(--tw-bg)', minHeight: '100vh' }}>
      <style>{CSS_CAFI_GLOBAL}</style>
      <Nav onRegistrar={irAFormulario} />
      <Hero />
      <SeccionSocialProof />
      <SeccionDolor />
      <SeccionInstalacion />
      <SeccionFuncionalidades />
      <SeccionBeneficios />
      <SeccionTestimonios />
      <SeccionFAQ />
      <SeccionCTA />
    </div>
  )
}

export default LandingCaficultores

/**
 * LandingCaficultores.tsx — Landing pública para caficultores peruanos
 * Ruta: #/para-caficultores
 * CTA principal: descarga de la app Android en Play Store.
 * Modelo: TunayWasi es solo la plataforma. El caficultor cultiva, tuesta, muele y despacha.
 * Big domino: calculadora TunayWasi vs acopiador — el número habla solo.
 */
import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { BetaRegistro } from './BetaRegistro'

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
    texto: 'Publicas tu café verde o tostado a S/ 25, S/ 55 o S/ 90/kg según su calidad. Lo que tú decides. El negocio ve tu precio y compra. TunayWasi no negocia por ti ni te impone techo.',
  },
  {
    icono: '🌐',
    titulo: 'Visibilidad nacional',
    texto: 'Tu perfil con región, altitud, variedad y proceso visible para cafeterías y negocios en todo el país. Tu origen es el argumento — no solo el precio.',
  },
  {
    icono: '🆓',
    titulo: 'Cero comisión mientras arrancamos',
    texto: 'Publicas, vendes y cobras el 100%. TunayWasi no se lleva nada mientras construimos la red de caficultores. Te avisaremos antes de cualquier cambio.',
  },
]

const FAQ = [
  {
    p: '¿Cómo cobro? ¿Cuándo me llega el dinero?',
    r: 'El negocio paga a TunayWasi al confirmar el pedido. TunayWasi retiene el dinero en custodia y lo libera a tu cuenta cuando el negocio confirma que recibió el café — o automáticamente a los 7 días si no hay reclamo.',
  },
  {
    p: '¿Qué pasa si el comprador no paga o devuelve el pedido?',
    r: 'No despachas sin pago confirmado. TunayWasi verifica que el pago llegó antes de avisarte que prepares el pedido. Si hay un reclamo legítimo de entrega, TunayWasi media entre las partes antes de liberar el dinero. Si el café cumple con lo publicado (peso, variedad y estado), el comprador no puede devolverlo por capricho; solo proceden reclamos por daños en el envío o producto distinto al acordado.',
  },
  {
    p: '¿Y si no tengo suficiente stock para cubrir el pedido?',
    r: 'El sistema no permite que un negocio compre más kilos de los que tienes publicados — el stock actúa como tope automático. Tú controlas los kg disponibles en tu perfil. Cuando un negocio compra, el stock se descuenta automáticamente. Si estás por quedarte sin lote, actualizas tu número y el catálogo se ajusta al instante.',
  },
  {
    p: '¿Tengo que tostar yo o puedo vender verde?',
    r: 'Puedes publicar café verde (sin tostar), tostado en grano o tostado y molido. Los tres tipos son bienvenidos. El café verde solo puede comprarlo un comprador empresa B2B registrado y aprobado; los tostados también los pueden adquirir consumidores finales. No necesitas certificación de proceso para publicar.',
  },
  {
    p: '¿Desde qué región del Perú puedo vender?',
    r: 'TunayWasi está abierto a caficultores de todas las regiones cafetaleras del Perú: Cajamarca (Jaén, San Ignacio, La Coipa), Junín (Chanchamayo, Satipo), Pasco (Villa Rica, Oxapampa), Cusco (La Convención), San Martín (Lamas, El Dorado), Puno (Sandia), Amazonas, Ucayali y más. Si produces café de especialidad en Perú, tienes lugar aquí.',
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

const Hero: React.FC<{ onRegistrar: () => void }> = ({ onRegistrar }) => {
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
          Vende tu <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>café</span>
          {' '}directamente<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>a negocios en Perú.</span>
        </h1>

        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 400,
          fontSize: 17, lineHeight: 1.65,
          color: 'var(--tw-text-muted)', maxWidth: 520, margin: '0 0 36px',
        }}>
          Publica tu lote — verde, tostado o molido — y conecta directamente
          con cafeterías y negocios. <strong style={{ color: 'var(--tw-text)' }}>Tú fijas el precio</strong>.
          Cuando el comprador confirma la entrega, el pago llega a tu cuenta.
        </p>

        {/* CTA principal */}
        <CTABtn onClick={onRegistrar}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
          Quiero acceso beta
        </CTABtn>

      </div>

      {/* Columna derecha — formulario beta */}
      <div className="cafi-hero-card" style={{ boxShadow: '0 16px 64px rgba(0,0,0,0.7)' }}>
        <BetaRegistro
          rolDefecto="caficultor"
          acento={'var(--tw-sage)'}
          titulo="Recibe el link de descarga"
          subtitulo="Regístrate y te enviamos el link directo a tu correo."
          origen="landing-caficultores"
        />
      </div>
    </div>

    {/* Formulario beta mobile */}
    <div id="beta-form" className="cafi-form-mobile" style={{
      position: 'relative', zIndex: 1,
      padding: '0 20px 48px',
      maxWidth: 480, margin: '0 auto',
    }}>
      <BetaRegistro
        rolDefecto="caficultor"
        acento={'var(--tw-sage)'}
        titulo="Recibe el link de descarga"
        subtitulo="Regístrate y te enviamos el link directo a tu correo."
        origen="landing-caficultores-mobile"
      />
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

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const SeccionFAQ: React.FC = () => {
  const [abierto, setAbierto] = useState<number | null>(null)
  return (
    <section style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <Chip>Preguntas frecuentes</Chip>
          <H2>Pagos seguros con escrow —<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>sin comisión en fase beta</span></H2>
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
    titulo: 'Descarga la app',
    subtitulo: 'Android · 1 minuto',
    texto: 'Abre Google Play Store en tu celular Android y busca "TunayWasi" o toca el botón de descarga. La instalación toma menos de 1 minuto.',
    color: '#c96e4b',
  },
  {
    n: '2',
    titulo: 'Crea tu cuenta',
    subtitulo: 'Google o correo',
    texto: 'Selecciona el rol "Caficultor", completa tu perfil con región, altitud y una foto de tu finca. Elige tu modalidad tributaria: persona natural con DNI, RUC propio o cooperativa.',
    color: '#c96e4b',
  },
  {
    n: '3',
    titulo: 'Publica tu primer lote',
    subtitulo: '4-5 fotos · precio tuyo',
    texto: 'Sube fotos reales, elige proceso (lavado, natural, honey o anaeróbico), tipo, stock en kg y el precio que tú decides. Tu lote queda visible en el catálogo de inmediato.',
    color: '#c96e4b',
  },
  {
    n: '4',
    titulo: 'Recibe pedidos',
    subtitulo: 'Pago en custodia',
    texto: 'Cuando un negocio compra, recibes una notificación. TunayWasi retiene el pago en custodia. Confirma el pedido y coordina el despacho con el comprador por el chat.',
    color: '#8faf8a',
  },
  {
    n: '5',
    titulo: 'Despacha y cobra',
    subtitulo: 'Tracking + liberación',
    texto: 'Despacha por tu agencia courier (Olva, Shalom, etc.) y sube el código de seguimiento al chat. El dinero se libera cuando el negocio confirma la entrega o pasan 7 días.',
    color: '#8faf8a',
  },
]

const FUNCIONALIDADES_CAFICULTOR = [
  { icono: '🌿', titulo: 'Perfil de finca público', texto: 'Foto, región, altitud, variedades y proceso visible para todos los negocios en el catálogo.' },
  { icono: '📦', titulo: 'Gestión de productos', texto: 'Publica y edita tus lotes con galería de 4-5 fotos, tipo de molienda, stock y precio — todo desde el celular.' },
  { icono: '🔔', titulo: 'Notificaciones de pedido', texto: 'Badge en la navegación y alerta cuando un negocio hace un nuevo pedido.' },
  { icono: '💳', titulo: 'Pagos en custodia', texto: 'El negocio paga a TunayWasi al confirmar el pedido. El dinero se libera a tu cuenta cuando el negocio confirma la entrega o pasan 7 días.' },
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
          Publica tu primer lote en 10 minutos. Desde la descarga hasta recibir
          tu primer pago — sin intermediarios, sin comisiones ocultas.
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

const SeccionFuncionalidades: React.FC<{ onDescargar: () => void }> = ({ onDescargar }) => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* Funcionalidades */}
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <Chip>Qué puedes hacer</Chip>
        <H2>Publica tus lotes de café verde<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>sin intermediarios</span></H2>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: 28, marginBottom: 52,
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

      <div style={{
        background: '#8faf8a14',
        border: '1px solid #8faf8a44',
        borderRadius: 16, padding: '32px 28px',
        textAlign: 'center',
        maxWidth: 480, margin: '0 auto',
      }}>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 13,
          color: 'var(--tw-text-muted)', marginBottom: 6,
        }}>
          Requiere Android 8.0 o superior · Gratis
        </p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 12,
          color: 'var(--tw-text-faint)', marginBottom: 20,
        }}>
          Recibe tus pagos directo en tu cuenta bancaria,<br />Yape o Plin.
        </p>
        <button
          onClick={onDescargar}
          style={{
            width: '100%', padding: '20px',
            borderRadius: 999, border: '1px solid #f4ece122',
            background: `linear-gradient(135deg, var(--tw-terra), var(--tw-terra-h))`,
            color: '#f4ece1', fontSize: 14, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif', letterSpacing: '0.08em',
            textTransform: 'uppercase', cursor: 'pointer',
            boxShadow: '0 18px 40px -16px #c96e4baa, inset 0 1px 0 #ffffff33',
            display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
            transition: 'all .3s ease',
          }}
          onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)' }}
          onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)' }}
        >
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
          Quiero acceso beta
        </button>
      </div>
    </div>
  </section>
)



const SeccionCTA: React.FC<{ onRegistrar: () => void }> = ({ onRegistrar }) => (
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
        Catálogo abierto<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>para negocios en todo el Perú.</span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.65,
        maxWidth: 580, margin: '28px auto 0',
      }}>
        El catálogo está activo. Los caficultores que entran ahora
        son los primeros que verán los compradores. Campaña 2026–2027.
      </p>
      <button onClick={onRegistrar} style={{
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
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
        🌱 Registrar mi Finca Ahora →
      </button>
      <p style={{
        marginTop: 20, fontFamily: 'JetBrains Mono, monospace',
        fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase',
        color: 'var(--tw-text-faint)',
      }}>
        Gratis · Sin comisión · Campaña 2026–2027
      </p>
    </div>
  </section>
)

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
      <Hero onRegistrar={irAFormulario} />
      <SeccionInstalacion />
      <SeccionFuncionalidades onDescargar={irAFormulario} />
      <SeccionBeneficios />
      <SeccionFAQ />
      <SeccionCTA onRegistrar={irAFormulario} />
    </div>
  )
}

export default LandingCaficultores

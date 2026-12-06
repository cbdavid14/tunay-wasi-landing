/**
 * LandingEmprendedor.tsx — Landing para emprendedores que quieren abrir su cafetería
 * Ruta: #/para-compradores
 * CTA principal: descarga de la app Android en Play Store.
 * Flujo CRO: Hero → Kit (precio real) → Instalación → Calculadora → Carta → FAQ → CTA final
 */
import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { BetaRegistro } from './BetaRegistro'

// Paleta editorial dark-forest — misma que LandingCaficultores
const CSS_EMP_GLOBAL = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Montserrat:wght@400;500;600;700;800&family=Bowlby+One+SC&family=JetBrains+Mono:wght@400;500&display=swap');

  html.emp-ed-mode {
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

const FAQ = [
  {
    p: '¿El café llega listo para usar?',
    r: 'Depende de lo que pidas. El caficultor puede publicar su café como verde (sin tostar), tostado en grano o tostado y molido. Tú eliges la presentación y, si es molido, el tipo de molienda (gruesa, media o fina para espresso).',
  },
  {
    p: '¿Puedo ver el catálogo antes de registrarme?',
    r: 'Sí. Puedes explorar los lotes disponibles, ver las fichas técnicas y los perfiles de los caficultores sin crear cuenta. Solo necesitas cuenta para hacer un pedido.',
  },
  {
    p: '¿Cómo llega el café a mi local?',
    r: 'El caficultor despacha directo a tu dirección por la agencia de su elección (Olva, Shalom u otro courier). Te comparte el código de tracking en el chat del pedido para que hagas seguimiento.',
  },
  {
    p: '¿Cómo pago?',
    r: 'El pago va a la cuenta escrow de TunayWasi — no directamente al caficultor. Puedes pagar por Yape, Plin o transferencia bancaria. La app te muestra los datos y puedes subir la captura del comprobante. TunayWasi custodia los fondos y los libera al caficultor cuando confirmas la entrega (o automáticamente a los 7 días sin reclamo).',
  },
  {
    p: '¿Puedo pedir poco para probar?',
    r: 'Sí. Las presentaciones en café tostado arrancan desde 250g o 1 kg (según lo que publique cada productor), ideal para calibrar en tu barra antes de pedir mayor volumen.',
  },
  {
    p: '¿Qué pasa si tengo un problema con mi pedido?',
    r: 'Tienes hasta 7 días calendario desde la entrega para reportar un problema. Para cuentas persona: respondemos en 48 horas hábiles. Para cuentas empresa: en 72 horas hábiles. Los casos complejos se resuelven en hasta 7 días hábiles con mediación de TunayWasi. El dinero queda retenido en escrow hasta que haya resolución.',
  },
  {
    p: '¿Puedo comprar café verde sin tostar para tostarlo yo mismo?',
    r: 'Sí. La compra de café verde está habilitada exclusivamente para cuentas empresa (B2B) con RUC validado. Una vez que registres tu negocio y aprobemos tu perfil (en máximo 2 días hábiles), podrás comprar lotes de café verde directamente al productor.',
  },
]

// ─── Átomos ───────────────────────────────────────────────────────────────────

const Chip: React.FC<{ children: React.ReactNode; color?: string }> = ({ children, color = 'var(--tw-terra)' }) => (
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
    fontSize: 'clamp(38px, 5vw, 68px)',
    fontWeight: 700, color: 'var(--tw-text)',
    margin: '20px 0 0', lineHeight: 1.02, letterSpacing: '-0.01em',
  }}>
    {children}
  </h2>
)

// ─── Nav ──────────────────────────────────────────────────────────────────────

const Nav: React.FC<{ onEmpezar: () => void }> = ({ onEmpezar }) => {
  const [open, setOpen] = React.useState(false)
  const close = () => setOpen(false)
  return (
    <nav style={{
      position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
      background: `var(--tw-bg)ee`, backdropFilter: 'blur(12px)',
      borderBottom: `1px solid var(--tw-border)`,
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
        <div className="emp-nav-desktop" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button onClick={() => { navigate('/') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Ver catálogo</button>
          <button onClick={() => { navigate('/docs') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Docs</button>
          <button onClick={() => { navigate('/soporte') }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-sage)', fontWeight: 600 }}>Soporte</button>
          <button onClick={onEmpezar} style={{ padding: '8px 20px', borderRadius: 999, border: '1px solid #f4ece122', background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)', color: '#f4ece1', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', boxShadow: '0 8px 20px -8px #c96e4baa' }}>
            <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
            Quiero acceso beta
          </button>
        </div>

        {/* Hamburger mobile */}
        <button className="emp-nav-hamburger" onClick={() => setOpen(o => !o)} style={{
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
        <div className="emp-nav-mobile-menu" style={{
          display: 'none',
          flexDirection: 'column',
          padding: '12px 24px 20px',
          borderTop: `1px solid var(--tw-border)`,
          gap: 4,
        }}>
          <button onClick={() => { navigate('/'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Ver catálogo</button>
          <button onClick={() => { navigate('/docs'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Docs</button>
          <button onClick={() => { navigate('/soporte'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-sage)', fontWeight: 600, textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Soporte</button>
          <button onClick={() => { onEmpezar(); close() }} style={{ marginTop: 8, padding: '13px', borderRadius: 999, border: '1px solid #f4ece122', background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)', color: '#f4ece1', fontSize: 14, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8 }}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
            Quiero acceso beta
          </button>
        </div>
      )}

      <style>{`
        @media (max-width: 640px) {
          .emp-nav-desktop { display: none !important; }
          .emp-nav-hamburger { display: flex !important; }
          .emp-nav-mobile-menu { display: flex !important; }
        }
      `}</style>
    </nav>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

const Hero: React.FC<{ onEmpezar: () => void }> = ({ onEmpezar }) => (
  <section style={{
    position: 'relative',
    minHeight: '82vh',
    overflow: 'hidden',
    paddingTop: 64,
  }}>
    <div style={{
      position: 'absolute', inset: 0,
      background: 'url(https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1400&q=80) center/cover no-repeat',
      filter: 'brightness(0.18)',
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

    <div className="emp-hero-grid" style={{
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
      minHeight: 'calc(82vh - 64px)',
    }}>

      {/* ── Izquierda ── */}
      <div>
        <Chip>Para cafeterías, tostadurías y negocios</Chip>

        <h1 style={{
          fontFamily: 'Cormorant Garamond, serif',
          fontSize: 'clamp(40px, 6.5vw, 92px)',
          fontWeight: 700, color: 'var(--tw-text)',
          margin: '20px 0 18px', lineHeight: 0.98,
          letterSpacing: '-0.015em',
        }}>
          Café de especialidad<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>directo del productor.</span><br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>Sin intermediarios.</span>
        </h1>

        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 400,
          fontSize: 17, lineHeight: 1.65,
          color: 'var(--tw-text-muted)', maxWidth: 460, margin: '0 0 36px',
        }}>
          Explora el catálogo de caficultores peruanos, ve la ficha técnica completa
          de cada lote y haz tu pedido directamente desde la app — con pago por
          Yape, Plin o transferencia bancaria y chat directo con el productor.
        </p>

        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center' }}>
          <CTABtn onClick={onEmpezar}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
            Quiero acceso beta
          </CTABtn>
          <CTABtn onClick={() => { navigate('/') }} secondary>Ver catálogo web</CTABtn>
        </div>

        <p style={{
          marginTop: 14,
          fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
          letterSpacing: '0.18em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)',
        }}>
          Café directo del productor · sin intermediarios · sin contrato
        </p>
      </div>

      {/* ── Derecha — formulario beta (desktop) ── */}
      <div className="emp-hero-card" style={{ boxShadow: '0 16px 64px rgba(0,0,0,0.7)' }}>
        <BetaRegistro
          rolDefecto="emprendedor"
          acento={'var(--tw-terra)'}
          titulo="Únete a la beta"
          subtitulo="Regístrate y te enviamos el link de descarga directo a tu correo."
          origen="landing-emprendedor"
        />
      </div>

    </div>

    {/* ── Formulario beta mobile ── */}
    <div id="beta-form" className="emp-form-mobile" style={{
      position: 'relative', zIndex: 1,
      padding: '0 20px 48px',
      maxWidth: 480, margin: '0 auto',
    }}>
      <BetaRegistro
        rolDefecto="emprendedor"
        acento={'var(--tw-terra)'}
        titulo="Únete a la beta"
        subtitulo="Regístrate y te enviamos el link de descarga directo a tu correo."
        origen="landing-emprendedor-mobile"
      />
    </div>

    <style>{`
      @media (min-width: 781px) {
        .emp-form-mobile { display: none !important; }
      }
      @media (max-width: 780px) {
        .emp-hero-card { display: none !important; }
        .emp-hero-grid {
          grid-template-columns: 1fr !important;
          padding: 48px 20px 24px !important;
          min-height: auto !important;
        }
      }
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
          <H2>Resolvemos tus <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>dudas</span>.</H2>
        </div>
        <div style={{ maxWidth: 700, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FAQ.map((f, i) => (
            <div key={i} style={{ borderBottom: '1px solid var(--tw-border)', marginBottom: 4 }}>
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
                    color: 'var(--tw-text-muted)', margin: 0,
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

// ─── Pasos instalación ───────────────────────────────────────────────────────

const INSTALACION_PASOS_EMP = [
  {
    n: '1',
    titulo: 'Descarga la app',
    subtitulo: 'Android · 1 minuto',
    texto: 'La app está en beta. Descárgala desde el enlace de Firebase App Distribution que encontrarás en esta página. La instalación toma menos de 1 minuto.',
    color: '#c96e4b',
  },
  {
    n: '2',
    titulo: 'Crea tu cuenta',
    subtitulo: 'Google o correo · RUC',
    texto: 'Selecciona el rol "Negocio" y completa tu perfil con RUC, nombre de empresa y dirección. Las cuentas empresa requieren revisión de hasta 2 días hábiles.',
    color: '#c96e4b',
  },
  {
    n: '3',
    titulo: 'Explora el catálogo',
    subtitulo: 'Proceso · región · origen',
    texto: 'Filtra lotes por proceso (lavado, natural, honey, anaeróbico) y región. Cada producto tiene ficha completa: variedad, altitud, cosecha, notas de sabor y galería de fotos.',
    color: '#c96e4b',
  },
  {
    n: '4',
    titulo: 'Pide y paga',
    subtitulo: 'Yape · transferencia · escrow',
    texto: 'Agrega al carrito, elige presentación y molienda. El pago va a TunayWasi en custodia — se libera al caficultor solo cuando confirmas la entrega o pasan 7 días.',
    color: '#8faf8a',
  },
  {
    n: '5',
    titulo: 'Coordina y recibe',
    subtitulo: 'Tracking · confirmación',
    texto: 'El caficultor despacha y comparte el código de tracking en el chat del pedido. Al recibir, confirma la entrega en la app y el pago se libera. Califica al productor.',
    color: '#8faf8a',
  },
]

const FUNCIONALIDADES_EMP = [
  { icono: '🔍', titulo: 'Catálogo con filtros', texto: 'Explora todos los lotes disponibles. Filtra por proceso y región. Cada producto muestra variedad, altitud, cosecha y notas de sabor.' },
  { icono: '📸', titulo: 'Ficha completa del lote', texto: 'Galería de fotos reales de la finca, proceso de beneficio, fecha de cosecha y perfil del caficultor con su historial de calificaciones.' },
  { icono: '🛒', titulo: 'Carrito y checkout', texto: 'Agrega productos, elige presentación y molienda. Checkout en 2 pasos: revisión del carrito y pago con Yape, Plin o transferencia bancaria.' },
  { icono: '💬', titulo: 'Chat directo por pedido', texto: 'Cada pedido tiene su propio hilo de chat en tiempo real con el caficultor. Toda la coordinación en un solo lugar.' },
  { icono: '📍', titulo: 'Seguimiento del despacho', texto: 'El caficultor registra el código de agencia (Olva, Shalom, etc.) en el chat del pedido. Sabes exactamente cuándo sale tu café.' },
  { icono: '⭐', titulo: 'Calificaciones verificadas', texto: 'Califica al caficultor al recibir tu pedido. Las reseñas son visibles en su perfil — el respaldo que necesitas antes de comprarle a alguien nuevo.' },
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
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Tú y el caficultor.</span>
        </h2>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 15,
          color: 'var(--tw-text-muted)', lineHeight: 1.7,
          maxWidth: 520, margin: '20px auto 0',
        }}>
          Solo necesitas un celular Android y tu cuenta Google.
          Primer pedido listo en menos de 10 minutos.
        </p>
      </div>

      <div className="emp-pasos-row" style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        gap: 0,
        overflowX: 'auto',
        paddingBottom: 8,
      }}>
        {INSTALACION_PASOS_EMP.map((paso, i) => (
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
                {i < INSTALACION_PASOS_EMP.length - 1 && (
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
            {i < INSTALACION_PASOS_EMP.length - 1 && (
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
        .emp-pasos-row { justify-content: flex-start !important; }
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
        <H2>Todo lo que tiene<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>la app para ti</span></H2>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: 28, marginBottom: 52,
      }}>
        {FUNCIONALIDADES_EMP.map((f, i) => (
          <div key={f.titulo} style={{
            background: 'linear-gradient(180deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
            border: `1px solid var(--tw-border)`,
            borderRadius: 22, padding: 32,
            position: 'relative', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }}
            className="emp-landing-card"
          >
            <div style={{
              position: 'absolute', top: 20, right: 24,
              fontFamily: 'Cormorant Garamond, serif', fontWeight: 700,
              fontSize: 48, fontStyle: 'italic',
              color: 'var(--tw-terra)', opacity: 0.3, lineHeight: 1,
            }}>0{i + 1}</div>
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
        background: '#c96e4b14',
        border: '1px solid #c96e4b44',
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
          App gratuita · Sin membresía · Repones cuando quieras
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
    <style>{`
      .emp-landing-card:hover { transform: translateY(-6px); border-color: var(--tw-border-dark) !important; box-shadow: var(--tw-shadow-md); }
    `}</style>
  </section>
)

// ─── CTA final ────────────────────────────────────────────────────────────────

const SeccionCTA: React.FC = () => (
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
        Encuentra tu caficultor.<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>
          Haz tu primer pedido hoy.
        </span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.65,
        maxWidth: 580, margin: '28px auto 0',
      }}>
        Explora el catálogo, elige el lote que te interesa y coordina el despacho
        directo con el productor desde la app.
      </p>
      <button onClick={() => navigate('/')} style={{
        marginTop: 40, display: 'inline-flex', alignItems: 'center', gap: 12,
        fontFamily: 'Montserrat, sans-serif', fontWeight: 600, fontSize: 14,
        letterSpacing: '0.08em', textTransform: 'uppercase',
        color: '#f4ece1',
        background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)',
        padding: '22px 36px', borderRadius: 999, border: '1px solid #f4ece122',
        cursor: 'pointer',
        boxShadow: '0 18px 40px -16px #c96e4baa, inset 0 1px 0 #ffffff33',
        transition: 'all .3s ease',
      }}
        onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(-2px)' }}
        onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.transform = 'translateY(0)' }}
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M3.18 23.76c.3.17.64.24.97.24.37 0 .73-.1 1.05-.29l13.54-7.8-3.06-3.06-12.5 10.91zm-1.68-21.5C1.19 2.61 1 3.07 1 3.58v16.84c0 .51.19.97.5 1.32l.07.07L10.93 12l-9.36-9.81-.07.07zM20.8 9.4l-2.44-1.41-3.41 3.41 3.41 3.41 2.47-1.43c.7-.41.7-1.57-.03-1.98zm-17.6-7.3l12.5 10.91 3.06-3.06L5.22.56C4.9.37 4.54.27 4.17.27c-.33 0-.67.07-.97.24L3.2 2.1z"/></svg>
        🌱 Hacer mi primer pedido →
      </button>
      <p style={{
        marginTop: 20, fontFamily: 'JetBrains Mono, monospace',
        fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase',
        color: 'var(--tw-text-faint)',
      }}>
        Sin contrato · Sin membresía · Repones cuando quieras
      </p>
    </div>
  </section>
)

// ─── Componente principal ─────────────────────────────────────────────────────

const LandingEmprendedor: React.FC = () => {
  useEffect(() => {
    const styleId = 'emp-ed-global-style'
    document.documentElement.classList.add('emp-ed-mode')
    if (!document.getElementById(styleId)) {
      const el = document.createElement('style')
      el.id = styleId
      el.textContent = CSS_EMP_GLOBAL
      document.head.appendChild(el)
    }
    return () => {
      document.documentElement.classList.remove('emp-ed-mode')
      document.getElementById(styleId)?.remove()
    }
  }, [])

  function irAFormulario() {
    const el = document.getElementById('beta-form')
    if (!el) { navigate('/para-compradores'); return }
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
      <style>{CSS_EMP_GLOBAL}</style>
      <Nav onEmpezar={irAFormulario} />
      <Hero onEmpezar={irAFormulario} />
      <SeccionInstalacion />
      <SeccionFuncionalidades onDescargar={irAFormulario} />
      <SeccionFAQ />
      <SeccionCTA />
    </div>
  )
}

export default LandingEmprendedor

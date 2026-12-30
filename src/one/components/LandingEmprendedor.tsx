/**
 * LandingEmprendedor.tsx — Landing para emprendedores que quieren abrir su cafetería
 * Ruta: #/para-compradores
 * CTA principal: descarga de la app Android en Play Store.
 * Flujo CRO: Hero → Kit (precio real) → Instalación → Calculadora → Carta → FAQ → CTA final
 */
import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { GuiaForm } from './GuiaForm'
import { BetaRegistro } from './BetaRegistro'
import { useEnLista } from '../features'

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
    p: '¿El café llega listo para preparar?',
    r: 'Sí. Puedes encontrar café tostado en grano y café molido, según las presentaciones disponibles de cada productor. También encontrarás café verde para compradores empresariales.',
  },
  {
    p: '¿Puedo devolver si mi pedido llega en mal estado?',
    r: 'Sí. Si tu pedido llega dañado o no corresponde a lo descrito, escríbenos desde el chat de tu pedido o por soporte. TunayWasi te acompaña para coordinar con el productor la solución — reposición, ajuste o reembolso según el caso.',
  },
  {
    p: '¿Puedo ver el catálogo antes de crear cuenta?',
    r: 'Sí. Puedes explorar los cafés, conocer sus características y consultar los perfiles de los productores sin registrarte. Solo necesitas crear una cuenta cuando quieras realizar una compra.',
  },
  {
    p: '¿Cómo llega el café a mi casa?',
    r: 'El productor coordina el despacho y comparte el código de seguimiento en el chat de tu pedido. La entrega depende de la agencia de transporte y del destino.',
  },
  {
    p: '¿Cómo pago?',
    r: 'Puedes pagar mediante los medios habilitados en el checkout, como Yape o transferencia bancaria, de acuerdo con las opciones disponibles al realizar tu pedido.',
  },
  {
    p: '¿Puedo pedir poco para probar?',
    r: 'Sí. Puedes consultar las presentaciones y cantidades disponibles de cada lote. Algunos productores ofrecen presentaciones pequeñas para que conozcas su café antes de realizar pedidos mayores.',
  },
  {
    p: '¿Qué pasa si tengo un problema con mi pedido?',
    r: 'Puedes comunicarte con el productor desde el chat asociado a tu pedido. TunayWasi facilita la coordinación y atención de incidencias según las condiciones de compra y el procedimiento de reclamos vigente.',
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

const Hero: React.FC<{ onEmpezar: () => void; enLista: boolean }> = ({ onEmpezar, enLista }) => (
  <section style={{
    position: 'relative',
    minHeight: '82vh',
    overflow: 'hidden',
    paddingTop: 64,
  }}>
    <div style={{
      position: 'absolute', inset: 0,
      background: 'url(https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1400&q=80) center/cover no-repeat',
      filter: 'brightness(0.32)',
    }} />
    <div style={{
      position: 'absolute', inset: 0,
      background: 'linear-gradient(to bottom, #1f302888 0%, #1f3028dd 60%, var(--tw-bg) 100%)',
    }} />

    <div style={{
      position: 'relative', zIndex: 1,
      width: '100%', maxWidth: 760,
      margin: '0 auto',
      padding: 'clamp(60px, 10vh, 120px) 32px 80px',
      textAlign: 'center',
      minHeight: 'calc(88vh - 64px)',
      display: 'flex', flexDirection: 'column',
      alignItems: 'center', justifyContent: 'center',
    }}>
      <Chip>Café de especialidad peruano</Chip>

      <h1 style={{
        fontFamily: 'Cormorant Garamond, serif',
        fontSize: 'clamp(44px, 7vw, 96px)',
        fontWeight: 700, color: 'var(--tw-text)',
        margin: '20px 0 20px', lineHeight: 0.96,
        letterSpacing: '-0.015em',
      }}>
        El caficultor de Cajamarca<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>toma la foto de su finca.</span><br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)', fontSize: '0.75em' }}>Tú la ves antes de comprar.</span>
      </h1>

      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 400,
        fontSize: 16, lineHeight: 1.7,
        color: 'var(--tw-text-muted)', maxWidth: 520, margin: '0 0 36px',
      }}>
        Café peruano con origen real, fotos del lote y perfil del productor.
        Directo a tu casa — sin historias inventadas.
      </p>

      <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center' }}>
        <CTABtn onClick={() => document.getElementById('seccion-tipos-cafe')?.scrollIntoView({ behavior: 'smooth', block: 'start' })}>
          ☕ Ver qué café hay →
        </CTABtn>
        {enLista
          ? <CTABtn onClick={() => navigate('/registro?rol=buyer_b2c')} secondary>🔔 Unirme a la lista</CTABtn>
          : <CTABtn onClick={onEmpezar} secondary>🎁 Obtener guía gratuita</CTABtn>}
      </div>

      <p style={{
        marginTop: 12,
        fontFamily: 'JetBrains Mono, monospace',
        fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase',
        color: 'var(--tw-text-faint)',
      }}>
        Sin cuenta para explorar · Desde 250g · El dinero queda retenido hasta que confirmas la entrega
      </p>
    </div>
  </section>
)

// ─── Sección: Social proof ────────────────────────────────────────────────────

const SeccionSocialProof: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '28px 36px', borderBottom: '1px solid var(--tw-border)' }}>
    <div style={{
      maxWidth: 900, margin: '0 auto',
      display: 'flex', gap: 48, justifyContent: 'center',
      flexWrap: 'wrap', alignItems: 'center',
    }}>
      {[
        { n: '3', label: 'pedidos reales · Lima · mayo 2026', small: false },
        { n: 'Jesús María · La Victoria · Chorrillos', label: 'distritos compradores', small: true },
        { n: 'Desde 250g', label: 'sin mínimo de compra', small: false },
      ].map(({ n, label, small }) => (
        <div key={label} style={{ textAlign: 'center' }}>
          <p style={{
            fontFamily: small ? 'Montserrat, sans-serif' : 'Cormorant Garamond, serif',
            fontSize: small ? 'clamp(9px, 1.3vw, 12px)' : 'clamp(28px, 3.5vw, 44px)',
            fontWeight: 700, color: 'var(--tw-sage)', margin: 0, lineHeight: 1.2,
            letterSpacing: small ? '0.03em' : undefined,
          }}>{n}</p>
          <p style={{
            fontFamily: 'Montserrat, sans-serif', fontSize: 10,
            letterSpacing: '0.12em', textTransform: 'uppercase',
            color: 'var(--tw-text-faint)', margin: '6px 0 0',
          }}>{label}</p>
        </div>
      ))}
    </div>
  </section>
)

// ─── Sección: Llévate algo hoy (fusión Guía + App) ──────────────────────────

const SeccionLlevateAlgo: React.FC = () => {
  const [tab, setTab] = React.useState<'guia' | 'app'>('guia')
  return (
    <section id="guia-b2c" style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
      <div style={{ maxWidth: 1000, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <Chip color="var(--tw-sage)">Llévate algo hoy</Chip>
          <H2>Gratis, ahora mismo,<br />
            <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>sin cuenta.</span>
          </H2>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 8, maxWidth: 440, margin: '0 auto 40px', borderRadius: 14, padding: 4, background: 'var(--tw-card)', border: '1px solid var(--tw-border)' }}>
          {([
            { k: 'guia' as const, label: '🎁 Guía de preparación' },
            { k: 'app' as const, label: '📲 App Android' },
          ]).map(({ k, label }) => (
            <button key={k} onClick={() => setTab(k)} style={{
              flex: 1, padding: '11px 8px', borderRadius: 10,
              border: 'none',
              background: tab === k ? 'var(--tw-sage)' : 'transparent',
              color: tab === k ? 'var(--tw-bg)' : 'var(--tw-text-faint)',
              fontFamily: 'Montserrat, sans-serif', fontSize: 12, fontWeight: 700,
              cursor: 'pointer', letterSpacing: '0.04em',
              transition: 'all .2s',
            }}>
              {label}
            </button>
          ))}
        </div>

        {/* Panel Guía */}
        {tab === 'guia' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: 64, alignItems: 'center', maxWidth: 900, margin: '0 auto' }} className="llevate-grid">
            <div>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: 0 }}>
                Aprende a preparar café de especialidad en casa. Métodos, temperaturas,
                tiempos y consejos directos de los productores — en un PDF que te llega en segundos.
              </p>
            </div>
            <div>
              <GuiaForm
                segmento="b2c"
                titulo=""
                subtitulo="Gratuita — te la enviamos a tu correo."
                textoBoton="🎁 Enviarme la guía gratis"
                textoFooter="Gratuita · Sin spam"
              />
            </div>
          </div>
        )}

        {/* Panel App */}
        {tab === 'app' && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 400px', gap: 64, alignItems: 'center', maxWidth: 900, margin: '0 auto' }} className="llevate-grid">
            <div>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: 0 }}>
                La app de TunayWasi para Android te permite explorar el catálogo,
                seguir tus pedidos y chatear con el productor desde cualquier lugar.
                Disponible en beta — te enviamos el link de descarga.
              </p>
              <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.16em', textTransform: 'uppercase', color: 'var(--tw-text-faint)', marginTop: 20 }}>
                Requiere Android 8.0+ · Gratis
              </p>
            </div>
            <div style={{ background: 'var(--tw-card)', borderRadius: 24, border: '1px solid var(--tw-border)', padding: 32 }}>
              <BetaRegistro
                rolDefecto="emprendedor"
                acento="var(--tw-terra)"
                titulo=""
                subtitulo="Te enviamos el link de descarga para Android a tu correo."
                origen="landing-b2c-app"
                mostrarRol={false}
                textoBoton="📲 Enviarme el link de descarga"
              />
            </div>
          </div>
        )}
      </div>
      <style>{`@media (max-width: 780px) { .llevate-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }`}</style>
    </section>
  )
}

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

// ─── Sección: Tipos de café ───────────────────────────────────────────────────

const TIPOS_CAFE = [
  {
    titulo: 'Café tostado', subtitulo: 'Para disfrutar en casa',
    texto: 'En grano, listo para moler y preparar. Presentaciones desde 250g.',
    img: 'https://images.pexels.com/photos/1695052/pexels-photo-1695052.jpeg?auto=compress&cs=tinysrgb&w=600',
    ruta: '/',
  },
  {
    titulo: 'Café molido', subtitulo: 'Listo para preparar',
    texto: 'Tostado y molido en distintas presentaciones, según las opciones disponibles de cada productor. Encuentra la molienda adecuada para tu método de preparación.',
    img: 'https://images.pexels.com/photos/5908468/pexels-photo-5908468.jpeg?auto=compress&cs=tinysrgb&w=600',
    ruta: '/',
  },
  {
    titulo: 'Distintos orígenes', subtitulo: 'Cajamarca · Junín · Cusco · San Martín',
    texto: 'Cada región tiene su altitud, variedad y proceso. Nuevos perfiles de sabor cada cosecha.',
    img: 'https://images.pexels.com/photos/7125425/pexels-photo-7125425.jpeg?auto=compress&cs=tinysrgb&w=600',
    ruta: '/',
  },
]

const SeccionTiposCafe: React.FC = () => (
  <section id="seccion-tipos-cafe" style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 56 }}>
        <Chip>Descubre</Chip>
        <H2>Encuentra tu próximo<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>café favorito.</span></H2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 24 }}>
        {TIPOS_CAFE.map(t => (
          <button key={t.titulo} onClick={() => navigate(t.ruta)} style={{
            background: 'var(--tw-card)',
            border: '1px solid var(--tw-border)', borderRadius: 20,
            padding: 0, textAlign: 'left', cursor: 'pointer', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }} className="emp-tipo-card">
            {/* Imagen */}
            <div style={{
              width: '100%', height: 200,
              background: `url(${t.img}) center/cover no-repeat`,
              filter: 'brightness(0.8)',
            }} />
            {/* Texto */}
            <div style={{ padding: '20px 24px 24px' }}>
              <h3 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 600, color: 'var(--tw-text)', margin: '0 0 4px', lineHeight: 1.1 }}>{t.titulo}</h3>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 13, fontStyle: 'italic', color: 'var(--tw-terra)', margin: '0 0 10px' }}>{t.subtitulo}</p>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: '0 0 14px' }}>{t.texto}</p>
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--tw-terra)' }}>
                Explorar →
              </span>
            </div>
          </button>
        ))}
      </div>
    </div>
    <style>{`.emp-tipo-card:hover { transform: translateY(-6px); border-color: var(--tw-border-dark) !important; box-shadow: var(--tw-shadow-md); } .emp-tipo-card:hover div:first-child { filter: brightness(1) !important; }`}</style>
  </section>
)

// ─── Sección: Productores ─────────────────────────────────────────────────────

const SeccionProductores: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 900, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center' }} className="emp-prod-grid">
      <div>
        <Chip color="var(--tw-sage)">Los productores</Chip>
        <H2>Cada café tiene<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>una historia.</span></H2>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: '20px 0 20px' }}>
          Conoce la finca, la región, la variedad y el proceso de cada productor.
          Porque comprar café también es conocer su origen.
        </p>
        <div style={{
          padding: '14px 18px', borderRadius: 10,
          background: '#c96e4b0a', borderLeft: '3px solid var(--tw-terra)',
          marginBottom: 32,
        }}>
          <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', margin: 0, lineHeight: 1.6 }}>
            En el supermercado pagas <strong style={{ color: 'var(--tw-text)' }}>S/35</strong> por café sin origen.
            Acá pagas <strong style={{ color: 'var(--tw-terra)' }}>lo que vale la finca</strong> —
            con la foto del lote, la variedad y la altitud incluidas.
          </p>
        </div>
        <button onClick={() => navigate('/')} style={{
          padding: '16px 28px', borderRadius: 999,
          border: '1px solid var(--tw-sage)44',
          background: '#8faf8a14', color: 'var(--tw-sage)',
          fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 600,
          cursor: 'pointer', letterSpacing: '0.06em', textTransform: 'uppercase',
        }}>
          Ver caficultores →
        </button>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        {[
          { icono: '🏔️', titulo: 'Región y altitud', texto: 'Cajamarca a 1800m, Cusco a 2100m. La altitud define la densidad y el perfil de sabor.' },
          { icono: '🌱', titulo: 'Variedad y proceso', texto: 'Typica, Caturra, Gesha. Lavado, natural, honey, anaeróbico. Cada combinación da un perfil único.' },
          { icono: '📸', titulo: 'Fotos reales de la finca', texto: 'No stock photos. Las fotos del catálogo son del lote real, tomadas por el propio productor.' },
          { icono: '⭐', titulo: 'Historial verificado', texto: 'Las calificaciones de otros compradores son visibles en el perfil antes de que decidas comprar.' },
        ].map(({ icono, titulo, texto }) => (
          <div key={titulo} style={{ display: 'flex', gap: 16, alignItems: 'flex-start' }}>
            <span style={{ fontSize: 20, flexShrink: 0, marginTop: 2 }}>{icono}</span>
            <div>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 600, color: 'var(--tw-text)', margin: '0 0 4px' }}>{titulo}</p>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, color: 'var(--tw-text-muted)', margin: 0, lineHeight: 1.6 }}>{texto}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
    <style>{`@media (max-width: 780px) { .emp-prod-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }`}</style>
  </section>
)

// ─── Pasos instalación ───────────────────────────────────────────────────────

const INSTALACION_PASOS_EMP = [
  {
    n: '1',
    titulo: 'Explora el catálogo',
    subtitulo: 'Desde la web o app · sin registro',
    texto: 'Entra a TunayWasi desde tu navegador o desde la app Android. Filtra por proceso, región y presentación. Cada lote tiene ficha técnica completa, fotos reales y perfil del caficultor — sin crear cuenta.',
    color: '#c96e4b',
  },
  {
    n: '2',
    titulo: 'Crea tu cuenta',
    subtitulo: 'Solo al comprar · celular o Google',
    texto: 'Puedes explorar todo el catálogo sin cuenta. Solo te la pedimos cuando vayas a comprar: ingresa tu número de celular (WhatsApp OTP) o usa Google. Sin contraseñas, sin formularios largos.',
    color: '#c96e4b',
  },
  {
    n: '3',
    titulo: 'Elige y paga',
    subtitulo: 'Yape · transferencia bancaria',
    texto: 'Agrega tus productos al carrito y realiza el pago mediante los medios disponibles. Recibirás la información de tu pedido y podrás coordinar el despacho con el productor desde el chat.',
    color: '#c96e4b',
  },
  {
    n: '4',
    titulo: 'Recibe y califica',
    subtitulo: 'Tracking · conformidad',
    texto: 'El caficultor despacha y comparte el código de seguimiento en el chat del pedido. Al recibir tu pedido, confirma la entrega y califica al productor.',
    color: '#8faf8a',
  },
]

const FUNCIONALIDADES_EMP = [
  { icono: '🔍', titulo: 'Catálogo con filtros', texto: 'Explora todos los lotes disponibles. Filtra por proceso y región. Cada producto muestra variedad, altitud, cosecha y notas de sabor.' },
  { icono: '📸', titulo: 'Ficha completa del lote', texto: 'Galería de fotos reales de la finca, proceso de beneficio, fecha de cosecha y perfil del caficultor con su historial de calificaciones.' },
  { icono: '🛒', titulo: 'Carrito y checkout', texto: 'Agrega productos, elige presentación y molienda. Checkout en 2 pasos: revisión del carrito y pago con Yape o transferencia bancaria.' },
  { icono: '📍', titulo: 'Seguimiento del despacho', texto: 'El productor comparte el código de seguimiento de tu envío en el chat del pedido. Así puedes consultar el estado de tu despacho con la agencia de transporte.' },
  { icono: '💬', titulo: 'Chat directo por pedido', texto: 'Cada pedido tiene su propio hilo de chat en tiempo real con el caficultor. Toda la coordinación en un solo lugar.' },
  { icono: '⭐', titulo: 'Calificaciones de compradores', texto: 'Solo quienes completaron un pedido pueden calificar al productor. Las reseñas son visibles en su perfil antes de que decidas comprar.' },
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
          Cuatro pasos.<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Tú y el caficultor.</span>
        </h2>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 15,
          color: 'var(--tw-text-muted)', lineHeight: 1.7,
          maxWidth: 520, margin: '20px auto 0',
        }}>
          Desde la web o la app Android. Compra directo al productor a través de TunayWasi.
          Primer pedido listo en minutos.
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

const SeccionFuncionalidades: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      {/* Funcionalidades */}
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <Chip>Qué puedes hacer</Chip>
        <H2>Todo lo que puedes hacer<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>en TunayWasi</span></H2>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
        gap: 28,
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

    </div>
    <style>{`
      .emp-landing-card:hover { transform: translateY(-6px); border-color: var(--tw-border-dark) !important; box-shadow: var(--tw-shadow-md); }
    `}</style>
  </section>
)

// ─── Compras reales ───────────────────────────────────────────────────────────

const COMPRAS_REALES = [
  { inicial: 'E', nombre: 'Eduardo C.', distrito: 'Jesús María, Lima', producto: 'Vista Hermosa · Lavado · 250g ×2', precio: 'S/ 63', finca: 'Finca Vista Hermosa, Jaén' },
  { inicial: 'J', nombre: 'José Luis C.', distrito: 'La Victoria, Lima', producto: 'Caturra Honey · 250g', precio: 'S/ 27', finca: 'Finca Vista Hermosa, Jaén' },
  { inicial: 'J', nombre: 'Jose C.', distrito: 'Chorrillos, Lima', producto: 'Geisha Honey · 1 kg', precio: 'S/ 97', finca: 'Finca Vista Hermosa, Jaén' },
]

const SeccionComprasReales: React.FC = () => (
  <section style={{ background: 'var(--tw-section-dark)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <Chip color="var(--tw-sage)">Compras reales · Mayo 2026</Chip>
        <H2>Compradores en Lima.<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Café de Jaén.</span>
        </H2>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 15,
          color: 'var(--tw-text-muted)', lineHeight: 1.65,
          maxWidth: 500, margin: '16px auto 0',
        }}>
          Estas son compras reales realizadas en TunayWasi durante la beta.
          Finca Vista Hermosa, Jaén — directo a Lima.
        </p>
      </div>

      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
        gap: 20,
      }}>
        {COMPRAS_REALES.map((c, i) => (
          <div key={i} style={{
            background: 'linear-gradient(160deg, var(--tw-card) 0%, #1f3028 100%)',
            border: '1px solid var(--tw-border-dark)',
            borderRadius: 20, padding: '24px 24px',
            display: 'flex', flexDirection: 'column', gap: 16,
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{
                width: 40, height: 40, borderRadius: '50%',
                background: 'var(--tw-sage)', display: 'flex',
                alignItems: 'center', justifyContent: 'center',
                fontFamily: 'Cormorant Garamond, serif',
                fontSize: 18, fontWeight: 700, color: 'var(--tw-bg)',
                flexShrink: 0,
              }}>{c.inicial}</div>
              <div>
                <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, fontWeight: 600, color: 'var(--tw-text)', margin: 0 }}>{c.nombre}</p>
                <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--tw-text-muted)', margin: '3px 0 0' }}>{c.distrito}</p>
              </div>
            </div>
            <div style={{ borderTop: '1px solid var(--tw-border)', paddingTop: 14 }}>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 17, color: 'var(--tw-text)', margin: '0 0 6px', lineHeight: 1.3 }}>{c.producto}</p>
              <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--tw-text-faint)', margin: 0 }}>{c.finca}</p>
            </div>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 24, fontWeight: 700, color: 'var(--tw-sage)' }}>{c.precio}</span>
              <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.12em', textTransform: 'uppercase', color: 'var(--tw-terra)', background: 'var(--tw-terra)18', border: '1px solid var(--tw-terra)33', borderRadius: 6, padding: '3px 8px' }}>✓ Completado</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  </section>
)

// ─── CTA final ────────────────────────────────────────────────────────────────

const SeccionCTA: React.FC<{ enLista: boolean }> = ({ enLista }) => (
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
          {enLista ? 'Sé de los primeros en comprar.' : 'Haz tu primer pedido hoy.'}
        </span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.65,
        maxWidth: 580, margin: '28px auto 0',
      }}>
        {enLista
          ? 'Primero estamos sumando caficultores. Regístrate y te avisamos apenas abramos las compras.'
          : 'Explora el catálogo, elige el lote que te interesa y coordina el despacho directo con el productor desde la app.'}
      </p>
      <button onClick={() => navigate(enLista ? '/registro?rol=buyer_b2c' : '/')} style={{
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
        {enLista ? '🔔 Unirme a la lista →' : '🌱 Hacer mi primer pedido →'}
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
  const enLista = useEnLista()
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
    const el = document.getElementById('guia-b2c')
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setTimeout(() => (el.querySelector('input') as HTMLInputElement)?.focus(), 400)
  }

  function irAApp() {
    const el = document.getElementById('seccion-app')
    if (!el) return
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setTimeout(() => (el.querySelector('input') as HTMLInputElement)?.focus(), 400)
  }

  return (
    <div style={{ background: 'var(--tw-bg)', minHeight: '100vh' }}>
      <style>{CSS_EMP_GLOBAL}</style>
      <Nav onEmpezar={irAApp} />
      <Hero onEmpezar={irAFormulario} enLista={enLista} />
      <SeccionSocialProof />
      <SeccionTiposCafe />
      <SeccionProductores />
      <SeccionComprasReales />
      <SeccionInstalacion />
      <SeccionFuncionalidades />
      <SeccionLlevateAlgo />
      <SeccionFAQ />
      <SeccionCTA enLista={enLista} />
    </div>
  )
}

export default LandingEmprendedor

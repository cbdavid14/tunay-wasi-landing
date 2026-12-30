import React, { useState, useEffect } from 'react'
import { navigate } from '@/router'
import { collection, addDoc, serverTimestamp } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { useLandingCifras } from '../landingCifras'

// Paleta editorial dark-forest — misma que LandingEmprendedor (B2C)
const CSS_B2B_GLOBAL = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;0,700;1,400;1,600&family=Montserrat:wght@400;500;600;700;800&family=Bowlby+One+SC&family=JetBrains+Mono:wght@400;500&display=swap');

  html.b2b-landing-mode {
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

const FAQ_B2B = [
  {
    p: '¿Qué necesito para activar mi cuenta B2B?',
    r: 'Necesitas registrarte con Google o WhatsApp, proporcionar el RUC de tu empresa y completar el proceso de validación y aprobación de TunayWasi. Una vez aprobada tu cuenta, podrás acceder a las condiciones comerciales B2B.',
  },
  {
    p: '¿Cuánto tarda la validación de mi cuenta B2B?',
    r: 'Si tu RUC está activo y al día en SUNAT (ACTIVO/HABIDO), la validación puede ser automática en tu primer pedido — sin esperar revisión manual. En casos que requieren revisión adicional, el equipo de TunayWasi te responde en máximo 2–3 días hábiles por WhatsApp o email.',
  },
  {
    p: '¿Qué medios de pago están disponibles y cómo se coordina el pedido?',
    r: 'Actualmente puedes pagar mediante los medios habilitados, como Yape o transferencia bancaria. Antes de confirmar la operación, podrás revisar las condiciones de pago, disponibilidad, despacho y entrega del lote.',
  },
  {
    p: '¿Puedo pedir muestra antes de comprar el lote completo?',
    r: 'Sí. Las cuentas B2B aprobadas pueden solicitar muestras de los lotes disponibles. El peso, costo y envío se coordinan con el productor, sujetos a disponibilidad.',
  },
  {
    p: '¿Qué tipos de café puedo comprar?',
    r: 'Puedes explorar café verde en las presentaciones disponibles de cada lote, como café pergamino u oro. La presentación, características y disponibilidad se indican en la ficha del producto.',
  },
  {
    p: '¿La comisión del 0% es permanente?',
    r: 'No. Durante la etapa beta, TunayWasi ofrece 0% de comisión de plataforma. Después de la beta, se aplicará una comisión del 5% sobre el valor neto del producto, más el IGV correspondiente a dicha comisión. Cualquier cambio será comunicado previamente.',
  },
  {
    p: '¿Qué pasa si el lote no es lo que esperaba?',
    r: 'Tienes un canal de chat directo con el productor por cada pedido para coordinar cualquier inconveniente. Si no se llega a un acuerdo, TunayWasi intermedia como facilitador. Por eso recomendamos pedir siempre una muestra previa antes de cerrar el volumen.',
  },
]

const FUNCIONALIDADES_B2B = [
  { icono: '🔍', titulo: 'Catálogo con filtros B2B', texto: 'Explora lotes por proceso y región. Precios por kilo y escalas de volumen exclusivos para cuentas empresa.' },
  { icono: '📄', titulo: 'Información y documentación del lote', texto: 'Cada lote presenta información sobre su origen, proceso, humedad y documentación proporcionada por el productor y revisada por TunayWasi. La revisión documental no constituye una certificación de calidad.' },
  { icono: '🧪', titulo: 'Muestra previa coordinada', texto: 'Pide muestra del lote antes de cerrar el volumen completo. Sujeto a coordinación y envío.' },
  { icono: '⚙️', titulo: 'Gestión de pedidos y pagos', texto: 'Realiza el pago mediante Yape o transferencia. Las condiciones de despacho y conformidad se informan antes de confirmar la operación.' },
  { icono: '💬', titulo: 'Chat directo con el productor', texto: 'Cada pedido tiene su propio hilo en tiempo real con el productor para coordinar el despacho.' },
  { icono: '📊', titulo: 'Historial de compras', texto: 'Consulta tu historial de pedidos, las calificaciones y la información de origen de cada lote adquirido.' },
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

const CTABtn: React.FC<{ onClick: () => void; children: React.ReactNode; secondary?: boolean }> = ({ onClick, children, secondary }) => (
  <button onClick={onClick} style={{
    padding: '20px 32px', borderRadius: 999,
    border: secondary ? `1px solid var(--tw-border)` : '1px solid #f4ece122',
    background: secondary ? 'transparent' : `linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)`,
    color: secondary ? 'var(--tw-text-muted)' : '#f4ece1',
    fontSize: 14, fontWeight: 600,
    fontFamily: 'Montserrat, sans-serif',
    cursor: 'pointer', letterSpacing: '0.08em', textTransform: 'uppercase',
    boxShadow: secondary ? 'none' : '0 18px 40px -16px #c96e4baa, inset 0 1px 0 #ffffff33',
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

const Nav: React.FC<{ onActivar: () => void }> = ({ onActivar }) => {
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
        <div className="b2b-nav-desktop" style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
          <button onClick={() => navigate('/')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Ver catálogo</button>
          <button onClick={() => navigate('/para-compras-b2c')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)' }}>Compra personal</button>
          <button onClick={() => navigate('/soporte')} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-sage)', fontWeight: 600 }}>Soporte</button>
          <button onClick={onActivar} style={{ padding: '8px 20px', borderRadius: 999, border: '1px solid #f4ece122', background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)', color: '#f4ece1', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', whiteSpace: 'nowrap', boxShadow: '0 8px 20px -8px #c96e4baa' }}>
            Activar cuenta B2B
          </button>
        </div>

        {/* Hamburger mobile */}
        <button className="b2b-nav-hamburger" onClick={() => setOpen(o => !o)} style={{
          display: 'none', background: 'none', border: 'none', cursor: 'pointer',
          padding: 8, color: 'var(--tw-text)',
        }}>
          {open
            ? <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
            : <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>
          }
        </button>
      </div>

      {open && (
        <div className="b2b-nav-mobile-menu" style={{
          display: 'none', flexDirection: 'column',
          padding: '12px 24px 20px', borderTop: `1px solid var(--tw-border)`, gap: 4,
        }}>
          <button onClick={() => { navigate('/'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Ver catálogo</button>
          <button onClick={() => { navigate('/para-compras-b2c'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Compra personal</button>
          <button onClick={() => { navigate('/soporte'); close() }} style={{ background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-sage)', fontWeight: 600, textAlign: 'left', padding: '12px 0', borderBottom: `1px solid var(--tw-border)` }}>Soporte</button>
          <button onClick={() => { onActivar(); close() }} style={{ marginTop: 8, padding: '13px', borderRadius: 999, border: '1px solid #f4ece122', background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)', color: '#f4ece1', fontSize: 14, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>
            Activar cuenta B2B
          </button>
        </div>
      )}

      <style>{`
        @media (max-width: 640px) {
          .b2b-nav-desktop { display: none !important; }
          .b2b-nav-hamburger { display: flex !important; }
          .b2b-nav-mobile-menu { display: flex !important; }
        }
      `}</style>
    </nav>
  )
}

// ─── Hero ─────────────────────────────────────────────────────────────────────

const HeroForm: React.FC<{ onActivar?: () => void }> = () => {
  const [nombre, setNombre] = useState('')
  const [empresa, setEmpresa] = useState('')
  const [email, setEmail] = useState('')
  const [volumen, setVolumen] = useState('')
  const [etapa, setEtapa] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!nombre || !empresa || !email || !volumen || !etapa) return
    setLoading(true)

    const payload = { nombre, empresa, email, volumenMensual: volumen, etapa, segmento: 'b2b', canal: 'web' }

    // Persistir en Firestore antes de llamar a tunaywasi-ai
    try {
      await addDoc(collection(db, 'one_leads'), {
        ...payload,
        createdAt: serverTimestamp(),
        n8nStatus: 'pending',
      })
    } catch (err) {
      console.warn('[LandingB2B] Firestore write failed:', err)
    }

    // Fire-and-forget a tunaywasi-ai → n8n
    try {
      await fetch(`${import.meta.env.VITE_AI_URL || 'http://localhost:3001'}/api/leads`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
    } catch {
      // tunaywasi-ai falló pero el lead ya está en Firestore
    }

    setEnviado(true)
    setLoading(false)
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '12px 16px', borderRadius: 10,
    border: '1px solid var(--tw-border-dark)',
    background: 'var(--tw-bg-alt)', color: 'var(--tw-text)',
    fontFamily: 'Montserrat, sans-serif', fontSize: 13,
    outline: 'none', boxSizing: 'border-box',
    transition: 'border-color .2s',
  }

  return (
    <div style={{
      background: 'var(--tw-card)',
      border: '1px solid var(--tw-border)',
      borderRadius: 20, padding: 32,
      boxShadow: 'var(--tw-shadow-md)',
    }}>
      {!enviado ? (
        <>
          <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px' }}>
            Plantilla: calcula tu costo de abastecimiento
          </p>
          <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, color: 'var(--tw-text-muted)', margin: '0 0 24px', lineHeight: 1.6 }}>
            Gratis a tu correo — solo nombre, empresa y correo.
          </p>
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <input
              style={inputStyle} placeholder="Tu nombre" value={nombre}
              onChange={e => setNombre(e.target.value)} required
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border-dark)')}
            />
            <input
              style={inputStyle} placeholder="Nombre de tu empresa" value={empresa}
              onChange={e => setEmpresa(e.target.value)} required
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border-dark)')}
            />
            <input
              style={inputStyle} type="email" placeholder="Email de empresa" value={email}
              onChange={e => setEmail(e.target.value)} required
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border-dark)')}
            />
            <select
              style={{ ...inputStyle, appearance: 'none', cursor: 'pointer' }}
              value={volumen} onChange={e => setVolumen(e.target.value)} required
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border-dark)')}
            >
              <option value="" disabled>¿Cuánto café necesitas al mes?</option>
              <option value="menos-10kg">Menos de 10 kg</option>
              <option value="10-50kg">10 – 50 kg</option>
              <option value="50-200kg">50 – 200 kg</option>
              <option value="mas-200kg">Más de 200 kg</option>
            </select>
            <select
              style={{ ...inputStyle, appearance: 'none', cursor: 'pointer' }}
              value={etapa} onChange={e => setEtapa(e.target.value)} required
              onFocus={e => (e.currentTarget.style.borderColor = 'var(--tw-terra)')}
              onBlur={e => (e.currentTarget.style.borderColor = 'var(--tw-border-dark)')}
            >
              <option value="" disabled>¿En qué etapa estás?</option>
              <option value="explorando">Explorando opciones</option>
              <option value="comparando">Comparando proveedores</option>
              <option value="listo-cotizar">Listo para cotizar esta semana</option>
            </select>
            <button type="submit" disabled={loading} style={{
              width: '100%', padding: '14px',
              borderRadius: 999, border: '1px solid #f4ece122',
              background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)',
              color: '#f4ece1', fontSize: 13, fontWeight: 700,
              fontFamily: 'Montserrat, sans-serif', letterSpacing: '0.08em',
              textTransform: 'uppercase', cursor: loading ? 'wait' : 'pointer',
              boxShadow: '0 12px 28px -10px #c96e4baa',
              marginTop: 4, opacity: loading ? 0.7 : 1,
            }}>
              {loading ? 'Enviando...' : 'Recibir plantilla →'}
            </button>
          </form>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: 'var(--tw-text-faint)', textAlign: 'center', margin: '16px 0 0' }}>
            Sin contrato · Sin membresía · RUC requerido
          </p>
        </>
      ) : (
        <div style={{ textAlign: 'center', padding: '20px 0' }}>
          <div style={{ fontSize: 40, marginBottom: 16 }}>✓</div>
          <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 8px' }}>
            ¡Listo, {nombre}!
          </p>
          <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: '0 0 20px' }}>
            Te enviamos la plantilla a tu correo en los próximos minutos.
          </p>
          <button onClick={() => navigate('/')} style={{ padding: '12px 28px', borderRadius: 999, border: '1px solid #f4ece122', background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)', color: '#f4ece1', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>
            Explorar catálogo →
          </button>
        </div>
      )}
    </div>
  )
}

// FIX 1 — Hero 2 columnas: texto izquierda + formulario derecha
const Hero: React.FC<{ onActivar: () => void }> = ({ onActivar }) => (
  <section style={{ position: 'relative', minHeight: '82vh', overflow: 'hidden', paddingTop: 64 }}>
    <img
      src="https://images.pexels.com/photos/4815898/pexels-photo-4815898.jpeg?auto=compress&cs=tinysrgb&w=1400"
      alt=""
      style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', filter: 'brightness(0.22) saturate(0.8)', pointerEvents: 'none' }}
    />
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

    <div style={{
      position: 'relative', zIndex: 1,
      width: '100%', maxWidth: 1140, margin: '0 auto',
      padding: 'clamp(60px, 10vh, 100px) 36px 80px',
      display: 'grid', gridTemplateColumns: '1fr 400px',
      gap: 64, alignItems: 'center',
      minHeight: 'calc(88vh - 64px)',
      boxSizing: 'border-box',
    }} className="b2b-hero-grid">

      {/* Columna izquierda */}
      <div style={{ maxWidth: 580 }}>
        <Chip>Para cafeterías y tostadurías</Chip>

        <h1 style={{
          fontFamily: 'Cormorant Garamond, serif',
          fontSize: 'clamp(40px, 6.5vw, 92px)',
          fontWeight: 700, color: 'var(--tw-text)',
          margin: '20px 0 18px', lineHeight: 0.98, letterSpacing: '-0.015em',
        }}>
          Café peruano<br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>con trazabilidad real.</span><br />
          <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)', fontSize: '0.75em' }}>Pruébalo antes de comprometerte.</span>
        </h1>

        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 400,
          fontSize: 16, lineHeight: 1.7,
          color: 'var(--tw-text-muted)', maxWidth: 480, margin: '0 0 12px',
        }}>
          Accede a lotes de Cajamarca, Junín, San Martín y más. Revisa
          origen, proceso y documentos. Pide muestra antes de cerrar el volumen.
        </p>

        <p style={{
          fontFamily: 'JetBrains Mono, monospace',
          fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)', margin: '0 0 32px',
        }}>
          0% comisión durante la beta · RUC requerido
        </p>

        <CTABtn onClick={onActivar}>Activar cuenta B2B →</CTABtn>
      </div>

      {/* Columna derecha — formulario */}
      <div className="b2b-hero-form" style={{ boxShadow: '0 16px 64px rgba(0,0,0,0.6)' }}>
        <HeroForm />
      </div>
    </div>

    {/* Formulario mobile (oculto en desktop) */}
    <div id="b2b-form-mobile" className="b2b-form-mobile-wrapper" style={{ position: 'relative', zIndex: 1, padding: '0 20px 48px', maxWidth: 480, margin: '0 auto' }}>
      <HeroForm />
    </div>

    <style>{`
      @media (max-width: 780px) {
        .b2b-hero-grid { grid-template-columns: 1fr !important; padding: 60px 20px 40px !important; min-height: auto !important; }
        .b2b-hero-form { display: none !important; }
      }
      @media (min-width: 781px) {
        .b2b-form-mobile-wrapper { display: none !important; }
      }
    `}</style>
  </section>
)

// FIX 5 — Cintillo de prueba social
const SeccionSocialProof: React.FC = () => {
  // Cifras reales del job de pedidos; sin ellas no se muestra ningún número
  const cifras = useLandingCifras()
  return (
  <section style={{ background: 'var(--tw-bg)', padding: '28px 36px', borderBottom: '1px solid var(--tw-border)' }}>
    <div style={{
      maxWidth: 900, margin: '0 auto',
      display: 'flex', gap: 48, justifyContent: 'center',
      flexWrap: 'wrap', alignItems: 'center',
    }}>
      {!!cifras?.caficultoresEnCatalogo && <div style={{ textAlign: 'center' }}>
        <p style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(28px, 3.5vw, 44px)',
          fontWeight: 700, color: 'var(--tw-terra)', margin: 0, lineHeight: 1,
        }}>{cifras.caficultoresEnCatalogo}</p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 10,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)', margin: '6px 0 0',
        }}>{cifras.caficultoresEnCatalogo === 1 ? 'productor en catálogo' : 'productores en catálogo'}</p>
      </div>}
      {!!cifras?.regiones.length && <div style={{ textAlign: 'center' }}>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 'clamp(9px, 1.3vw, 12px)',
          fontWeight: 700, color: 'var(--tw-terra)', margin: 0, lineHeight: 1.3,
          letterSpacing: '0.03em',
        }}>{cifras.regiones.join(' · ')}</p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 10,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)', margin: '6px 0 0',
        }}>{cifras.regiones.length === 1 ? 'región productora' : 'regiones productoras'}</p>
      </div>}
      <div style={{ textAlign: 'center' }}>
        <p style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(28px, 3.5vw, 44px)',
          fontWeight: 700, color: 'var(--tw-terra)', margin: 0, lineHeight: 1,
        }}>{cifras?.cuposBeta ?? 50} cupos</p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 10,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)', margin: '6px 0 0',
        }}>{cifras ? `tarifa beta 0% — quedan ${cifras.cuposBeta - cifras.cuposTomadosNegocios}` : 'tarifa beta 0% — primeros accesos'}</p>
      </div>
      <div style={{ textAlign: 'center' }}>
        <p style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(28px, 3.5vw, 44px)',
          fontWeight: 700, color: 'var(--tw-sage)', margin: 0, lineHeight: 1,
        }}>Automática</p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 10,
          letterSpacing: '0.12em', textTransform: 'uppercase',
          color: 'var(--tw-text-faint)', margin: '6px 0 0',
        }}>validación si RUC activo en SUNAT</p>
      </div>
    </div>
  </section>
  )
}

// FIX 2 — Sección de dolor del comprador B2B
const SeccionDolor: React.FC = () => (
  <section style={{ background: 'var(--tw-section-dark)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 720, margin: '0 auto', textAlign: 'center' }}>
      <Chip color="var(--tw-terra)">¿Te ha pasado esto?</Chip>
      <h2 style={{
        fontFamily: 'Cormorant Garamond, serif',
        fontSize: 'clamp(28px, 4vw, 52px)',
        fontWeight: 700, color: 'var(--tw-text)',
        margin: '20px 0 0', lineHeight: 1.1, letterSpacing: '-0.01em',
      }}>
        Compraste un lote de 50 kg.<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>
          Te prometieron Cajamarca SHB.
        </span>
      </h2>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 16,
        color: 'var(--tw-text-muted)', lineHeight: 1.75,
        maxWidth: 560, margin: '28px auto 0',
      }}>
        Lo que llegó estaba sobre-tostado y no había forma de saber de qué finca venía.
        Sin trazabilidad, sin reclamo posible.
      </p>
      <p style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 20,
        fontStyle: 'italic', color: 'var(--tw-sage)',
        margin: '24px auto 0', maxWidth: 540, lineHeight: 1.5,
      }}>
        TunayWasi conecta tu negocio directo con el productor.<br />
        Ves la finca, el proceso, la documentación — antes de comprar.
      </p>
    </div>
  </section>
)

// ─── Sección: Beneficios beta ─────────────────────────────────────────────────

const SeccionBeneficios: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 56 }}>
        <Chip>Acceso Beta · 0% comisión</Chip>
        <H2>Lo que tienes<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>durante la beta</span></H2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28 }}>
        {[
          // FIX 4 — Urgencia concreta en comisión 0%
          { color: 'var(--tw-terra)', titulo: '0% de comisión — beta', texto: 'Los primeros 50 negocios en activar cuenta B2B mantienen la tarifa beta por 12 meses. Después: 5% sobre el valor neto + IGV. Cualquier cambio se comunica con 30 días de anticipación.' },
          { color: 'var(--tw-sage)', titulo: 'Muestra previa coordinada', texto: 'Pide muestra del lote antes de cerrar el volumen completo. Evalúa el perfil en taza antes de comprometerte con un volumen mayor.' },
          { color: '#c4b297', titulo: 'Información y documentación del lote', texto: 'Información proporcionada por el productor y revisada por TunayWasi. La revisión documental no constituye una certificación de calidad.' },
          { color: 'var(--tw-sage)', titulo: 'Pago retenido hasta la conformidad', texto: 'TunayWasi retiene el pago hasta que confirmas la entrega — o pasan 7 días del despacho. El productor despacha con el pago ya asegurado; tú recibes con la certeza de que puedes reclamar si algo no corresponde.' },
        ].map(({ color, titulo, texto }, i) => (
          <div key={titulo} style={{
            background: 'linear-gradient(180deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
            border: `1px solid var(--tw-border)`,
            borderLeft: `3px solid ${color}`,
            borderRadius: 22, padding: 32,
            position: 'relative', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }} className="b2b-landing-card">
            <div style={{ position: 'absolute', top: 20, right: 24, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, fontSize: 48, fontStyle: 'italic', color: 'var(--tw-terra)', opacity: 0.3, lineHeight: 1 }}>0{i + 1}</div>
            <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, fontWeight: 700, letterSpacing: 2, textTransform: 'uppercase', color, margin: '0 0 10px' }}>{titulo}</p>
            <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', margin: 0, lineHeight: 1.65 }}>{texto}</p>
          </div>
        ))}
      </div>
    </div>
    <style>{`.b2b-landing-card:hover { transform: translateY(-6px); border-color: var(--tw-border-dark) !important; box-shadow: var(--tw-shadow-md); }`}</style>
  </section>
)

// ─── Sección: Productores ─────────────────────────────────────────────────────

const SeccionProductores: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center' }} className="b2b-prod-grid">
      <div style={{ position: 'relative', borderRadius: 22, overflow: 'hidden', minHeight: 480 }}>
        <img
          src="https://images.pexels.com/photos/30717830/pexels-photo-30717830.jpeg?auto=compress&cs=tinysrgb&w=800"
          alt="Productor cosechando café"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', minHeight: 480 }}
        />
        <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(to top, #1f302888 0%, transparent 60%)' }} />
      </div>
      <div>
        <Chip color="var(--tw-sage)">Conexión directa</Chip>
        <H2>Del productor<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>a tu tostadora.</span></H2>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: '20px 0 0' }}>
          TunayWasi conecta tu negocio directamente con caficultores de distintas
          regiones del Perú. Conoces el origen real de cada lote, la finca,
          el proceso y la información documental del productor antes de comprometerte.
        </p>
        <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 14 }}>
          {[
            { icono: '🗺️', texto: 'Lotes de Cajamarca, Junín, San Martín, Amazonas y más' },
            { icono: '📋', texto: 'Fichas de lote con proceso, variedad, altitud y humedad' },
            { icono: '🤝', texto: 'Chat directo con el productor al hacer tu pedido' },
            { icono: '⭐', texto: 'Geisha Honey · 88 SCA · Finca Bello Horizonte · comprada por HELEN COFFEE' },
          ].map(({ icono, texto }) => (
            <div key={texto} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 18, flexShrink: 0 }}>{icono}</span>
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>{texto}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
    <style>{`@media (max-width: 780px) { .b2b-prod-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }`}</style>
  </section>
)

// ─── Sección: Cómo funciona ───────────────────────────────────────────────────

const PASOS_B2B = [
  { n: '1', color: '#c96e4b', titulo: 'Accede al portal', subtitulo: 'Google o WhatsApp · sin formularios largos', texto: 'Regístrate y explora el catálogo de inmediato. Cuando quieras comprar como empresa, proporciona el RUC de tu empresa para iniciar la validación. Una vez aprobada tu cuenta B2B, accedes a precios mayoristas y puedes solicitar muestras.' },
  { n: '2', color: '#8faf8a', titulo: 'Revisas lotes con evidencia', subtitulo: 'Proceso · región · origen', texto: 'Ves origen, proceso y documentos reales de cada lote. Puedes solicitar muestra antes de decidir.' },
  { n: '3', color: '#c4b297', titulo: 'Paga y coordina', subtitulo: 'Yape · transferencia bancaria', texto: 'Realiza el pago mediante los medios habilitados. Las condiciones de despacho y conformidad se informan antes de confirmar la operación.' },
]

const SeccionComoFunciona: React.FC = () => (
  <section style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1200, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 72 }}>
        <Chip color="var(--tw-terra)">Cómo funciona</Chip>
        <H2>Tres pasos.<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>Tú y el caficultor.</span></H2>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.7, maxWidth: 480, margin: '20px auto 0' }}>
          Activa tu cuenta empresarial y empieza a explorar lotes disponibles.
        </p>
      </div>

      <div className="b2b-pasos-row" style={{ display: 'flex', justifyContent: 'center', alignItems: 'flex-start', gap: 0, overflowX: 'auto', paddingBottom: 8 }}>
        {PASOS_B2B.map((paso, i) => (
          <div key={paso.n} style={{ display: 'flex', alignItems: 'flex-start', gap: 0, flexShrink: 0 }}>
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', width: 220, textAlign: 'center', padding: '0 4px' }}>
              <div style={{
                width: 130, height: 130, borderRadius: '50%',
                background: 'linear-gradient(135deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
                border: `1px dashed ${paso.color}66`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                position: 'relative', marginBottom: 24, flexShrink: 0,
              }}>
                {i < PASOS_B2B.length - 1 && (
                  <div style={{ position: 'absolute', right: -6, top: '50%', transform: 'translateY(-50%)', width: 10, height: 10, borderRadius: '50%', background: paso.color }} />
                )}
                <span style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 52, fontWeight: 400, fontStyle: 'italic', color: paso.color, lineHeight: 1 }}>
                  0{i + 1}
                </span>
              </div>
              <h3 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: 'var(--tw-text)', margin: '0 0 4px', lineHeight: 1.1 }}>{paso.titulo}</h3>
              <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 14, fontStyle: 'italic', color: 'var(--tw-terra)', margin: '0 0 10px' }}>{paso.subtitulo}</p>
              <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: 0 }}>{paso.texto}</p>
            </div>
            {i < PASOS_B2B.length - 1 && (
              <div style={{ width: 72, flexShrink: 0, borderTop: `1px dashed ${paso.color}44`, marginTop: 65, alignSelf: 'flex-start' }} />
            )}
          </div>
        ))}
      </div>

      {/* Quote */}
      <div style={{ maxWidth: 600, margin: '64px auto 0', padding: '20px 24px', background: '#c96e4b0a', borderRadius: 10, borderLeft: '3px solid var(--tw-terra)' }}>
        <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 18, fontStyle: 'italic', color: 'var(--tw-text-muted)', margin: 0, lineHeight: 1.65 }}>
          "No certificamos la calidad del café — eso lo evalúas tú con la muestra. Lo que hacemos es facilitar la conexión directa entre tu negocio y el productor, con información documentada de cada lote y un canal de atención ante cualquier incidencia."
        </p>
      </div>
    </div>
    <style>{`@media (max-width: 900px) { .b2b-pasos-row { justify-content: flex-start !important; } }`}</style>
  </section>
)

// ─── Sección: Muestras ───────────────────────────────────────────────────────

const SeccionMuestras: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 900, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 64, alignItems: 'center' }} className="b2b-muestras-grid">
      <div>
        <Chip color="var(--tw-sage)">Muestras previas</Chip>
        <H2>Prueba el lote<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>antes de comprar.</span></H2>
        <p style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 20, fontStyle: 'italic', color: 'var(--tw-sage)', margin: '12px 0 0', lineHeight: 1.3 }}>
          Evalúa el café antes de comprometer tu presupuesto de abastecimiento.
        </p>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: '16px 0 0' }}>
          Solicita una muestra del lote que te interesa y coordina directamente
          con el productor el peso, disponibilidad, costo y envío antes de
          comprometerte con un volumen mayor.
        </p>
        {/* FIX 3 — Copy sacado del overlay a blockquote prominente */}
        <blockquote style={{
          margin: '24px 0 0',
          padding: '16px 20px',
          borderLeft: '3px solid var(--tw-sage)',
          background: '#8faf8a0a',
          borderRadius: '0 10px 10px 0',
        }}>
          <p style={{
            fontFamily: 'Cormorant Garamond, serif', fontSize: 20,
            fontStyle: 'italic', color: 'var(--tw-text)',
            margin: 0, lineHeight: 1.4,
          }}>
            "La diferencia entre un lote mediocre y uno destacado<br />
            se detecta en taza — no en la ficha técnica."
          </p>
        </blockquote>
        <div style={{ marginTop: 32, display: 'flex', flexDirection: 'column', gap: 16 }}>
          {[
            { icono: '🧪', texto: 'Hasta 2 solicitudes de muestra activas simultáneamente por cuenta' },
            { icono: '⚖️', texto: 'Pesos disponibles: 200 g, 300 g o 500 g según configuración del lote' },
            { icono: '💬', texto: 'Agrega una nota al productor al solicitar (formato, humedad, prioridad)' },
            { icono: '🚚', texto: 'El productor registra la agencia de transporte y el código de seguimiento. Coordina con él la dirección de entrega y consulta el estado de tu envío.' },
          ].map(({ icono, texto }) => (
            <div key={texto} style={{ display: 'flex', gap: 12, alignItems: 'flex-start' }}>
              <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{icono}</span>
              <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>{texto}</span>
            </div>
          ))}
        </div>
      </div>
      <div style={{ position: 'relative', borderRadius: 22, overflow: 'hidden', minHeight: 420 }}>
        <img
          src="https://images.pexels.com/photos/34933330/pexels-photo-34933330.jpeg?auto=compress&cs=tinysrgb&w=800"
          alt="Sesión de catación de café"
          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', minHeight: 420 }}
        />
        <div style={{
          position: 'absolute', bottom: 0, left: 0, right: 0,
          background: 'linear-gradient(to top, #1f302899 0%, transparent 100%)',
          padding: '20px 24px 18px',
        }}>
          <p style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 9, letterSpacing: '0.15em', textTransform: 'uppercase', color: '#c4b29799', margin: 0 }}>
            Disponible para cuentas B2B aprobadas · sujeto a stock del productor
          </p>
        </div>
      </div>
    </div>
    <style>{`@media (max-width: 780px) { .b2b-muestras-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }`}</style>
  </section>
)

// ─── Sección: Funcionalidades ─────────────────────────────────────────────────

const SeccionFuncionalidades: React.FC = () => (
  <section style={{ background: 'var(--tw-bg-alt)', padding: '80px 36px' }}>
    <div style={{ maxWidth: 1100, margin: '0 auto' }}>
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <Chip>Qué puedes hacer</Chip>
        <H2>Todo lo que tienes<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>como cuenta B2B</span></H2>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 28 }}>
        {FUNCIONALIDADES_B2B.map((f, i) => (
          <div key={f.titulo} style={{
            background: 'linear-gradient(180deg, var(--tw-card) 0%, var(--tw-bg) 100%)',
            border: `1px solid var(--tw-border)`, borderRadius: 22, padding: 32,
            position: 'relative', overflow: 'hidden',
            transition: 'all .35s cubic-bezier(.2,.7,.2,1)',
          }} className="b2b-landing-card">
            <div style={{ position: 'absolute', top: 20, right: 24, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, fontSize: 48, fontStyle: 'italic', color: 'var(--tw-terra)', opacity: 0.3, lineHeight: 1 }}>0{i + 1}</div>
            <div style={{ fontSize: 28, marginBottom: 16 }}>{f.icono}</div>
            <h3 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 24, fontWeight: 600, color: 'var(--tw-text)', marginBottom: 10, lineHeight: 1.1 }}>{f.titulo}</h3>
            <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 13, color: 'var(--tw-text-muted)', lineHeight: 1.65, margin: 0 }}>{f.texto}</p>
          </div>
        ))}
      </div>
    </div>
  </section>
)

// ─── Sección: Plantilla gratuita ─────────────────────────────────────────────

const SeccionPlantilla: React.FC<{ onActivar: () => void }> = ({ onActivar }) => (
  <section id="b2b-plantilla" style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
    <div style={{ maxWidth: 1000, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 400px', gap: 64, alignItems: 'center' }} className="b2b-plantilla-grid">
      <div>
        <Chip color="var(--tw-sage)">Plantilla gratuita</Chip>
        <H2>Calcula tu costo<br /><span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>de abastecimiento.</span></H2>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, color: 'var(--tw-text-muted)', lineHeight: 1.75, margin: '20px 0 0' }}>
          ¿Todavía estás evaluando si TunayWasi encaja con tu operación?
          Te enviamos gratis la plantilla para comparar costos de abastecimiento
          y decidir con números reales.
        </p>
      </div>
      <HeroForm onActivar={onActivar} />
    </div>
    <style>{`@media (max-width: 780px) { .b2b-plantilla-grid { grid-template-columns: 1fr !important; gap: 40px !important; } }`}</style>
  </section>
)

// ─── FAQ ──────────────────────────────────────────────────────────────────────

const SeccionFAQ: React.FC = () => {
  const [abierto, setAbierto] = useState<number | null>(null)
  return (
    <section style={{ background: 'var(--tw-bg)', padding: '100px 36px' }}>
      <div style={{ maxWidth: 880, margin: '0 auto' }}>
        <div style={{ textAlign: 'center', marginBottom: 56 }}>
          <Chip>Preguntas frecuentes</Chip>
          <H2>Resolvemos tus <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-sage)' }}>dudas</span>.</H2>
        </div>
        <div style={{ maxWidth: 700, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 4 }}>
          {FAQ_B2B.map((f, i) => (
            <div key={i} style={{ borderBottom: '1px solid var(--tw-border)', marginBottom: 4 }}>
              <button onClick={() => setAbierto(abierto === i ? null : i)} style={{
                width: '100%', padding: '18px 0', background: 'transparent', border: 'none',
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                cursor: 'pointer', gap: 16, textAlign: 'left',
              }}>
                <span style={{ fontFamily: 'Georgia, serif', fontSize: 16, fontWeight: 600, color: 'var(--tw-text-muted)' }}>{f.p}</span>
                <span style={{ fontSize: 20, color: 'var(--tw-text-muted)', opacity: 0.6, flexShrink: 0, display: 'inline-block', transform: abierto === i ? 'rotate(45deg)' : 'rotate(0deg)', transition: 'transform .35s cubic-bezier(.2,.7,.2,1)' }}>+</span>
              </button>
              <div style={{ maxHeight: abierto === i ? 500 : 0, overflow: 'hidden', transition: 'max-height .45s cubic-bezier(.2,.7,.2,1)' }}>
                <div style={{ paddingBottom: 18 }}>
                  <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 15, lineHeight: 1.8, color: 'var(--tw-text-muted)', margin: 0 }}>{f.r}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}

// ─── CTA final ────────────────────────────────────────────────────────────────

const SeccionCTA: React.FC<{ onActivar: () => void }> = ({ onActivar }) => (
  <section style={{ background: 'var(--tw-bg)', padding: '100px 36px', textAlign: 'center', position: 'relative', overflow: 'hidden' }}>
    <div style={{ position: 'absolute', top: '-30%', left: '50%', transform: 'translateX(-50%)', width: 900, height: 900, borderRadius: '50%', background: 'radial-gradient(circle, #c96e4b22 0%, #c96e4b00 60%)', filter: 'blur(40px)', pointerEvents: 'none' }} />
    <div style={{ position: 'relative', maxWidth: 880, margin: '0 auto' }}>
      <h2 style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 'clamp(36px, 5.5vw, 68px)', fontWeight: 700, color: 'var(--tw-text)', margin: 0, lineHeight: 1.0, letterSpacing: '-0.01em' }}>
        Encuentra tu próximo<br />
        <span style={{ fontStyle: 'italic', fontWeight: 500, color: 'var(--tw-terra)' }}>proveedor de café peruano.</span>
      </h2>
      <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 16, color: 'var(--tw-text-muted)', lineHeight: 1.65, maxWidth: 540, margin: '28px auto 0' }}>
        Activa tu cuenta B2B y explora el catálogo. Si quieres ver qué lotes hay para tu
        perfil, escríbenos por WhatsApp y lo revisamos juntos.
      </p>
      <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap', marginTop: 40 }}>
        <CTABtn onClick={onActivar}>Activar mi cuenta B2B →</CTABtn>
        <CTABtn onClick={() => window.open('https://wa.me/51905933391', '_blank')} secondary>WhatsApp →</CTABtn>
      </div>
      <p style={{ marginTop: 20, fontFamily: 'JetBrains Mono, monospace', fontSize: 10, letterSpacing: '0.18em', textTransform: 'uppercase', color: 'var(--tw-text-faint)' }}>
        Sin contrato · Sin membresía · RUC requerido
      </p>
      <div style={{ marginTop: 28, maxWidth: 420, margin: '28px auto 0' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
          <span style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 11, color: 'var(--tw-text-muted)' }}>Tarifa beta 0% — primeros 50 accesos</span>
          <span style={{ fontFamily: 'JetBrains Mono, monospace', fontSize: 11, color: 'var(--tw-terra)', fontWeight: 700 }}>8 de 50</span>
        </div>
        <div style={{ height: 6, background: 'var(--tw-border)', borderRadius: 999, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: '16%', background: 'linear-gradient(90deg, var(--tw-terra) 0%, #e08060 100%)', borderRadius: 999 }} />
        </div>
        <p style={{ fontFamily: 'Montserrat, sans-serif', fontSize: 10, color: 'var(--tw-text-faint)', margin: '8px 0 0', textAlign: 'center' }}>
          Quedan 42 cupos con comisión 0% · Después de la beta: 5% sobre el valor neto
        </p>
      </div>
    </div>
  </section>
)

// ─── Componente principal ─────────────────────────────────────────────────────

const LandingCompradorB2B: React.FC = () => {
  useEffect(() => {
    const styleId = 'b2b-landing-global-style'
    document.documentElement.classList.add('b2b-landing-mode')
    if (!document.getElementById(styleId)) {
      const el = document.createElement('style')
      el.id = styleId
      el.textContent = CSS_B2B_GLOBAL
      document.head.appendChild(el)
    }
    return () => {
      document.documentElement.classList.remove('b2b-landing-mode')
      document.getElementById(styleId)?.remove()
    }
  }, [])

  function irAFormulario() {
    navigate('/registro?rol=buyer_b2b')
  }

  return (
    <div style={{ background: 'var(--tw-bg)', minHeight: '100vh' }}>
      <style>{CSS_B2B_GLOBAL}</style>
      <Nav onActivar={irAFormulario} />
      <Hero onActivar={irAFormulario} />
      <SeccionSocialProof />
      <SeccionDolor />
      <SeccionBeneficios />
      <SeccionProductores />
      <SeccionComoFunciona />
      <SeccionMuestras />
      <SeccionFuncionalidades />
      <SeccionPlantilla onActivar={irAFormulario} />
      <SeccionFAQ />
      <SeccionCTA onActivar={irAFormulario} />
    </div>
  )
}

export default LandingCompradorB2B

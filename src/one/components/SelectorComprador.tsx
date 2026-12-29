import React, { useEffect } from 'react'
import { navigate } from '@/router'
import { useFeatures } from '../features'

const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Montserrat:wght@400;500;600;700&display=swap');
  html.selector-comprador-mode {
    --tw-bg:         #1f3028;
    --tw-card:       #2a3d33;
    --tw-card-hover: #324739;
    --tw-text:       #f4ece1;
    --tw-text-muted: #c4b297;
    --tw-terra:      #c96e4b;
    --tw-sage:       #8faf8a;
    --tw-border:     #c4b29733;
  }
`

const SelectorComprador: React.FC = () => {
  // Interruptor b2b apagado: sin la opción de negocio
  const { b2b } = useFeatures()
  useEffect(() => {
    const id = 'selector-comprador-style'
    document.documentElement.classList.add('selector-comprador-mode')
    if (!document.getElementById(id)) {
      const el = document.createElement('style')
      el.id = id
      el.textContent = CSS
      document.head.appendChild(el)
    }
    return () => {
      document.documentElement.classList.remove('selector-comprador-mode')
      document.getElementById(id)?.remove()
    }
  }, [])

  return (
    <div style={{
      background: 'var(--tw-bg)',
      minHeight: '100dvh',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '40px 16px calc(40px + env(safe-area-inset-bottom, 0px))',
    }}>
      <style>{CSS}</style>

      {/* Logo / marca */}
      <div style={{ textAlign: 'center', marginBottom: 48 }}>
        <div style={{
          width: 80, height: 1,
          background: 'linear-gradient(90deg, transparent, #c96e4b, #8faf8a, transparent)',
          margin: '0 auto 20px',
        }} />
        <h1 style={{
          fontFamily: "'Cormorant Garamond', Georgia, serif",
          fontSize: 28, fontWeight: 300, letterSpacing: 10,
          color: '#f4ece1', margin: '0 0 8px', textTransform: 'uppercase',
        }}>TUNAY WASI</h1>
        <p style={{
          fontFamily: "'Montserrat', Arial, sans-serif",
          fontSize: 9, color: '#8faf8a', letterSpacing: 3,
          margin: 0, textTransform: 'uppercase',
        }}>Café de especialidad · Desde el origen</p>
        <div style={{
          width: 40, height: 1, background: '#c96e4b',
          margin: '18px auto 0',
        }} />
      </div>

      {/* Pregunta */}
      <p style={{
        fontFamily: "'Montserrat', Arial, sans-serif",
        fontSize: 11, fontWeight: 700, letterSpacing: 2,
        textTransform: 'uppercase', color: '#c4b297',
        margin: '0 0 32px', textAlign: 'center',
      }}>¿Cómo compras café?</p>

      {/* Cards */}
      <div style={{
        display: 'flex',
        flexDirection: 'row',
        gap: 20,
        width: '100%',
        maxWidth: 680,
        flexWrap: 'wrap',
        justifyContent: 'center',
      }}>
        {/* B2C */}
        <button
          onClick={() => navigate('/para-compras-b2c')}
          style={{
            flex: '1 1 280px',
            background: 'var(--tw-card)',
            border: '1px solid var(--tw-border)',
            borderRadius: 16,
            padding: '32px 28px',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'border-color 0.2s, background 0.2s',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#8faf8a'
            ;(e.currentTarget as HTMLButtonElement).style.background = 'var(--tw-card-hover)'
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--tw-border)'
            ;(e.currentTarget as HTMLButtonElement).style.background = 'var(--tw-card)'
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>☕</div>
          <p style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 22, fontWeight: 600, color: '#f4ece1',
            margin: '0 0 8px', lineHeight: 1.2,
          }}>Compro para mí o mi hogar</p>
          <p style={{
            fontFamily: "'Montserrat', Arial, sans-serif",
            fontSize: 12, color: '#c4b297', margin: '0 0 20px', lineHeight: 1.6,
          }}>Verde o tostado fraccionado (1–5 kg). Boleta o factura. Compra inmediata.</p>
          <span style={{
            display: 'inline-block',
            fontFamily: "'Montserrat', Arial, sans-serif",
            fontSize: 9, fontWeight: 700, letterSpacing: 2,
            textTransform: 'uppercase', color: '#8faf8a',
            border: '1px solid #8faf8a33', borderRadius: 999,
            padding: '4px 12px',
          }}>B2C · Acceso inmediato</span>
        </button>

        {/* B2B */}
        {b2b && (
        <button
          onClick={() => navigate('/para-compras-b2b')}
          style={{
            flex: '1 1 280px',
            background: 'var(--tw-card)',
            border: '1px solid var(--tw-border)',
            borderRadius: 16,
            padding: '32px 28px',
            cursor: 'pointer',
            textAlign: 'left',
            transition: 'border-color 0.2s, background 0.2s',
          }}
          onMouseEnter={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = '#c96e4b'
            ;(e.currentTarget as HTMLButtonElement).style.background = 'var(--tw-card-hover)'
          }}
          onMouseLeave={e => {
            (e.currentTarget as HTMLButtonElement).style.borderColor = 'var(--tw-border)'
            ;(e.currentTarget as HTMLButtonElement).style.background = 'var(--tw-card)'
          }}
        >
          <div style={{ fontSize: 32, marginBottom: 12 }}>🏪</div>
          <p style={{
            fontFamily: "'Cormorant Garamond', Georgia, serif",
            fontSize: 22, fontWeight: 600, color: '#f4ece1',
            margin: '0 0 8px', lineHeight: 1.2,
          }}>Compro para mi cafetería o negocio</p>
          <p style={{
            fontFamily: "'Montserrat', Arial, sans-serif",
            fontSize: 12, color: '#c4b297', margin: '0 0 20px', lineHeight: 1.6,
          }}>Verde, tostado y molido a precio mayorista (S/kg). Factura. Validación de RUC al pagar.</p>
          <span style={{
            display: 'inline-block',
            fontFamily: "'Montserrat', Arial, sans-serif",
            fontSize: 9, fontWeight: 700, letterSpacing: 2,
            textTransform: 'uppercase', color: '#c96e4b',
            border: '1px solid #c96e4b33', borderRadius: 999,
            padding: '4px 12px',
          }}>B2B · Validación al pagar</span>
        </button>
        )}
      </div>

      {/* Footer mínimo */}
      <p style={{
        fontFamily: "'Montserrat', Arial, sans-serif",
        fontSize: 10, color: '#c4b29755',
        margin: '48px 0 0', letterSpacing: 1,
      }}>tunay-wasi.web.app</p>
    </div>
  )
}

export default SelectorComprador

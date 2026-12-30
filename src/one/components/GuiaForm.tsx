import React, { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '@/shared/firebase'

interface GuiaFormProps {
  segmento: 'caficultor' | 'b2c' | 'b2b'
  canal?: 'email' | 'whatsapp'
  titulo?: string
  subtitulo?: string
  textoBoton?: string
  textoFooter?: string
}

const AI_URL = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'

export const GuiaForm: React.FC<GuiaFormProps> = ({
  segmento,
  canal = 'email',
  titulo = 'Recibe tu guía gratuita',
  subtitulo = 'Gratis a tu correo — solo tu nombre y correo.',
  textoBoton = '🎁 Enviarme la guía gratis',
  textoFooter = 'Gratuita · Sin spam',
}) => {
  const [nombre, setNombre] = useState('')
  const [contacto, setContacto] = useState('')
  const [estado, setEstado] = useState<'idle' | 'enviando' | 'ok' | 'error'>('idle')
  const [errorMsg, setErrorMsg] = useState('')

  const esWhatsapp = canal === 'whatsapp'

  // Normaliza número peruano a +51XXXXXXXXX
  const normalizarCelular = (val: string) => {
    const digits = val.replace(/\D/g, '')
    if (digits.startsWith('51') && digits.length === 11) return `+${digits}`
    if (digits.length === 9) return `+51${digits}`
    return `+51${digits}`
  }

  const inputStyle: React.CSSProperties = {
    width: '100%', padding: '14px 16px',
    borderRadius: 12, border: '1px solid #f4ece122',
    background: '#ffffff0d', color: '#f4ece1',
    fontSize: 14, fontFamily: 'Montserrat, sans-serif',
    outline: 'none', boxSizing: 'border-box',
    transition: 'border .2s',
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setEstado('enviando')
    setErrorMsg('')

    try {
      const payload = esWhatsapp
        ? { nombre, celular: normalizarCelular(contacto), segmento, canal: 'whatsapp' }
        : { nombre, email: contacto, segmento, canal: 'web' }

      // El contacto se guarda siempre en la base; el servicio que envía la guía es aparte y puede no estar.
      if (!esWhatsapp) await addDoc(collection(db, 'one_leads'), { ...payload, createdAt: serverTimestamp(), n8nStatus: 'pending' })
      const envio = fetch(`${AI_URL}/api/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(r => { if (!r.ok) throw new Error(`El servicio de guías respondió ${r.status}`) })
      await envio.catch(err => { if (esWhatsapp) throw err; console.warn('[GuiaForm] La guía queda pendiente de envío', err) })
      setEstado('ok')
    } catch {
      setEstado('error')
      setErrorMsg('Hubo un problema. Intenta de nuevo.')
    }
  }

  if (estado === 'ok') {
    return (
      <div style={{
        background: 'linear-gradient(135deg, #1f3028, #2a3d30)',
        borderRadius: 20, padding: '36px 28px',
        border: '1px solid #8faf8a44', textAlign: 'center',
      }}>
        <div style={{ fontSize: 40, marginBottom: 12 }}>✅</div>
        <p style={{
          fontFamily: 'Cormorant Garamond, serif', fontSize: 22,
          color: '#f4ece1', margin: '0 0 8px',
        }}>¡Listo! Recibimos tus datos</p>
        <p style={{
          fontFamily: 'Montserrat, sans-serif', fontSize: 13,
          color: 'var(--tw-text-faint)', margin: 0,
        }}>
          {esWhatsapp
            ? <>Te enviaremos la guía por <strong style={{ color: '#f4ece1' }}>WhatsApp</strong> al {normalizarCelular(contacto)}</>
            : <>Te enviaremos la guía a <strong style={{ color: '#f4ece1' }}>{contacto}</strong></>
          }
        </p>
      </div>
    )
  }

  return (
    <div style={{
      background: 'linear-gradient(135deg, #1f3028, #2a3d30)',
      borderRadius: 20, padding: '32px 28px',
      border: '1px solid #f4ece115',
    }}>
      <p style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 24, fontWeight: 600,
        color: '#f4ece1', margin: '0 0 6px',
      }}>{titulo}</p>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 12,
        color: 'var(--tw-text-faint)', margin: '0 0 20px',
      }}>{subtitulo}</p>

      <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div>
          <label style={{
            fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
            letterSpacing: '0.15em', textTransform: 'uppercase',
            color: 'var(--tw-text-faint)', display: 'block', marginBottom: 6,
          }}>Nombre</label>
          <input
            type="text"
            value={nombre}
            onChange={e => setNombre(e.target.value)}
            placeholder="Tu nombre"
            required
            style={inputStyle}
            onFocus={e => { e.currentTarget.style.borderColor = 'var(--tw-sage)' }}
            onBlur={e => { e.currentTarget.style.borderColor = '#f4ece122' }}
          />
        </div>

        <div>
          <label style={{
            fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
            letterSpacing: '0.15em', textTransform: 'uppercase',
            color: 'var(--tw-text-faint)', display: 'block', marginBottom: 6,
          }}>{esWhatsapp ? 'Número de celular (WhatsApp)' : 'Correo electrónico'}</label>
          {esWhatsapp ? (
            <div style={{ display: 'flex', gap: 8, alignItems: 'stretch' }}>
              <span style={{
                ...inputStyle, width: 'auto', flexShrink: 0,
                display: 'flex', alignItems: 'center',
                padding: '14px 12px', color: 'var(--tw-text-faint)',
                fontSize: 13, userSelect: 'none',
              }}>🇵🇪 +51</span>
              <input
                type="tel"
                value={contacto}
                onChange={e => setContacto(e.target.value.replace(/\D/g, '').slice(0, 9))}
                placeholder="987 654 321"
                required
                pattern="[0-9]{9}"
                title="9 dígitos sin código de país"
                style={{ ...inputStyle, flex: 1 }}
                onFocus={e => { e.currentTarget.style.borderColor = 'var(--tw-sage)' }}
                onBlur={e => { e.currentTarget.style.borderColor = '#f4ece122' }}
              />
            </div>
          ) : (
            <input
              type="email"
              value={contacto}
              onChange={e => setContacto(e.target.value)}
              placeholder="tucorreo@gmail.com"
              required
              style={inputStyle}
              onFocus={e => { e.currentTarget.style.borderColor = 'var(--tw-sage)' }}
              onBlur={e => { e.currentTarget.style.borderColor = '#f4ece122' }}
            />
          )}
        </div>

        {errorMsg && (
          <p style={{
            fontFamily: 'Montserrat, sans-serif', fontSize: 12,
            color: '#e07070', margin: 0,
          }}>{errorMsg}</p>
        )}

        <button
          type="submit"
          disabled={estado === 'enviando'}
          style={{
            marginTop: 4,
            padding: '16px 20px',
            borderRadius: 999,
            border: 'none',
            background: estado === 'enviando'
              ? '#8faf8a66'
              : 'linear-gradient(135deg, var(--tw-terra), var(--tw-terra-h))',
            color: '#f4ece1',
            fontSize: 14, fontWeight: 700,
            fontFamily: 'Montserrat, sans-serif',
            letterSpacing: '0.06em',
            cursor: estado === 'enviando' ? 'not-allowed' : 'pointer',
            transition: 'all .3s ease',
          }}
        >
          {estado === 'enviando' ? 'Enviando...' : textoBoton}
        </button>
      </form>

      <p style={{
        fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
        letterSpacing: '0.12em', textTransform: 'uppercase',
        color: 'var(--tw-text-faint)', margin: '16px 0 0',
        textAlign: 'center',
      }}>{textoFooter}</p>
    </div>
  )
}

export default GuiaForm

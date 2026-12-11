import React from 'react'

const WA_NUMBER = '51905933391'
const WA_MSG = encodeURIComponent('Hola, quiero la guía gratuita: De la Cosecha al Concurso')
const WA_URL = `https://wa.me/${WA_NUMBER}?text=${WA_MSG}`

interface WhatsAppGuiaProps {
  titulo?: string
  subtitulo?: string
  textoBoton?: string
}

export const WhatsAppGuia: React.FC<WhatsAppGuiaProps> = ({
  titulo = 'Guía: lleva tu cosecha a concursos',
  subtitulo = 'Te la enviamos por WhatsApp al instante — gratis.',
  textoBoton = '📲 Recibir guía por WhatsApp',
}) => (
  <div style={{
    background: 'linear-gradient(135deg, #1f3028, #2a3d30)',
    borderRadius: 20, padding: '32px 28px',
    border: '1px solid #f4ece115',
    display: 'flex', flexDirection: 'column', gap: 20,
  }}>
    <div>
      <p style={{
        fontFamily: 'Cormorant Garamond, serif', fontSize: 24, fontWeight: 600,
        color: '#f4ece1', margin: '0 0 8px',
      }}>{titulo}</p>
      <p style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 13,
        color: 'var(--tw-text-faint)', margin: 0, lineHeight: 1.6,
      }}>{subtitulo}</p>
    </div>

    {/* Preview de lo que recibirán */}
    <div style={{
      background: '#ffffff08', borderRadius: 12,
      padding: '14px 16px', borderLeft: '3px solid #25d366',
    }}>
      <p style={{
        fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
        letterSpacing: '0.12em', textTransform: 'uppercase',
        color: '#25d36699', margin: '0 0 6px',
      }}>Incluye</p>
      <ul style={{
        fontFamily: 'Montserrat, sans-serif', fontSize: 12,
        color: 'var(--tw-text-faint)', margin: 0, paddingLeft: 16,
        lineHeight: 1.8,
      }}>
        <li>Cómo preparar tu lote para concursos SCA</li>
        <li>Perfiles de taza que buscan los jueces</li>
        <li>Regiones ganadoras y qué las diferencia</li>
        <li>Checklist de inscripción paso a paso</li>
      </ul>
    </div>

    <a
      href={WA_URL}
      target="_blank"
      rel="noopener noreferrer"
      style={{
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
        padding: '18px 20px', borderRadius: 999,
        background: 'linear-gradient(135deg, #25d366, #1da851)',
        color: '#fff', fontSize: 14, fontWeight: 700,
        fontFamily: 'Montserrat, sans-serif', letterSpacing: '0.06em',
        textDecoration: 'none', textTransform: 'uppercase',
        boxShadow: '0 12px 32px -10px #25d36666',
        transition: 'transform .2s ease',
      }}
      onMouseEnter={e => { (e.currentTarget as HTMLAnchorElement).style.transform = 'translateY(-2px)' }}
      onMouseLeave={e => { (e.currentTarget as HTMLAnchorElement).style.transform = 'translateY(0)' }}
    >
      {/* WhatsApp icon */}
      <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
      </svg>
      {textoBoton}
    </a>

    <p style={{
      fontFamily: 'JetBrains Mono, monospace', fontSize: 10,
      letterSpacing: '0.12em', textTransform: 'uppercase',
      color: 'var(--tw-text-faint)', margin: 0, textAlign: 'center',
    }}>Gratuita · Sin spam · Solo Perú</p>
  </div>
)

export default WhatsAppGuia

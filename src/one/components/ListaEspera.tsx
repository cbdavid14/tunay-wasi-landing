// Lo que ve quien entró pero aún no tiene acceso. Se abre sola cuando el admin lo aprueba (usePuerta).
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-funciones-accesos.html
import React from 'react'
import { navigate } from '@/router'
import { logout } from '../authService'

const WHATSAPP = `https://wa.me/51905933391?text=${encodeURIComponent('Hola, me registré en Tunay Wasi y quiero saber de mi acceso ☕')}`

const ListaEspera: React.FC<{ rechazado: boolean; nombre?: string; rol?: string }> = ({ rechazado, nombre, rol }) => (
  <main style={{ minHeight: '100dvh', background: '#1f3028', color: '#f4ece1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 26, gap: 12, fontFamily: 'Montserrat, sans-serif', boxSizing: 'border-box' }}>
    <div aria-hidden="true" style={{ fontSize: 48 }}>{rechazado ? '🌿' : '☕'}</div>
    <h1 style={{ margin: 0, maxWidth: 420, font: '700 32px/1.15 "Cormorant Garamond", serif' }}>
      {rechazado ? 'Por ahora no podemos darte acceso' : 'Estás en la lista de espera'}
    </h1>
    <p style={{ margin: 0, maxWidth: 360, fontSize: 14, lineHeight: 1.6, color: '#d8cbb4' }}>
      {rechazado
        ? 'Si crees que es un error o tienes un pedido en curso, escríbenos.'
        : `Gracias por registrarte${nombre ? `, ${nombre}` : ''}. ${rol === 'seller'
            ? 'Estamos invitando a los primeros 20 caficultores. Te avisaremos cuando puedas publicar tu café; ten a la mano tu DNI y fotos de tu finca.'
            : 'Primero estamos sumando caficultores. Te avisaremos apenas puedas comprar.'}`}
    </p>
    <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={{ marginTop: 8, background: '#c96e4b', color: '#fff', fontSize: 13, fontWeight: 700, borderRadius: 9, padding: '13px 20px', textDecoration: 'none' }}>
      Escribir por WhatsApp
    </a>
    <button type="button" onClick={() => { void logout().then(() => navigate('/')) }} style={{ background: 'none', border: 'none', color: '#b9ab90', fontSize: 13, padding: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
      Cerrar sesión
    </button>
  </main>
)

export default ListaEspera

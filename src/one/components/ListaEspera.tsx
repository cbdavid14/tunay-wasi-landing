// Lo que ve quien entró pero aún no tiene acceso. Se abre sola cuando el admin lo aprueba (usePuerta).
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-funciones-accesos.html
import React, { useEffect, useState } from 'react'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '@/shared/firebase'
import { navigate } from '@/router'
import { logout } from '../authService'
import { celularPeru } from '../invitaciones'
import { cuposLibres, useLandingCifras } from '../landingCifras'

const WHATSAPP = `https://wa.me/51905933391?text=${encodeURIComponent('Hola, me registré en Tunay Wasi y quiero saber de mi acceso ☕')}`

/** Quien entró con Google no nos dio su celular: sin él no podemos avisarle. */
const PedirCelular: React.FC = () => {
  const [falta, setFalta] = useState<'no' | 'si' | 'guardado'>('no')
  const [celular, setCelular] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const uid = auth.currentUser?.uid
  useEffect(() => {
    if (!uid) return
    let vivo = true
    getDoc(doc(db, 'one_usuarios', uid)).then(s => { if (vivo && !celularPeru(s.data()?.telefono)) setFalta('si') }).catch(() => { /* sin red no se pide */ })
    return () => { vivo = false }
  }, [uid])
  if (falta === 'guardado') return <p role="status" style={{ margin: 0, fontSize: 14, color: '#b9d4b4' }}>✓ Te avisaremos al {celularPeru(celular)}</p>
  if (falta === 'no' || !uid) return null
  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const cel = celularPeru(celular)
    if (!cel) { setError('Debe tener 9 números y empezar con 9.'); return }
    setGuardando(true); setError('')
    try {
      await setDoc(doc(db, 'one_usuarios', uid!), { telefono: cel, updatedAt: serverTimestamp() }, { merge: true })
      setFalta('guardado')
    } catch (err) {
      console.error('[ListaEspera]', err)
      setError('No se pudo guardar. Inténtalo de nuevo.')
    } finally { setGuardando(false) }
  }
  return (
    <form onSubmit={guardar} noValidate style={{ width: '100%', maxWidth: 320, textAlign: 'left', marginTop: 6 }}>
      <label htmlFor="espera-cel" style={{ fontSize: 13, fontWeight: 600 }}>¿A qué WhatsApp te avisamos?</label>
      <input id="espera-cel" type="tel" inputMode="numeric" autoComplete="tel-national" value={celular} onChange={e => setCelular(e.target.value)} aria-invalid={!!error} aria-describedby="espera-cel-err"
        style={{ width: '100%', boxSizing: 'border-box', margin: '6px 0', padding: '12px 14px', borderRadius: 9, border: '1px solid #c4b29766', background: '#fff', color: '#1f1a14', font: '500 16px Montserrat, sans-serif' }} />
      <p id="espera-cel-err" role="alert" style={{ margin: 0, minHeight: 18, fontSize: 12.5, color: '#f0a585' }}>{error}</p>
      <button type="submit" disabled={guardando} style={{ width: '100%', border: 'none', background: '#b85c3a', color: '#fff', fontSize: 14, fontWeight: 700, borderRadius: 9, padding: 13, cursor: 'pointer', fontFamily: 'inherit' }}>{guardando ? 'Guardando…' : 'Guardar mi número'}</button>
    </form>
  )
}

const ListaEspera: React.FC<{ rechazado: boolean; nombre?: string; rol?: string }> = ({ rechazado, nombre, rol }) => {
  const segunda = cuposLibres(useLandingCifras()) === 0 && rol === 'seller'
  return (
  <main style={{ minHeight: '100dvh', background: '#1f3028', color: '#f4ece1', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: 26, gap: 12, fontFamily: 'Montserrat, sans-serif', boxSizing: 'border-box' }}>
    <div aria-hidden="true" style={{ fontSize: 48 }}>{rechazado ? '🌿' : '☕'}</div>
    <h1 style={{ margin: 0, maxWidth: 420, font: '700 32px/1.15 "Cormorant Garamond", serif' }}>
      {rechazado ? 'Por ahora no podemos darte acceso' : segunda ? 'Estás en la lista de la segunda etapa' : 'Estás en la lista de espera'}
    </h1>
    <p style={{ margin: 0, maxWidth: 360, fontSize: 14, lineHeight: 1.6, color: '#d8cbb4' }}>
      {rechazado
        ? 'Si crees que es un error o tienes un pedido en curso, escríbenos.'
        : `Gracias por registrarte${nombre ? `, ${nombre}` : ''}. ${segunda
            ? 'Los primeros 20 cupos ya están completos. Te avisaremos apenas abramos la segunda etapa.'
            : rol === 'seller'
            ? 'Estamos invitando a los primeros 20 caficultores. Te avisaremos cuando puedas publicar tu café; ten a la mano tu DNI y fotos de tu finca.'
            : 'Primero estamos sumando caficultores. Te avisaremos apenas puedas comprar.'}`}
    </p>
    {!rechazado && <PedirCelular />}
    <a href={WHATSAPP} target="_blank" rel="noopener noreferrer" style={{ marginTop: 8, background: '#c96e4b', color: '#fff', fontSize: 13, fontWeight: 700, borderRadius: 9, padding: '13px 20px', textDecoration: 'none' }}>
      Escribir por WhatsApp
    </a>
    <button type="button" onClick={() => { void logout().then(() => navigate('/')) }} style={{ background: 'none', border: 'none', color: '#b9ab90', fontSize: 13, padding: 12, cursor: 'pointer', fontFamily: 'inherit' }}>
      Cerrar sesión
    </button>
  </main>
  )
}

export default ListaEspera

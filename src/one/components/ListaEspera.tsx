// Lo que ve quien entró pero aún no tiene acceso. Se abre sola cuando el admin lo aprueba (usePuerta).
// Mockup: tunay-wasi-docs/static/mockups/landing-interactivo.js (paso «estado»)
import React, { useEffect, useState } from 'react'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '@/shared/firebase'
import { navigate } from '@/router'
import { logout } from '../authService'
import { CUPOS_CAFICULTORES } from '../features'
import { celularPeru } from '../invitaciones'
import { cuposLibres, useLandingCifras } from '../landingCifras'
import { limpiarConfirmacion } from '../retorno'
import { Ir } from '../publicas/Marco'
import { enlaceWhatsapp } from '../publicas/sesion'
import { PantallaIngreso } from '../publicas/PantallaIngreso'

const bonito = (c: string) => c.replace(/(\d{3})(?=\d)/g, '$1 ')

/** A qué WhatsApp avisamos. Quien entró con Google no nos dio su celular: se lo pedimos. */
const Avisarle: React.FC = () => {
  const [avisar, setAvisar] = useState<string | null | undefined>(undefined)
  const [celular, setCelular] = useState('')
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)
  const uid = auth.currentUser?.uid
  useEffect(() => {
    if (!uid) return
    let vivo = true
    getDoc(doc(db, 'one_usuarios', uid)).then(s => { if (vivo) setAvisar(celularPeru(s.data()?.telefono)) }).catch(() => { /* sin red no se pide */ })
    return () => { vivo = false }
  }, [uid])
  if (!uid || avisar === undefined) return null
  if (avisar) return <p className="mini" role="status">Te avisaremos al WhatsApp <b>{bonito(avisar)}</b>.</p>
  async function guardar(e: React.FormEvent) {
    e.preventDefault()
    const cel = celularPeru(celular)
    if (!cel) { setError('Debe tener 9 números y empezar con 9.'); return }
    setGuardando(true); setError('')
    try {
      await setDoc(doc(db, 'one_usuarios', uid!), { telefono: cel, updatedAt: serverTimestamp() }, { merge: true })
      setAvisar(cel)
    } catch (err) {
      console.error('[ListaEspera]', err)
      setError('No se pudo guardar. Inténtalo de nuevo.')
    } finally { setGuardando(false) }
  }
  return (
    <form className="camp" noValidate onSubmit={e => void guardar(e)}>
      <label htmlFor="tel-aviso">¿A qué WhatsApp te avisamos?</label>
      <input id="tel-aviso" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="900 000 000" value={celular} onChange={e => setCelular(e.target.value)} />
      <p className="err-p" role="alert">{error}</p>
      <button className="cta" disabled={guardando}>{guardando ? 'Guardando…' : 'Guardar mi número'}</button>
    </form>
  )
}

export const PasosRegistro: React.FC<{ rol?: string; aprobado?: boolean }> = ({ rol, aprobado }) => (
  <ol className="av-p">
    <li className="ok">Te registraste como {rol === 'seller' ? 'caficultor' : rol === 'buyer_b2b' ? 'empresa' : 'consumidor'}</li>
    <li className={aprobado ? 'ok' : 'ya'}>{aprobado ? 'Tu cuenta está lista' : 'Revisamos tu registro'}</li>
    <li className={aprobado ? 'ya' : ''}>{rol === 'seller' ? 'Publicas tu primer lote' : 'Haces tu primer pedido'}</li>
  </ol>
)

/** La app Android está en prueba: se ofrece solo a caficultores aprobados. */
export const InvitarApp: React.FC<{ onAbrir: () => void }> = ({ onAbrir }) => (
  <div className="app-p"><b>📱 ¿Tienes Android?</b>Prueba nuestra app: verás la misma finca y los mismos lotes.<button type="button" onClick={onAbrir}>Quiero probarla</button></div>
)

const ListaEspera: React.FC<{ rechazado: boolean; nombre?: string; rol?: string }> = ({ rechazado, nombre, rol }) => {
  const caf = rol === 'seller'
  const segunda = cuposLibres(useLandingCifras()) === 0 && caf
  const primer = nombre?.trim().split(' ')[0]
  return (
    <PantallaIngreso rol={rol}>
      <div className="gran" aria-hidden="true">{rechazado ? '🌿' : '☕'}</div>
      <h2 role="heading" aria-level={1}>{rechazado ? 'Por ahora no podemos darte acceso' : segunda ? 'Estás en la lista de la segunda etapa' : 'Estás en la lista de espera'}</h2>
      {rechazado ? <p>Si crees que es un error o tienes un pedido en curso, escríbenos.</p> : <>
        <p>Gracias por registrarte{primer && `, ${primer}`}. {segunda
          ? `Los primeros ${CUPOS_CAFICULTORES} cupos ya están completos. Te avisaremos apenas abramos la segunda etapa.`
          : caf ? `Estamos invitando a los primeros ${CUPOS_CAFICULTORES} caficultores. Ten a la mano tu DNI y fotos de tu finca.`
          : 'Primero estamos sumando caficultores. Te avisaremos apenas puedas comprar.'}</p>
        <PasosRegistro rol={rol} />
        <Avisarle />
        <Ir className="cta lin" href={caf ? '/docs/finca' : '/'} onClick={limpiarConfirmacion}>{caf ? 'Ver cómo prepararme' : 'Ver el catálogo'}</Ir>
      </>}
      <a className="cta wa" href={enlaceWhatsapp('Hola, me registré en TunayWasi y quiero saber de mi acceso')} target="_blank" rel="noopener noreferrer">Escribir por WhatsApp</a>
      <button type="button" className="tx-p" onClick={() => { limpiarConfirmacion(); void logout().then(() => navigate('/')) }}>Cerrar sesión</button>
    </PantallaIngreso>
  )
}

export default ListaEspera

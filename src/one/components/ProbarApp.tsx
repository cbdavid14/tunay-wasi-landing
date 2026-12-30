// /probar-app · El caficultor aprobado deja el correo de Google de su celular para recibir la app en prueba.
// Mockup: tunay-wasi-docs/static/mockups/landing-interactivo.js (paso «app»)
import React, { useContext, useState } from 'react'
import { doc, serverTimestamp, setDoc } from 'firebase/firestore'
import { auth, db } from '@/shared/firebase'
import { navigate } from '@/router'
import { EVENTO_PERFIL_ACTUALIZADO } from '../onboarding'
import { SesionPublica, enlaceWhatsapp } from '../publicas/sesion'
import { PantallaIngreso } from '../publicas/PantallaIngreso'

const ProbarApp: React.FC = () => {
  const yo = useContext(SesionPublica)
  const google = auth.currentUser?.providerData.some(p => p.providerId === 'google.com')
  const [pedido, setPedido] = useState(yo?.appAndroid?.correo ?? '')
  const [correo, setCorreo] = useState(pedido || (google ? auth.currentUser?.email ?? '' : ''))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function pedir(e: React.FormEvent) {
    e.preventDefault()
    const c = correo.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(c) || c.length > 120) { setError('Revisa el correo.'); return }
    if (!yo) return
    setError(''); setGuardando(true)
    try {
      await setDoc(doc(db, 'one_usuarios', yo.uid), { appAndroid: { correo: c, pedidoAt: serverTimestamp() }, updatedAt: serverTimestamp() }, { merge: true })
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPedido(c)
    } catch (err) {
      console.error('[ProbarApp]', err)
      setError('No se pudo guardar. Inténtalo de nuevo.')
    } finally { setGuardando(false) }
  }
  const portal = <button type="button" className={pedido ? 'cta lin' : 'tx-p'} onClick={() => navigate('/inicio')}>Ir a mi portal</button>
  return (
    <PantallaIngreso rol="seller" volver>
      {pedido ? <>
        <div className="gran" aria-hidden="true">📱</div><h2 role="heading" aria-level={1}>Te invitaremos a la app</h2>
        <p role="status">La invitación llegará a <b>{pedido}</b>.</p>
        <ol className="li-p"><li>Abre el correo en tu celular Android.</li><li>Toca el enlace y entra con ese mismo correo.</li><li>Instala la app. Tu celular te pedirá permiso porque está en prueba.</li><li>Entra {google ? 'con Google' : 'con WhatsApp'}, igual que aquí.</li></ol>
        <a className="cta wa" href={enlaceWhatsapp('Hola, necesito ayuda para instalar la app de TunayWasi')} target="_blank" rel="noopener noreferrer">Ayúdenme a instalarla</a>
        {portal}<button type="button" className="tx-p" onClick={() => setPedido('')}>Cambiar el correo</button>
      </> : <>
        <h2 role="heading" aria-level={1}>Prueba la app en tu Android</h2><p>Está en prueba. Si prefieres, puedes seguir usando la web: tienes lo mismo en las dos.</p>
        <form className="camp" noValidate onSubmit={e => void pedir(e)}>
          <label htmlFor="cor-app">Correo de Google de tu celular</label>
          <input id="cor-app" type="email" autoComplete="email" placeholder="nombre@gmail.com" value={correo} onChange={e => setCorreo(e.target.value)} />
          <p className="err-p" role="alert">{error}</p>
          <button className="cta" disabled={guardando}>{guardando ? 'Guardando…' : 'Pedir mi invitación'}</button>
        </form>
        <p className="mini"><b>¿No recuerdas tu correo?</b> Abre Play Store y toca tu foto, arriba a la derecha. Ahí aparece.</p><p className="mini">¿Tienes iPhone? Usa la web desde tu navegador.</p>{portal}
      </>}
    </PantallaIngreso>
  )
}

export default ProbarApp

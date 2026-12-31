// /probar-app · El caficultor aprobado escribe el correo de Google de su celular y recibe al momento
// la invitación para instalar la app en prueba (Lambda invitarApp, en lambda/avisos-pedido).
// Mockup: tunay-wasi-docs/static/mockups/landing-interactivo.js (paso «app»)
import React, { useContext, useState } from 'react'
import { auth } from '@/shared/firebase'
import { navigate } from '@/router'
import { invitarApp } from '../avisosPedido'
import { EVENTO_PERFIL_ACTUALIZADO } from '../onboarding'
import { SesionPublica, enlaceWhatsapp } from '../publicas/sesion'
import { PantallaIngreso } from '../publicas/PantallaIngreso'

const ERRORES: Record<string, string> = {
  correo_invalido: 'Revisa el correo.',
  no_aprobado: 'Podrás pedir la app cuando aprobemos tu registro.',
  muchos_intentos: 'Ya pediste varias invitaciones. Escríbenos por WhatsApp y te ayudamos.',
}

const ProbarApp: React.FC = () => {
  const yo = useContext(SesionPublica)
  const google = auth.currentUser?.providerData.some(p => p.providerId === 'google.com')
  const [pedido, setPedido] = useState(yo?.appAndroid?.enviadaAt ? yo.appAndroid.correo : '')
  const [enlace, setEnlace] = useState('')
  const [correo, setCorreo] = useState(yo?.appAndroid?.correo || (google ? auth.currentUser?.email ?? '' : ''))
  const [error, setError] = useState('')
  const [guardando, setGuardando] = useState(false)

  async function pedir(e: React.FormEvent) {
    e.preventDefault()
    const c = correo.trim().toLowerCase()
    if (!/^\S+@\S+\.\S+$/.test(c) || c.length > 120) { setError('Revisa el correo.'); return }
    if (!yo) return
    setError(''); setGuardando(true)
    const r = await invitarApp(c)
    setGuardando(false)
    if (!r.ok) { setError(ERRORES[r.error ?? ''] ?? 'No pudimos enviar la invitación. Inténtalo de nuevo.'); return }
    setEnlace(r.enlace?.startsWith('https://') ? r.enlace : ''); setPedido(c)
    window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
  }
  const portal = <button type="button" className={pedido ? 'cta lin' : 'tx-p'} onClick={() => navigate('/inicio')}>Ir a mi portal</button>
  return (
    <PantallaIngreso rol="seller" volver>
      {pedido ? <>
        <div className="gran" aria-hidden="true">📱</div><h2 role="heading" aria-level={1}>Te enviamos la invitación</h2>
        <p role="status">Llegará a <b>{pedido}</b> en unos minutos. Si no la ves, revisa la carpeta de spam.</p>
        <ol className="li-p"><li>Abre el correo en tu celular Android.</li><li>Toca el enlace y entra con ese mismo correo.</li><li>Instala la app. Tu celular te pedirá permiso porque está en prueba.</li><li>Entra {google ? 'con Google' : 'con WhatsApp'}, igual que aquí.</li></ol>
        {enlace && <a className="cta" href={enlace} target="_blank" rel="noopener noreferrer">Abrir la invitación en este celular</a>}
        <a className="cta wa" href={enlaceWhatsapp('Hola, necesito ayuda para instalar la app de TunayWasi')} target="_blank" rel="noopener noreferrer">Ayúdenme a instalarla</a>
        {portal}<button type="button" className="tx-p" onClick={() => setPedido('')}>Cambiar el correo</button>
      </> : <>
        <h2 role="heading" aria-level={1}>Prueba la app en tu Android</h2><p>Está en prueba. Si prefieres, puedes seguir usando la web: tienes lo mismo en las dos.</p>
        <form className="camp" noValidate onSubmit={e => void pedir(e)}>
          <label htmlFor="cor-app">Correo de Google de tu celular</label>
          <input id="cor-app" type="email" autoComplete="email" placeholder="nombre@gmail.com" value={correo} onChange={e => setCorreo(e.target.value)} />
          <p className="err-p" role="alert">{error}</p>
          <button className="cta" disabled={guardando}>{guardando ? 'Enviando…' : 'Pedir mi invitación'}</button>
        </form>
        <p className="mini"><b>¿No recuerdas tu correo?</b> Abre Play Store y toca tu foto, arriba a la derecha. Ahí aparece.</p><p className="mini">¿Tienes iPhone? Usa la web desde tu navegador.</p>{portal}
      </>}
    </PantallaIngreso>
  )
}

export default ProbarApp

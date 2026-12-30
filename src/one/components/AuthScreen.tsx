// /login · Ingresar o crear la cuenta con Google o WhatsApp, sin contraseña.
// Primero se entra; solo si la cuenta es nueva se pregunta qué quiere hacer y, con WhatsApp, su nombre.
// Mockup: tunay-wasi-docs/static/mockups/screens/landing-ingreso.html
import React, { useContext, useEffect, useRef, useState } from 'react'
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore'
import { signInWithCustomToken } from 'firebase/auth'
import { auth, db } from '@/shared/firebase'
import { estadoHistorial, navigate } from '@/router'
import { completarRegistroGoogle, loginConGoogle, logout } from '../authService'
import { fetchUsuario } from '../service'
import type { RolONE } from '../types'
import { setAnalyticsUser, track } from '../analytics'
import { completarOnboarding, esRutaInformativa, EVENTO_PERFIL_ACTUALIZADO, useOnboardingTracking } from '../onboarding'
import type { FlujoOnboarding, PasoOnboarding } from '../onboarding'
import { irTrasAcceso, leerRetorno, limpiarConfirmacion, limpiarRetorno, marcarConfirmacionPendiente } from '../retorno'
import { featuresCargadas, useEnEspera, useEnLista, useFeatures, useIngresoWhatsapp } from '../features'
import { cuposLibres, useLandingCifras } from '../landingCifras'
import { celularPeru } from '../invitaciones'
import { Ir } from '../publicas/Marco'
import { SesionPublica, enlaceWhatsapp } from '../publicas/sesion'
import { PantallaIngreso } from '../publicas/PantallaIngreso'
import IngresoWhatsapp, { llamarWa } from './IngresoWhatsapp'
import type { IngresoListo, SesionEntrante } from './IngresoWhatsapp'
import ListaEspera, { InvitarApp, PasosRegistro } from './ListaEspera'

type Rol = 'seller' | 'buyer_b2c' | 'buyer_b2b'
/** numero y codigo son WhatsApp; otp es la variante en que nosotros enviamos el código. */
type Paso = 'inicio' | 'numero' | 'codigo' | 'otp' | 'google' | 'cargando' | 'rol' | 'datos' | 'estado'
/** Antes de tener sesión se puede ir y volver con el botón atrás del celular. */
const SIN_SESION: Paso[] = ['inicio', 'numero', 'codigo', 'otp']

const ROLES: Record<Rol, [string, string, string]> = {
  seller: ['🌱', 'Quiero vender mi café', 'Soy caficultor o caficultora'],
  buyer_b2c: ['☕', 'Quiero comprar para mí', 'Para mi casa o mi familia'],
  buyer_b2b: ['🏪', 'Quiero comprar para mi negocio', 'Cafetería, tostaduría o tienda'],
}
const FLUJO: Record<Rol, FlujoOnboarding> = { seller: 'caficultor', buyer_b2c: 'b2c', buyer_b2b: 'b2b' }
const EMBUDO: Partial<Record<Paso, PasoOnboarding>> = { inicio: 'bienvenida', numero: 'bienvenida', codigo: 'cuenta', otp: 'cuenta', rol: 'quien_eres', datos: 'identidad' }

// Lo elegido se guarda en la pestaña: así recargar, o volver desde WhatsApp, no pierde nada
const K_ROL = 'one_rol_intencion'
const K_WA = 'tw_wa_sesion'
const leer = (k: string) => { try { return sessionStorage.getItem(k) } catch { return null } }
const guardar = (k: string, v: string | null) => { try { v === null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v) } catch { /* sin almacenamiento */ } }

function rolDeUrl(): Rol | null {
  const r = new URLSearchParams(window.location.search).get('rol')
  return r === 'productor' || r === 'seller' ? 'seller' : r === 'negocio' || r === 'buyer_b2b' ? 'buyer_b2b' : r === 'buyer_b2c' ? 'buyer_b2c' : null
}
function rolGuardado(): Rol | null {
  const r = leer(K_ROL)
  return r && r in ROLES ? r as Rol : null
}
interface WaGuardado { telefono: string; sesion: SesionEntrante | null }
function waGuardado(): WaGuardado | null {
  try {
    const g = JSON.parse(leer(K_WA) ?? 'null') as { telefono: string; codigo?: string; secreto?: string; fin?: number; simulado?: boolean } | null
    if (!g?.telefono) return null
    const quedan = Math.floor(((g.fin ?? 0) - Date.now()) / 1000)
    return { telefono: g.telefono, sesion: g.codigo && g.secreto && quedan > 0 ? { codigo: g.codigo, secreto: g.secreto, expiraEnSeg: quedan, simulado: g.simulado } : null }
  } catch { return null }
}
const guardarWa = (telefono: string, s: SesionEntrante | null) => guardar(K_WA, JSON.stringify(s ? { telefono, codigo: s.codigo, secreto: s.secreto, fin: Date.now() + s.expiraEnSeg * 1000, simulado: s.simulado } : { telefono }))

const entroConGoogle = () => !!auth.currentUser?.providerData.some(p => p.providerId === 'google.com')

const ERRORES: Record<string, string> = {
  'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permítela para esta página e intenta de nuevo.',
  'auth/unauthorized-domain': 'Google no está disponible en esta dirección. Entra con WhatsApp.',
  'auth/network-request-failed': 'No hay conexión. Revisa tu internet e intenta de nuevo.',
  'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
}

interface Props {
  mensajePrevia?: string
  /** Lo calcula AppONE: con sesión y sin rol falta registrarse; con rol, solo falta la despedida. */
  pasoInicial?: 'inicio' | 'cargando' | 'rol' | 'estado'
  /** Cuenta de caficultor sin su bloque `caficultor` (registro a medias). */
  completarSeller?: boolean
  /** El carrito tiene lotes mayoristas: solo se puede registrar una empresa. */
  soloRolB2B?: boolean
}

const AuthScreen: React.FC<Props> = ({ mensajePrevia, pasoInicial = 'inicio', completarSeller = false, soloRolB2B = false }) => {
  const { b2b } = useFeatures()
  const enLista = useEnLista()
  const enEspera = useEnEspera()
  const entrante = useIngresoWhatsapp() === 'entrante'
  const lleno = cuposLibres(useLandingCifras()) === 0

  const [wa] = useState(waGuardado)
  const [paso, setPaso] = useState<Paso>(() => {
    if (pasoInicial !== 'inicio') return pasoInicial
    const p = estadoHistorial().paso as Paso | undefined
    return p === 'codigo' && !wa?.sesion ? 'numero' : p && SIN_SESION.includes(p) && p !== 'otp' ? p : 'inicio'
  })
  const yo = useContext(SesionPublica)
  const [elegido, setRol] = useState<Rol | null>(() => {
    const deUrl = rolDeUrl()
    if (deUrl) { guardar(K_ROL, deUrl); return deUrl }
    // Quien llega desde cero no arrastra lo que eligió otra vez en la misma pestaña
    if (pasoInicial === 'inicio' && !estadoHistorial().paso) { guardar(K_ROL, null); return null }
    return rolGuardado()
  })
  // Al recargar la despedida, el rol y el nombre salen de la cuenta
  const rol = elegido ?? (yo?.rol && yo.rol in ROLES ? yo.rol as Rol : null)
  const [telefono, setTelefono] = useState(wa?.telefono ?? '')
  const [sesion, setSesion] = useState<SesionEntrante | null>(wa?.sesion ?? null)
  const [codigo, setCodigo] = useState('')
  const [nombre, setNombre] = useState('')
  const [negocio, setNegocio] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [ocupado, setOcupado] = useState(false)
  const intentado = useRef(false)
  const panel = useRef<HTMLDivElement>(null)

  // ── Pasos e historial ──
  function avanzar(p: Paso) {
    if (p !== paso && !auth.currentUser) {
      const h = estadoHistorial()
      window.history.pushState({ ...h, paso: p, n: (h.n ?? 0) + 1 }, '')
    }
    setError(null); setPaso(p)
  }
  useEffect(() => {
    const alVolver = () => {
      if (!window.location.pathname.startsWith('/login') || auth.currentUser) return
      const p = (estadoHistorial().paso as Paso | undefined) ?? 'inicio'
      setError(null)
      setPaso(x => !SIN_SESION.includes(x) || p === x ? x : p === 'codigo' && !waGuardado()?.sesion ? 'numero' : p)
    }
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  }, [])
  useEffect(() => {
    if (pasoInicial !== 'cargando' && pasoInicial !== 'inicio') setPaso(p => p === 'cargando' && !ocupado ? pasoInicial : p)
  }, [pasoInicial, ocupado])
  useEffect(() => { if (completarSeller) { setRol('seller'); setPaso(p => p === 'cargando' ? p : 'estado') } }, [completarSeller])
  useEffect(() => { window.scrollTo(0, 0); panel.current?.querySelector<HTMLElement>('input')?.focus({ preventScroll: true }) }, [paso])

  useOnboardingTracking(EMBUDO[paso] ?? null, rol ? FLUJO[rol] : 'desconocido', auth.currentUser && entroConGoogle() ? 'google' : 'whatsapp', error)

  // ── Entrar ──
  function entrar(r: RolONE, quien?: string) {
    setAnalyticsUser(auth.currentUser?.uid ?? '', r)
    track('login_exitoso', { rolUsuario: r })
    guardar(K_WA, null); guardar(K_ROL, null)
    limpiarConfirmacion()
    window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
    irTrasAcceso(r, false, quien)
  }

  // Se abre dentro del toque: si no, el navegador bloquea la ventana de Google
  function conGoogle() {
    if (ocupado) return
    setError(null); setOcupado(true); setPaso('google')
    loginConGoogle().then(async ({ uid, esNuevo }) => {
      if (esNuevo) { intentado.current = false; setPaso('rol'); return }
      setPaso('cargando')
      const u = await fetchUsuario(uid)
      entrar(u.rol, u.nombre)
    }).catch((e: unknown) => {
      const c = (e as { code?: string }).code ?? ''
      setPaso('inicio')
      if (c === 'auth/popup-closed-by-user' || c === 'auth/cancelled-popup-request') return
      console.error('[AuthScreen] Google', e)
      setError(ERRORES[c] ?? 'No pudimos entrar con Google. Intenta de nuevo.')
    }).finally(() => setOcupado(false))
  }

  /** Sirve para entrar y para registrarse: el servidor dice si la cuenta es nueva. */
  async function pedirCodigo() {
    const cel = celularPeru(telefono)
    if (!cel) { setError('El celular debe tener 9 números y empezar con 9.'); return }
    setError(null); setOcupado(true)
    try {
      const d = await llamarWa('init-login', { telefono: cel })
      if (!d.ok) {
        setSesion(null); setPaso('numero')
        setError(d.error === 'muchos_intentos' ? 'Pediste muchos códigos. Espera 10 minutos o entra con Google.'
          : d.error === 'whatsapp_no_enviado' ? 'No pudimos enviarte el código por WhatsApp. Intenta en unos minutos o entra con Google.'
          : d.error === 'solo_prueba' ? 'Ambiente de prueba: usa un celular 900 000 y tres números más.'
          : 'No pudimos sacar tu código. Intenta de nuevo.')
        return
      }
      setTelefono(cel)
      if (d.modo === 'entrante') {
        const s = { codigo: String(d.codigo), secreto: String(d.secreto), expiraEnSeg: Number(d.expiraEnSeg) || 180, simulado: d.simulado === true }
        guardarWa(cel, s); setSesion(s); avanzar('codigo')
      } else { guardarWa(cel, null); setCodigo(''); avanzar('otp') }
    } catch (e) {
      console.error('[AuthScreen] código', e)
      setSesion(null); setPaso('numero'); setError('No pudimos sacar tu código. Intenta de nuevo.')
    } finally { setOcupado(false) }
  }

  async function conWhatsapp({ token, rol: suyo, esNuevo }: IngresoListo) {
    marcarConfirmacionPendiente()   // antes de tener sesión: AppONE no redirige
    try { await signInWithCustomToken(auth, token) } catch (e) { limpiarConfirmacion(); throw e }
    guardar(K_WA, null)
    if (suyo && !esNuevo) {
      const u = await fetchUsuario(auth.currentUser!.uid).catch(() => null)
      entrar(suyo as RolONE, u?.nombre)
      return
    }
    const antes = await getDoc(doc(db, 'one_usuarios', auth.currentUser!.uid)).catch(() => null)
    setNombre(n => n || String(antes?.data()?.nombre ?? ''))
    window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
    intentado.current = false
    setPaso('rol')
  }

  async function confirmarOtp(e: React.FormEvent) {
    e.preventDefault()
    setError(null); setOcupado(true)
    try {
      const r = await llamarWa('verify-login', { telefono, codigo: codigo.trim().toUpperCase() })
      if (r.ok && typeof r.token === 'string') await conWhatsapp({ token: r.token, rol: (r.rol as string | null) ?? null, esNuevo: r.esNuevo === true })
      else setError(r.error === 'expirado' ? 'El código venció. Vuelve y pide uno nuevo.' : 'Código incorrecto. Revisa el mensaje en tu WhatsApp.')
    } catch (err) {
      console.error('[AuthScreen] otp', err)
      setError('No pudimos confirmar el código. Intenta de nuevo.')
    } finally { setOcupado(false) }
  }

  // ── Registrarse ──
  function elegir(r: Rol) {
    guardar(K_ROL, r); setRol(r); setError(null)
    const suNombre = entroConGoogle() ? auth.currentUser?.displayName?.trim() ?? '' : ''
    if (suNombre) setNombre(n => n || suNombre)
    if (suNombre && r !== 'buyer_b2b') void registrar(r, suNombre, '')
    else setPaso('datos')
  }
  // Quien ya dijo qué quiere (landing, tarjeta o carrito) no lo elige otra vez. Se intenta una sola vez.
  useEffect(() => {
    if (paso !== 'rol' || intentado.current) return
    const r = soloRolB2B ? 'buyer_b2b' : rol
    if (!r) return
    if (r === 'buyer_b2b' && !b2b) { if (featuresCargadas()) { intentado.current = true; setRol(null) } return }
    intentado.current = true
    elegir(r)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, rol, b2b, soloRolB2B])

  async function registrar(r: Rol, nom: string, neg: string) {
    setError(null); setOcupado(true); setPaso('cargando')
    marcarConfirmacionPendiente()
    const google = entroConGoogle()
    try {
      const user = auth.currentUser
      if (!user) throw new Error('sin_sesion')
      if (google) await completarRegistroGoogle(user.uid, nom, user.email ?? '', r)
      await setDoc(doc(db, 'one_usuarios', user.uid), {
        uid: user.uid, rol: r, nombre: nom, updatedAt: serverTimestamp(),
        ...(r === 'buyer_b2b' ? {
          negocio: { nombreLocal: neg, distritoLocal: '', etapa: 'planificando', pedidoIds: [] },
          empresa: { estadoAprobacion: 'PENDING_APPROVAL', solicitudAt: serverTimestamp() },
        } : {}),
        // Los datos de la finca se completan en /mi-finca
        ...(r === 'seller' && !google ? { caficultor: { region: '', distrito: '', altitudMsnm: 0, historia: '', foto: '', activo: false } } : {}),
      }, { merge: true })
      guardar(K_ROL, null); guardar('one_google_pending_registro', null)
      setAnalyticsUser(user.uid, r)
      completarOnboarding(user.uid, r, FLUJO[r], google ? 'google' : 'whatsapp')
      try { localStorage.setItem('one_portal_badge', '1') } catch { /* sin almacenamiento */ }
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPaso('estado')
    } catch (e) {
      console.error('[AuthScreen] registro', e)
      limpiarConfirmacion()
      setPaso('datos'); setError('No pudimos crear tu cuenta. Intenta de nuevo.')
    } finally { setOcupado(false) }
  }
  function enviarDatos(e: React.FormEvent) {
    e.preventDefault()
    if (nombre.trim().length < 3) { setError('Escribe tu nombre y apellido.'); return }
    if (rol === 'buyer_b2b' && !negocio.trim()) { setError('Escribe el nombre del negocio.'); return }
    if (rol) void registrar(rol, nombre.trim(), negocio.trim())
  }
  async function otraCuenta() {
    limpiarConfirmacion(); guardar(K_ROL, null)
    await logout().catch(() => { /* ya sin sesión */ })
    setRol(rolDeUrl()); setNombre(''); setNegocio(''); setError(null); setPaso('inicio')
  }

  /** Una cuenta a medias no puede abrir el portal: primero se crea su bloque vacío, como en el alta. */
  async function irAlPortal() {
    if (completarSeller) {
      try {
        await setDoc(doc(db, 'one_usuarios', auth.currentUser!.uid), {
          caficultor: { region: '', distrito: '', altitudMsnm: 0, historia: '', foto: '', activo: false }, updatedAt: serverTimestamp(),
        }, { merge: true })
      } catch (e) {
        console.error('[AuthScreen] completar caficultor', e)
        setError('No pudimos abrir tu portal. Inténtalo de nuevo.')
        return
      }
      limpiarConfirmacion()
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))   // AppONE lleva al portal al verlo completo
      return
    }
    limpiarConfirmacion()
    // El botón dice «Ir a mi portal» o «Empezar a comprar»: no se regresa a Soporte ni a una guía
    const r = leerRetorno()?.split('?')[0]
    if (r && esRutaInformativa(r) && !r.startsWith('/caficultor/')) limpiarRetorno()
    irTrasAcceso(rol, true)
  }

  // ── Pantalla ──
  if (paso === 'estado' && enEspera) return <ListaEspera rechazado={false} nombre={nombre || yo?.nombre} rol={rol ?? undefined} />

  const aviso = <p className="err-p" role="alert">{error}</p>
  const otra = <button type="button" className="tx-p" disabled={ocupado} onClick={() => void otraCuenta()}>Usar otra cuenta</button>
  const deCaf = rol === 'seller'
  const titulo = !rol ? 'Ingresa o crea tu cuenta' : deCaf ? (enLista && lleno ? 'Anótate para la segunda etapa' : 'Crea tu cuenta de caficultor') : enLista ? 'Únete a la lista de espera' : 'Entra para comprar'
  const primer = (nombre || yo?.nombre || '').trim().split(' ')[0]

  const PASOS: Record<Paso, () => React.ReactNode> = {
    inicio: () => <>
      <h2>{titulo}</h2><p>Sin contraseña. Si ya tienes cuenta, entras a la tuya.</p>
      {mensajePrevia && <div className="aviso" role="status">{mensajePrevia}</div>}
      {aviso}
      <button type="button" className="cta goo" disabled={ocupado} onClick={conGoogle}>Continuar con Google</button>
      <button type="button" className="cta wa" disabled={ocupado} onClick={() => avanzar('numero')}>Continuar con WhatsApp</button>
      <p className="mini">Al continuar aceptas los <Ir href="/terminos">Términos</Ir> y la <Ir href="/privacidad">Privacidad de datos</Ir>.</p>
      <p className="mini ayu">¿No puedes entrar? <a href={enlaceWhatsapp('Hola, no puedo ingresar a TunayWasi')} target="_blank" rel="noopener noreferrer">Escríbenos</a></p>
    </>,
    numero: () => <>
      <h2>Tu número de WhatsApp</h2><p>{entrante ? 'Lo confirmarás con un mensaje. No tiene costo para ti.' : 'Te enviaremos un código para confirmarlo.'}</p>
      <form className="camp" noValidate onSubmit={e => { e.preventDefault(); void pedirCodigo() }}>
        <label htmlFor="tel">Celular</label><input id="tel" type="tel" inputMode="numeric" autoComplete="tel-national" placeholder="900 000 000" value={telefono} onChange={e => setTelefono(e.target.value)} aria-invalid={!!error} />
        {aviso}<button className="cta wa" disabled={ocupado}>{ocupado ? 'Un momento…' : 'Continuar'}</button>
      </form>
      <button type="button" className="tx-p" onClick={conGoogle}>Entrar con Google</button>
    </>,
    codigo: () => sesion && <IngresoWhatsapp telefono={telefono} sesion={sesion} onListo={conWhatsapp} onOtroCodigo={pedirCodigo} onCambiarNumero={() => avanzar('numero')} onGoogle={conGoogle} />,
    otp: () => <>
      <h2>Revisa tu WhatsApp</h2><p>Enviamos un código al <b>{telefono}</b>.</p>
      <form className="camp" noValidate onSubmit={e => void confirmarOtp(e)}>
        <label htmlFor="cod">Código</label><input id="cod" autoComplete="one-time-code" maxLength={13} placeholder="CAFE-XXXXXXXX" value={codigo} onChange={e => setCodigo(e.target.value)} />
        {aviso}<button className="cta" disabled={ocupado || codigo.trim().length < 9}>{ocupado ? 'Confirmando…' : 'Confirmar código'}</button>
      </form>
      <button type="button" className="tx-p" onClick={() => avanzar('numero')}>Cambiar número</button>
    </>,
    google: () => <div role="status"><h2>Elige tu cuenta de Google</h2><p>Se abrió una ventana de Google. Cuando elijas tu cuenta, seguimos aquí.</p><div className="gira" aria-hidden="true" /></div>,
    cargando: () => <div role="status"><h2>Un momento…</h2><p>Estamos preparando tu cuenta.</p><div className="gira" aria-hidden="true" /></div>,
    rol: () => <>
      <h2>Es tu primera vez aquí. ¿Qué quieres hacer?</h2><p>Así te mostramos lo que necesitas.</p>{aviso}
      <div className="ops-p">{(Object.keys(ROLES) as Rol[]).filter(r => (r !== 'buyer_b2b' || b2b) && (!soloRolB2B || r === 'buyer_b2b')).map(r => (
        <button key={r} type="button" onClick={() => { intentado.current = true; elegir(r) }}><span aria-hidden="true">{ROLES[r][0]}</span><span><b>{ROLES[r][1]}</b>{ROLES[r][2]}</span></button>))}</div>
      {otra}
    </>,
    datos: () => <>
      <h2>{rol === 'buyer_b2b' ? 'Tu negocio' : '¿Cómo te llamas?'}</h2><p>{entroConGoogle() ? 'Tu correo ya está confirmado.' : 'Tu número ya está confirmado.'}</p>
      <form className="camp" noValidate onSubmit={enviarDatos}>
        <label htmlFor="nom">Nombre y apellido</label><input id="nom" autoComplete="name" maxLength={120} value={nombre} onChange={e => setNombre(e.target.value)} />
        {rol === 'buyer_b2b' && <><label htmlFor="neg">Nombre del negocio</label><input id="neg" autoComplete="organization" maxLength={120} value={negocio} onChange={e => setNegocio(e.target.value)} /></>}
        {aviso}<button className="cta" disabled={ocupado}>Crear mi cuenta</button>
      </form>
      {!soloRolB2B && <button type="button" className="tx-p" onClick={() => { intentado.current = true; setRol(null); guardar(K_ROL, null); setError(null); setPaso('rol') }}>Elegir otra opción</button>}
      {otra}
    </>,
    estado: () => <>
      <div className="gran" aria-hidden="true">🎉</div><h2>¡Ya puedes entrar{primer && `, ${primer}`}!</h2>
      <p>{deCaf ? 'Completa tu finca, valida tu DNI y publica tu primer lote.' : 'Elige tu café y paga seguro.'}</p>
      <PasosRegistro rol={rol ?? undefined} aprobado />{aviso}
      <button type="button" className="cta" onClick={() => void irAlPortal()}>{deCaf ? 'Ir a mi portal' : 'Empezar a comprar'}</button>
      {deCaf && <InvitarApp onAbrir={() => { limpiarConfirmacion(); navigate('/probar-app') }} />}
    </>,
  }
  return <PantallaIngreso rol={rol} volver={SIN_SESION.includes(paso)}><div ref={panel}>{PASOS[paso]()}</div></PantallaIngreso>
}

export default AuthScreen

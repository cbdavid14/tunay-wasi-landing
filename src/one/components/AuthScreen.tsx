/**
 * AuthScreen.tsx — Login para TunayWasi ONE
 * Opciones: Google Sign-In + WhatsApp OTP (iter.26 — sin email/contraseña en la UI)
 */
import React, { useState, useEffect, useRef } from 'react'
import { navigate } from '@/router'
import { getAuth } from 'firebase/auth'
import { loginConGoogle, logout } from '../authService'
import { fetchUsuario } from '../service'
import type { RolONE } from '../types'
import { track, setAnalyticsUser } from '../analytics'
import { completarOnboarding, EVENTO_PERFIL_ACTUALIZADO, useOnboardingTracking, type FlujoOnboarding, type PasoOnboarding } from '../onboarding'
import { irTrasAcceso, limpiarConfirmacion, marcarConfirmacionPendiente } from '../retorno'
import { claveRuc, errorFormatoRuc, esDocumentoDuplicado, reservarDocumentos } from '../documentos'
import { consultarRuc } from '../habilitacionTostado'
import { useFeatures, useEnEspera, useIngresoWhatsapp, featuresCargadas } from '../features'
import { celularPeru } from '../invitaciones'
import IngresoWhatsapp, { llamarWa } from './IngresoWhatsapp'
import type { IngresoListo, SesionEntrante } from './IngresoWhatsapp'
import ListaEspera from './ListaEspera'

// iter.26: Solo Google y WhatsApp — sin email/contraseña en la UI.
// 'email_login', 'email_registro', 'reset', 'seleccion_rol', 'seleccion_tipo_cliente' eliminados del tipo (AUTH-01, AUTH-06).
// 'registro_caficultor_identidad' eliminado del tipo (AUTH-03): KYC se captura al publicar primer lote, no en el alta.
type Paso = 'inicio' | 'wa_login' | 'wa_entrante' | 'wa_otp' | 'wa_rol' | 'wa_verificado' | 'seleccion_rol_registro' | 'cuenta_email' | 'datos_persona' | 'datos_negocio' | 'verifica_correo' | 'cargando' | 'cargando_cuenta' | 'abriendo_google' | 'google_loading'

interface Props {
  onSuccess?: () => void
  mensajePrevia?: string
  pasoInicial?: Paso
  /** BUG-REG-04: hay sesión con perfil `seller` sin bloque `caficultor` (alta a medias) → completar Finca + Identidad. */
  completarSeller?: boolean
  /** El carrito tiene lotes mayoristas → solo se permite crear cuenta B2B. */
  soloRolB2B?: boolean
}

/** ¿La sesión actual entró con Google (no con el código de WhatsApp)? */
function entroConGoogle(): boolean {
  return !!getAuth().currentUser?.providerData.some(p => p.providerId === 'google.com')
}

const GOOGLE_PENDING_KEY = 'one_google_pending_registro'

function leerGooglePending() {
  try {
    const raw = sessionStorage.getItem(GOOGLE_PENDING_KEY)
    if (!raw) return null
    const p = JSON.parse(raw) as { uid?: string; nombre?: string; email?: string } | null
    // Un pending sin uid o sin email no es un alta Google válida: se descarta para que
    // no deje al usuario nuevo en modo "Google" (email bloqueado / vacío).
    if (!p || !p.uid || !p.email || !p.email.includes('@')) { limpiarGooglePending(); return null }
    return { uid: p.uid, nombre: p.nombre ?? '', email: p.email }
  } catch { return null }
}

function guardarGooglePending(uid: string, nombre: string, email: string) {
  try { sessionStorage.setItem(GOOGLE_PENDING_KEY, JSON.stringify({ uid, nombre, email })) } catch { /* ok */ }
}

function limpiarGooglePending() {
  try { sessionStorage.removeItem(GOOGLE_PENDING_KEY) } catch { /* ok */ }
}

// AUTH-11c: quien llega por "Soy productor" (/login?rol=productor o legado ?rol=seller) ya dijo
// qué rol tiene. Se recuerda en sessionStorage por si el parámetro se pierde al autenticarse,
// y tras autenticarse se le asigna caficultor sin pasar por "¿Cómo usarás TunayWasi?".
const ROL_INTENCION_KEY = 'one_rol_intencion'

type RolIntencion = 'seller' | 'buyer_b2c' | 'buyer_b2b'

function rolIntencionDesdeUrl(): RolIntencion | null {
  const r = new URLSearchParams(window.location.search).get('rol')
  return r === 'productor' || r === 'seller' ? 'seller'
    : r === 'negocio' || r === 'buyer_b2b' ? 'buyer_b2b'
    : r === 'buyer_b2c' ? 'buyer_b2c' : null
}

function leerRolIntencion(): RolIntencion | null {
  try {
    const r = sessionStorage.getItem(ROL_INTENCION_KEY)
    return r === 'seller' || r === 'buyer_b2c' || r === 'buyer_b2b' ? r : null
  } catch { return null }
}

function guardarRolIntencion(rol: RolIntencion) {
  try { sessionStorage.setItem(ROL_INTENCION_KEY, rol) } catch { /* ok */ }
}

function limpiarRolIntencion() {
  try { sessionStorage.removeItem(ROL_INTENCION_KEY) } catch { /* ok */ }
}

const WA_OTP_KEY = 'one_wa_otp_pending'

function leerWaOtpPending(): { uid: string; rol: RolONE; codigo?: string } | null {
  try {
    const raw = sessionStorage.getItem(WA_OTP_KEY)
    if (!raw) return null
    const p = JSON.parse(raw)
    if (!p?.uid) return null
    return { uid: p.uid, rol: p.rol ?? 'buyer_b2c', codigo: p.codigo }
  } catch { return null }
}

function guardarWaOtpPending(uid: string, rol: RolONE, codigo?: string) {
  try { sessionStorage.setItem(WA_OTP_KEY, JSON.stringify({ uid, rol, codigo })) } catch { /* ok */ }
}

function limpiarWaOtpPending() {
  try { sessionStorage.removeItem(WA_OTP_KEY) } catch { /* ok */ }
}

const AuthScreen: React.FC<Props> = ({ mensajePrevia, pasoInicial = 'inicio', completarSeller = false, soloRolB2B: soloRolB2BPedido = false }) => {
  // Interruptor b2b: con el registro de empresas apagado no se ofrece la opción Negocio.
  const { b2b } = useFeatures()
  const soloRolB2B = soloRolB2BPedido && b2b
  // Si hay datos de Google pending en sessionStorage (sobreviven el remount de onAuthStateChanged),
  // restauramos automáticamente el paso de selección de rol
  const googlePendingGuardado = leerGooglePending()
  const waOtpPendingGuardado = leerWaOtpPending()
  // AUTH-11 fix: leer query param ?rol=negocio para pre-seleccionar B2B desde Footer/LandingCafeVerde
  const rolParamB2B = ['negocio', 'buyer_b2b'].includes(new URLSearchParams(window.location.search).get('rol') ?? '')
  // AUTH-11b: ?rol=productor (o legado ?rol=seller) pre-selecciona caficultor desde Footer
  const rolParam = new URLSearchParams(window.location.search).get('rol')
  const rolParamSeller = rolParam === 'productor' || rolParam === 'seller'
  const pasoRestaurado: Paso = completarSeller ? 'wa_verificado'
    : googlePendingGuardado ? 'seleccion_rol_registro'
    : waOtpPendingGuardado ? 'wa_otp'
    : (pasoInicial ?? 'inicio')

  const [paso, setPaso] = useState<Paso>(pasoRestaurado)
  // AUTH-11c: rol que el usuario ya eligió antes de autenticarse (landings y pie de página).
  // Si entra al login desde cero sin ?rol=, se descarta una intención vieja de la misma pestaña.
  const [rolIntencion] = useState<RolIntencion | null>(() => {
    const desdeUrl = rolIntencionDesdeUrl()
    if (desdeUrl) { guardarRolIntencion(desdeUrl); return desdeUrl }
    if (pasoRestaurado === 'inicio') { limpiarRolIntencion(); return null }
    return leerRolIntencion()
  })
  const autoRolIntentado = useRef(false)
  // GAP-F01-17: P3 (/registro) entra directo al formulario Persona; "Volver" regresa a la página de origen.
  const [entradaDirecta] = useState(pasoInicial === 'cuenta_email')
  function volverAlOrigen() {
    if (window.history.length > 1) window.history.back()
    else navigate('/')
  }
  const [error, setError] = useState<string | null>(null)

  // Google pending — se inicializa desde sessionStorage si el componente se remontó
  const [pendingUid, setPendingUid] = useState<string | null>(googlePendingGuardado?.uid ?? null)
  const [pendingNombre, setPendingNombre] = useState(googlePendingGuardado?.nombre ?? '')
  const [pendingEmail, setPendingEmail] = useState(googlePendingGuardado?.email ?? '')

  // AUTH-11 fix: pre-seleccionar buyer_b2b si llega con ?rol=negocio, o seller si llega con ?rol=seller
  const [rolRegistro, setRolRegistro] = useState<RolONE>(waOtpPendingGuardado?.rol ?? (rolParamB2B ? 'buyer_b2b' : rolParamSeller ? 'seller' : 'buyer_b2c'))
  const [uidRegistrado, setUidRegistrado] = useState<string | null>(waOtpPendingGuardado?.uid ?? null)
  // ?rol=negocio no preselecciona Negocio cuando el interruptor b2b está apagado.
  useEffect(() => {
    if (!b2b && featuresCargadas() && rolRegistro === 'buyer_b2b') setRolRegistro('buyer_b2c')
  }, [b2b, rolRegistro])
  // AUTH-01: distinguir login (usuario existente) de registro (usuario nuevo)
  const [esLoginExistente, setEsLoginExistente] = useState(false)
  // Para Google: si el usuario escoge "Cliente" primero, guardamos el uid y pasamos a cuenta_email
  const [googlePendingTipo, setGooglePendingTipo] = useState(!!googlePendingGuardado)
  // El email solo se bloquea si viene verificado por Google en ESTE alta (uid + email reales).

  // Pending de Google rancio (sesión cerrada u otra cuenta): se descarta y se vuelve al alta por email.
  useEffect(() => {
    if (!googlePendingGuardado) return
    let cancelado = false
    let unsub: (() => void) | undefined
    import('@/shared/firebase').then(({ auth }) => {
      if (cancelado) return
      unsub = auth.onAuthStateChanged(user => {
        if (user && user.uid === googlePendingGuardado.uid) return
        limpiarGooglePending()
        setGooglePendingTipo(false)
        setPendingUid(null)
        setPendingNombre('')
        setPendingEmail('')
      })
    }).catch(() => { /* ok */ })
    return () => { cancelado = true; unsub?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Si AppONE termina de cargar usuarioONE y pasoInicial cambia desde 'cargando', avanzar al paso indicado.
  useEffect(() => {
    if (pasoInicial !== 'cargando') {
      setPaso(p => (p === 'cargando' ? pasoInicial : p))
    }
  }, [pasoInicial])

  // Paso legado 'wa_rol': unificado con 'seleccion_rol_registro'
  useEffect(() => {
    if (paso === 'wa_rol') setPaso('seleccion_rol_registro')
  }, [paso])

  // Si el usuario ya tiene sesión Google en Firebase Auth (sin doc o sin rol en one_usuarios) pero
  // sessionStorage perdió `one_google_pending_registro` (p. ej. nueva pestaña / recarga),
  // hidratar los datos desde auth.currentUser para completar el alta sin confundirlo con WhatsApp OTP.
  useEffect(() => {
    if (googlePendingGuardado || googlePendingTipo || paso !== 'seleccion_rol_registro') return
    let cancelado = false
    import('@/shared/firebase').then(({ auth }) => {
      if (cancelado) return
      const u = auth.currentUser
      const esGoogle = u?.providerData.some(p => p.providerId === 'google.com')
      if (u && !u.isAnonymous && u.email && esGoogle) {
        const nb = u.displayName ?? ''
        guardarGooglePending(u.uid, nb, u.email)
        setPendingUid(u.uid)
        setPendingNombre(nb)
        setPendingEmail(u.email)
        setGooglePendingTipo(true)
      }
    }).catch(() => { /* ok */ })
    return () => { cancelado = true }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso])

  // Si el usuario ya está autenticado pero sin rol → ir directo al selector de rol
  useEffect(() => {
    let cancelado = false
    import('@/shared/firebase').then(({ auth, db }) => {
      if (cancelado) return
      const firebaseUser = auth.currentUser
      if (!firebaseUser) return
      import('firebase/firestore').then(({ doc, getDoc }) => {
        getDoc(doc(db, 'one_usuarios', firebaseUser.uid)).then(snap => {
          if (cancelado) return
          if (snap.exists() && !snap.data()?.rol) {
            setPaso('wa_rol')
          }
        }).catch(() => {})
      })
    }).catch(() => {})
    return () => { cancelado = true }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // BUG-REG-04: si AppONE detecta un seller a medias con este AuthScreen ya montado (p. ej. tras
  // "Ingresar"), se salta a Finca: la cuenta ya existe, solo falta completar el perfil.
  useEffect(() => {
    if (!completarSeller) return
    setRolRegistro('seller')
    // AUTH-03: identidad eliminada del flujo de alta — el seller completa su perfil desde el portal.
    setPaso(p => (p === 'cargando_cuenta') ? p : 'wa_verificado')
  }, [completarSeller])

  // ── Embudo de onboarding (iter.26) — antes de cualquier return (rules of hooks) ──
  const PASO_ONBOARDING: Partial<Record<Paso, PasoOnboarding>> = {
    inicio: 'bienvenida',
    wa_login: 'bienvenida', wa_otp: 'cuenta', wa_entrante: 'cuenta',
    seleccion_rol_registro: 'quien_eres',
    cuenta_email: 'cuenta', datos_persona: 'identidad', datos_negocio: 'empresa',
    verifica_correo: 'confirmacion',
  }
  const flujoDeRol = (r: RolONE): FlujoOnboarding => r === 'buyer_b2b' ? 'b2b' : r === 'seller' ? 'caficultor' : 'b2c'
  const flujoOnb: FlujoOnboarding =
    paso === 'datos_persona' ? 'b2c'
    : paso === 'datos_negocio' ? 'b2b'
    : paso === 'wa_otp' ? flujoDeRol(rolRegistro)
    : (paso === 'cuenta_email' || paso === 'verifica_correo') ? flujoDeRol(rolRegistro)
    : 'desconocido'
  // iter.26: sin flujo email, el método es siempre google o whatsapp
  const metodoOnb = (pendingUid || googlePendingTipo) ? 'google' as const : 'whatsapp' as const
  useOnboardingTracking(PASO_ONBOARDING[paso] ?? null, flujoOnb, metodoOnb, error)

  const isDemo = new URLSearchParams(window.location.search).get('demo') === '1'

  // Form state
  const [nombre, setNombre] = useState('')

  const [cargando, setCargando] = useState(false)
  // WhatsApp OTP (B2C/B2B — iter.20)
  const [, setCodigoWa] = useState(waOtpPendingGuardado?.codigo ?? '')
  const [codigoIngresado, setCodigoIngresado] = useState('')
  function generarCodigoWa() {
    // Regla 3: 8 hex chars → 4 294 967 296 combinaciones; single-use + expira 3 min (validado en Lambda)
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
    return `CAFE-${hex}`
  }

  // ── WhatsApp sin costo: la persona nos envía el código (IngresoWhatsapp) ──
  const entrante = useIngresoWhatsapp() === 'entrante'
  const [sesionWa, setSesionWa] = useState<SesionEntrante | null>(null)
  const [volverWa, setVolverWa] = useState<Paso>('wa_login')

  /** Pide el código. Sirve para entrar y para registrarse: el servidor decide si la cuenta es nueva. */
  async function pedirCodigoWa(desde: Paso) {
    const cel = celularPeru(telefono)
    if (!cel) { setError('El celular debe tener 9 números y empezar con 9.'); return }
    setError(null)
    setCargando(true)
    try {
      const d = await llamarWa('init-login', { telefono: cel })
      if (!d.ok) {
        setSesionWa(null); setPaso(desde)
        setError(d.error === 'muchos_intentos' ? 'Pediste muchos códigos. Espera 10 minutos o entra con Google.'
          : d.error === 'whatsapp_no_enviado' ? 'No pudimos enviarte el código por WhatsApp. Intenta de nuevo en unos minutos o entra con Google.'
          : 'No se pudo iniciar la verificación. Intenta de nuevo.')
        return
      }
      setTelefono(cel)
      if (d.modo === 'entrante') {
        setVolverWa(desde)
        setSesionWa({ codigo: String(d.codigo), secreto: String(d.secreto), expiraEnSeg: Number(d.expiraEnSeg) || 180 })
        setPaso('wa_entrante')
      } else {
        setEsLoginExistente(true)
        marcarConfirmacionPendiente()
        setPaso('wa_otp')
      }
    } catch (e) {
      console.error('[AuthScreen] pedirCodigoWa:', e)
      setSesionWa(null); setPaso(desde)
      setError('No se pudo iniciar la verificación. Intenta de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  async function entrarConWhatsapp({ token, rol, esNuevo }: IngresoListo) {
    const { auth } = await import('@/shared/firebase')
    const { signInWithCustomToken } = await import('firebase/auth')
    marcarConfirmacionPendiente()
    await signInWithCustomToken(auth, token)
    window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
    if (rol && !esNuevo) {
      setRolRegistro(rol as RolONE)
      setAnalyticsUser(auth.currentUser?.uid ?? '', rol as RolONE)
      track('login_exitoso', { rolUsuario: rol as RolONE })
      limpiarConfirmacion()
      redirigirSegunRol(rol as RolONE)
    } else if (volverWa === 'cuenta_email' && rolRegistro !== 'admin') {
      // Ya escribió su nombre y eligió cómo usará TunayWasi
      await asignarRolWhatsApp(rolRegistro as RolIntencion)
    } else setPaso('seleccion_rol_registro')
  }

  async function triggerWaOtp(nombreRegistro: string, telefonoRegistro: string, rolOtp: RolONE, extraData?: Record<string, unknown>) {
    const codigo = generarCodigoWa()
    setCodigoWa(codigo)
    marcarConfirmacionPendiente()
    setCargando(true)
    try {
      const { auth, db } = await import('@/shared/firebase')
      const { signOut, signInAnonymously } = await import('firebase/auth')
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
      await signOut(auth).catch(() => {})
      const cred = await signInAnonymously(auth)
      const uid = cred.user.uid
      const idToken = await cred.user.getIdToken()
      const checkRes = await fetch(
        `${import.meta.env.VITE_LAMBDA_WA_URL}/wa/check-phone?telefono=${encodeURIComponent(telefonoRegistro.trim())}`,
        { headers: { Authorization: `Bearer ${idToken}` } }
      ).catch(() => null)
      if (checkRes?.ok) {
        const { disponible } = await checkRes.json() as { disponible: boolean }
        if (!disponible) {
          await signOut(auth).catch(() => {})
          limpiarConfirmacion()
          setError('Este número de WhatsApp ya tiene una cuenta. Inicia sesión en lugar de registrarte.')
          return
        }
      }
      guardarWaOtpPending(uid, rolOtp, codigo)
      setUidRegistrado(uid)
      await setDoc(doc(db, 'one_usuarios', uid), {
        uid,
        nombre: nombreRegistro.trim(),
        telefono: telefonoRegistro.trim(),
        rol: rolOtp,
        telefonoVerificado: false,
        codigoWa: codigo,
        codigoWaExpira: new Date(Date.now() + 3 * 60 * 1000),
        ...extraData,
        updatedAt: serverTimestamp(),
      }, { merge: true })
      // Enviar el código al teléfono del usuario vía WhatsApp (fire-and-forget)
      fetch(`${import.meta.env.VITE_LAMBDA_WA_URL}/wa/send-otp`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${idToken}` },
      }).catch(() => {})
      setPaso('wa_otp')
    } catch (e) {
      console.error('[AuthScreen] error WA OTP init:', e)
      limpiarWaOtpPending()
      limpiarConfirmacion()
      setError('No se pudo iniciar la verificación. Intenta de nuevo.')
    } finally {
      setCargando(false)
    }
  }

  // Datos adicionales post-registro
  const [telefono, setTelefono] = useState('')
  const [ruc, setRuc] = useState('')
  // 'manual': SUNAT no respondió; la razón social se escribe a mano y se valida antes de aprobar.
  const [rucEstado, setRucEstado] = useState<'idle' | 'checking' | 'ok' | 'manual' | 'inactivo' | 'err'>('idle')
  const [razonSocial, setRazonSocial] = useState('')
  const rucUsable = rucEstado === 'ok' || (rucEstado === 'manual' && razonSocial.trim().length >= 3)
  // AUTH-03: datos finca eliminados del alta — se capturan en /mi-finca tras registro.

  const inputStyle: React.CSSProperties = {
    width: '100%', boxSizing: 'border-box',
    padding: '10px 12px', borderRadius: 8,
    border: '1px solid #2a2a2a',
    fontSize: 16, fontFamily: 'Montserrat, sans-serif',
    color: '#f4ece1', background: '#1a1a1a',
    outline: 'none', marginBottom: 14,
  }

  function traducirError(code: string): string {
    const map: Record<string, string> = {
      'auth/user-not-found': 'No encontramos una cuenta con ese email.',
      'auth/wrong-password': 'Contraseña incorrecta.',
      'auth/email-already-in-use': 'Ya existe una cuenta con ese email. ¿Quieres iniciar sesión?',
      'auth/invalid-email': 'El email no es válido.',
      'auth/weak-password': 'La contraseña debe tener al menos 8 caracteres e incluir 1 número.',
      'auth/too-many-requests': 'Demasiados intentos. Espera unos minutos.',
      'auth/invalid-credential': 'Email o contraseña incorrectos.',
      'auth/popup-blocked': 'El navegador bloqueó la ventana de Google. Permite popups para este sitio e intenta de nuevo.',
      'auth/unauthorized-domain': 'Este dominio no está autorizado para iniciar sesión con Google.',
    }
    return map[code] ?? 'Ocurrió un error. Intenta de nuevo.'
  }

  // Destino tras login: regla única compartida con AppONE (carrito → returnTo → portal del rol)
  function redirigirSegunRol(rol: RolONE) {
    irTrasAcceso(rol, false)
  }

  // AUTH-03: KYC file inputs (refCafDni, refCafSelfie, handleCafFileChange) eliminados.
  // La captura de DNI + selfie se realiza en el portal del caficultor, solo al publicar el primer lote.

  // ── Google ──────────────────────────────────────────────────────────────────

  // Ejecutar signInWithPopup directamente dentro del click del usuario para mantener
  // la activación del navegador y evitar bloqueos de popup por disparo diferido en useEffect.
  function handleGoogle() {
    if (cargando) return
    setError(null)
    setCargando(true)
    setPaso('abriendo_google')
    loginConGoogle().then(async ({ uid, esNuevo, nombre: nb, email: em }) => {
      // Guardar pending sin ninguna condición — onAuthStateChanged puede desmontar
      // este componente en cualquier momento y el nuevo AuthScreen necesita estos datos.
      if (esNuevo) {
        guardarGooglePending(uid, nb, em)
        setPendingUid(uid)
        setPendingNombre(nb)
        setPendingEmail(em)
        setGooglePendingTipo(true)
      }
      // google_loading — mínimo 1.5s
      setPaso('google_loading')
      await new Promise(r => setTimeout(r, 1500))
      // cargando_cuenta — mínimo 1s
      setPaso('cargando_cuenta')
      const minDelay = new Promise(r => setTimeout(r, 1000))
      if (esNuevo) {
        await minDelay
        setPaso('seleccion_rol_registro')
      } else {
        const [u] = await Promise.all([fetchUsuario(uid), minDelay])
        setAnalyticsUser(uid, u.rol)
        track('login_exitoso', { rolUsuario: u.rol })
        redirigirSegunRol(u.rol)
      }
    }).catch((e: unknown) => {
      const code = (e as { code?: string }).code ?? ''
      console.error('[AuthScreen] Google login error:', code, e)
      if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
        setPaso('inicio'); return
      }
      setError(traducirError(code))
      setPaso('inicio')
    }).finally(() => {
      setCargando(false)
    })
  }


  // AUTH-01 iter.26: handleEmailLogin, handleEmailRegistro y handleReset eliminados.
  // Solo Google y WhatsApp — sin email/contraseña en la UI ni en handlers internos.
  // Para recuperar acceso a cuentas con email, usar el flujo de Google (mismo email).

  // onSnapshot para detectar verificación de teléfono via Lambda
  useEffect(() => {
    if (paso !== 'wa_otp' || !uidRegistrado || isDemo) return
    let unsub: (() => void) | undefined
    ;(async () => {
      const { db } = await import('@/shared/firebase')
      const { doc, onSnapshot } = await import('firebase/firestore')
      unsub = onSnapshot(doc(db, 'one_usuarios', uidRegistrado), snap => {
        const data = snap.data()
        if (!data) return
        if (data.telefonoVerificado === true) {
          limpiarWaOtpPending()
          setAnalyticsUser(uidRegistrado, rolRegistro)
          if (esLoginExistente) {
            limpiarConfirmacion()
            redirigirSegunRol(rolRegistro)
          } else {
            const tipo = rolRegistro === 'buyer_b2b' ? 'b2b' : rolRegistro === 'seller' ? 'caficultor' : 'b2c'
            completarOnboarding(uidRegistrado, rolRegistro, tipo, 'whatsapp')
            limpiarConfirmacion()
            setPaso('wa_verificado')
          }
        }
      })
    })()
    return () => unsub?.()
  }, [paso, uidRegistrado, esLoginExistente, isDemo, rolRegistro, telefono])


  function simRUC(valor: string) {
    setRuc(valor)
    setRucEstado('idle')
    setRazonSocial('')
    if (valor.length === 11) {
      // REG-04: formato + dígito verificador antes de consultar SUNAT
      if (errorFormatoRuc(valor, ['10', '20'])) { setRucEstado('err'); return }
      setRucEstado('checking')
      // AUTH-09 fix: mock solo en modo demo o localhost. En producción, llamar API real.
      if (isDemo || window.location.hostname === 'localhost') {
        setTimeout(() => {
          if (valor === '20000000001') {
            setRucEstado('err')
          } else if (valor === '20601234565') {
            setRucEstado('ok')
            setRazonSocial('CAFÉ EL ORIGEN S.A.C.')
          } else {
            setRucEstado('ok')
            setRazonSocial('EMPRESA DEMO S.A.C.')
          }
        }, 900)
      } else {
        // Producción: Lambda sunat-ruc (índice del padrón reducido de SUNAT)
        consultarRuc(valor).then(r => {
          if (r.tipo === 'no_existe') { setRucEstado('err'); return }
          if (r.tipo === 'sin_servicio') { setRucEstado('manual'); return }
          if (!r.datos.activo) { setRucEstado('inactivo'); return }
          setRucEstado('ok')
          setRazonSocial(r.datos.razonSocial)
        })
      }
    }
  }

  async function guardarDatosEmpresa(uid: string) {
    // GAP-NEW-01: validar teléfono antes de guardar
    if (!telefono.trim()) { setError('Ingresa tu teléfono.'); throw new Error('telefono_requerido') }
    const { db } = await import('@/shared/firebase')
    const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
    // AUTH-04 iter.26: RUC lazy — se guarda solo si fue verificado; se pide al pagar.
    await setDoc(doc(db, 'one_usuarios', uid), {
      telefono: telefono.trim(),
      empresa: {
        ...(ruc && rucUsable ? { ruc, razonSocial: razonSocial.trim(), ...(rucEstado === 'manual' ? { razonSocialManual: true } : {}) } : {}),
        estadoAprobacion: 'PENDING_APPROVAL',
        solicitudAt: serverTimestamp(),
      },
      updatedAt: serverTimestamp(),
    }, { merge: true })
  }

  async function completarConDatosNegocio() {
    // AUTH-04 iter.26: RUC es lazy — se verifica en checkout, no en el alta.
    // Si el usuario ingresó RUC, validar formato; si no, continuar sin él.
    if (ruc) {
      const errRuc = errorFormatoRuc(ruc, ['10', '20'])
      if (errRuc) { setError(errRuc); return }
    }
    setError(null)
    marcarConfirmacionPendiente()   // antes de crear la cuenta: AppONE no redirige
    setPaso('cargando_cuenta')
    try {
      if (googlePendingTipo && pendingUid) {
        // Google B2B: RUC es opcional — se reserva solo si está verificado
        if (ruc && rucUsable) {
          await reservarDocumentos(pendingUid, 'buyer_b2b', [claveRuc(ruc)])
        }
        const { completarRegistroGoogle } = await import('../authService')
        await completarRegistroGoogle(pendingUid, pendingNombre, pendingEmail, 'buyer_b2b')
        await guardarDatosEmpresa(pendingUid)
        limpiarGooglePending()
        setAnalyticsUser(pendingUid, 'buyer_b2b')
        completarOnboarding(pendingUid, 'buyer_b2b', 'b2b', 'google')
        try { localStorage.setItem('one_portal_badge', '1') } catch { /* ok */ }
        setRolRegistro('buyer_b2b')
        marcarConfirmacionPendiente()
        setPaso('wa_verificado')
      } else if (uidRegistrado) {
        // WhatsApp OTP path — usuario anónimo ya autenticado
        await guardarDatosEmpresa(uidRegistrado)
        setAnalyticsUser(uidRegistrado, 'buyer_b2b')
        completarOnboarding(uidRegistrado, 'buyer_b2b', 'b2b', 'whatsapp')
        marcarConfirmacionPendiente()
        setPaso('wa_verificado')
      } else {
        // Fallback: sin uid, volver a cuenta_email
        setError('No se encontró sesión activa. Intenta de nuevo.')
        setPaso('cuenta_email')
      }
    } catch (e: unknown) {
      limpiarConfirmacion()
      setError(esDocumentoDuplicado(e) ? e.message : traducirError((e as { code?: string }).code ?? ''))
      setPaso('datos_negocio')
    } finally {
      setCargando(false)
    }
  }

  // AUTH-02 iter.26: Registro B2C con Google — sin DNI bloqueante en el alta.
  // DNI se pide opcionalmente al llegar al primer checkout.
  async function completarRegistroB2CGoogle(uid: string, nombre: string, emailGoogle: string) {
    setRolRegistro('buyer_b2c')
    setPaso('cargando_cuenta')
    marcarConfirmacionPendiente()
    try {
      const { completarRegistroGoogle } = await import('../authService')
      await completarRegistroGoogle(uid, nombre, emailGoogle, 'buyer_b2c')
      const { db } = await import('@/shared/firebase')
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
      await setDoc(doc(db, 'one_usuarios', uid), { telefono: telefono.trim() || '', updatedAt: serverTimestamp() }, { merge: true })
      limpiarGooglePending()
      setAnalyticsUser(uid, 'buyer_b2c')
      completarOnboarding(uid, 'buyer_b2c', 'b2c', 'google')
      try { localStorage.setItem('one_portal_badge', '1') } catch { /* ok */ }
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPaso('wa_verificado')
    } catch (e: unknown) {
      limpiarConfirmacion()
      setError(esDocumentoDuplicado(e) ? (e as Error).message : traducirError((e as { code?: string }).code ?? ''))
      setPaso('seleccion_rol_registro')
    }
  }

  /** Una cuenta a medias (sin bloque `caficultor`) no puede abrir el portal: se crea vacío, como en el alta. */
  async function entrarAlPortalCaficultor() {
    if (completarSeller) {
      try {
        const { auth, db } = await import('@/shared/firebase')
        const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
        await setDoc(doc(db, 'one_usuarios', auth.currentUser!.uid), {
          caficultor: { region: '', distrito: '', altitudMsnm: 0, historia: '', foto: '', activo: false },
          updatedAt: serverTimestamp(),
        }, { merge: true })
      } catch (e) {
        console.error('[AuthScreen] completar caficultor:', e)
        setError('No pudimos abrir tu portal. Inténtalo de nuevo.')
        return
      }
      // AppONE recarga el perfil y lleva al portal en cuanto lo ve completo
      limpiarConfirmacion()
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      return
    }
    limpiarConfirmacion()
    irTrasAcceso('seller', true)
  }

  // AUTH-04 iter.26: Registro B2B con Google — sin RUC bloqueante en el alta.
  // RUC se pide al llegar al paso de pago en checkout.
  async function completarRegistroB2BGoogle(uid: string, nombre: string, emailGoogle: string) {
    setRolRegistro('buyer_b2b')
    setPaso('cargando_cuenta')
    marcarConfirmacionPendiente()
    try {
      const { completarRegistroGoogle } = await import('../authService')
      await completarRegistroGoogle(uid, nombre, emailGoogle, 'buyer_b2b')
      const { db } = await import('@/shared/firebase')
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
      await setDoc(doc(db, 'one_usuarios', uid), {
        telefono: telefono.trim() || '',
        empresa: { estadoAprobacion: 'PENDING_APPROVAL', solicitudAt: serverTimestamp() },
        updatedAt: serverTimestamp(),
      }, { merge: true })
      limpiarGooglePending()
      setAnalyticsUser(uid, 'buyer_b2b')
      completarOnboarding(uid, 'buyer_b2b', 'b2b', 'google')
      try { localStorage.setItem('one_portal_badge', '1') } catch { /* ok */ }
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPaso('wa_verificado')
    } catch (e: unknown) {
      limpiarConfirmacion()
      setError(esDocumentoDuplicado(e) ? (e as Error).message : traducirError((e as { code?: string }).code ?? ''))
      setPaso('seleccion_rol_registro')
    }
  }

  // Registro Seller con Google — datos de finca se completan después en /mi-finca.
  async function completarRegistroSellerGoogle(uid: string, nombre: string, emailGoogle: string) {
    setRolRegistro('seller')
    setPaso('cargando_cuenta')
    marcarConfirmacionPendiente()
    try {
      const { completarRegistroGoogle } = await import('../authService')
      await completarRegistroGoogle(uid, nombre, emailGoogle, 'seller')
      limpiarRolIntencion()
      limpiarGooglePending()
      setAnalyticsUser(uid, 'seller')
      completarOnboarding(uid, 'seller', 'caficultor', 'google')
      try { localStorage.setItem('one_portal_badge', '1') } catch { /* ok */ }
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPaso('wa_verificado')
    } catch (e: unknown) {
      limpiarConfirmacion()
      setError(esDocumentoDuplicado(e) ? (e as Error).message : traducirError((e as { code?: string }).code ?? ''))
      setPaso('seleccion_rol_registro')
    }
  }

  // Asignar rol tras autenticarse por primera vez con WhatsApp OTP
  async function asignarRolWhatsApp(rol: 'buyer_b2c' | 'buyer_b2b' | 'seller') {
    setRolRegistro(rol)
    setPaso('cargando_cuenta')
    marcarConfirmacionPendiente()
    try {
      const { auth, db } = await import('@/shared/firebase')
      const { doc, setDoc, serverTimestamp } = await import('firebase/firestore')
      const uid = auth.currentUser?.uid
      if (!uid) throw new Error('no_uid')
      const extraData: Record<string, unknown> = {
        uid,
        rol,
        ...(nombre.trim() ? { nombre: nombre.trim() } : {}),
        // El celular ya lo marcó como verificado el servidor
        updatedAt: serverTimestamp(),
        ...(rol === 'buyer_b2b' ? {
          negocio: { nombreLocal: '', distritoLocal: '', etapa: 'planificando', pedidoIds: [] },
          empresa: { estadoAprobacion: 'PENDING_APPROVAL', solicitudAt: serverTimestamp() },
        } : {}),
        ...(rol === 'seller' ? {
          caficultor: { region: '', distrito: '', altitudMsnm: 0, historia: '', foto: '', activo: false },
        } : {}),
      }
      await setDoc(doc(db, 'one_usuarios', uid), extraData, { merge: true })
      limpiarRolIntencion()
      setAnalyticsUser(uid, rol)
      const tipo = rol === 'buyer_b2b' ? 'b2b' : rol === 'seller' ? 'caficultor' : 'b2c'
      completarOnboarding(uid, rol, tipo, 'whatsapp')
      try { localStorage.setItem('one_portal_badge', '1') } catch { /* ok */ }
      window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
      setPaso('wa_verificado')
    } catch (e) {
      console.error('[AuthScreen] asignarRolWhatsApp error:', e)
      limpiarConfirmacion()
      setError('No se pudo guardar tu rol. Intenta de nuevo.')
      setPaso('seleccion_rol_registro')
    }
  }

  // AUTH-11c: si ya se sabe el rol, asignar el rol en cuanto se autentica en vez de
  // mostrar "¿Cómo usarás TunayWasi?". Se intenta una sola vez: si falla, queda la pantalla
  // con el error para que elija a mano. No aplica con carrito mayorista (soloRolB2B).
  useEffect(() => {
    if (paso === 'inicio') autoRolIntentado.current = false
    if (paso !== 'seleccion_rol_registro' || !rolIntencion || (rolIntencion === 'buyer_b2b' && !b2b) || soloRolB2B || autoRolIntentado.current) return
    if (googlePendingTipo && pendingUid) {
      autoRolIntentado.current = true
      const completar = { seller: completarRegistroSellerGoogle, buyer_b2c: completarRegistroB2CGoogle, buyer_b2b: completarRegistroB2BGoogle }[rolIntencion]
      void completar(pendingUid, pendingNombre, pendingEmail).finally(limpiarRolIntencion)
      return
    }
    let cancelado = false
    let unsub: (() => void) | undefined
    import('@/shared/firebase').then(({ auth }) => {
      if (cancelado) return
      unsub = auth.onAuthStateChanged(user => {
        if (cancelado || autoRolIntentado.current || !user || user.isAnonymous) return
        // Google sin datos pending todavía: el efecto de hidratación los carga y este efecto vuelve a correr.
        if (user.providerData.some(pr => pr.providerId === 'google.com')) return
        autoRolIntentado.current = true
        void asignarRolWhatsApp(rolIntencion).finally(limpiarRolIntencion)
      })
    }).catch(() => { /* ok */ })
    return () => { cancelado = true; unsub?.() }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, rolIntencion, b2b, soloRolB2B, googlePendingTipo, pendingUid])

  // Con lista de espera no se promete entrar ya. Al aprobarlo el admin aparece la bienvenida normal.
  const enEspera = useEnEspera()
  if (paso === 'wa_verificado' && enEspera) return <ListaEspera rechazado={false} nombre={pendingNombre} rol={rolRegistro} />



  const heroBg = 'linear-gradient(160deg, #1a0f0a 0%, #2d1408 40%, #1a1208 80%, #0d1a0d 100%)'
  const heroBgLogin = 'linear-gradient(160deg, #1a0f0a 0%, #2d1408 40%, #1a1208 80%, #0d1a0d 100%)'
  const heroBgQuienEres = 'linear-gradient(160deg, #1a0f0a 0%, #2d1408 40%, #1a1208 80%, #0d1a0d 100%)'

  type HeroConfig = {
    emoji: string
    title: string
    sub: string
    bg: string
    features: { icon: string; title: string; desc: string; accentSage?: boolean }[]
  }

  const heroConfigs: Record<string, HeroConfig> = {
    inicio: {
      emoji: '☕',
      title: 'Café peruano\nde origen.',
      sub: 'Compra directamente al caficultor. Trazabilidad completa, pago seguro y facturación automática.',
      bg: heroBg,
      features: [
        { icon: '🌱', title: 'Trazabilidad completa', desc: 'Finca · variedad · cosecha · altitud.' },
        { icon: '🔒', title: 'Pago seguro', desc: 'Tu pago liberado solo tras confirmar entrega.' },
        { icon: '🧾', title: 'Facturación automática', desc: 'Boleta o factura según tu tipo de cuenta.' },
        { icon: '☕', title: 'Café de especialidad', desc: 'Café verde, tostado y molido.' },
      ],
    },
    login: {
      emoji: '💬',
      title: 'Bienvenido\nde vuelta.',
      sub: 'Confirma tu identidad con un mensaje de WhatsApp. Sin contraseña, sin pasos extra.',
      bg: heroBgLogin,
      features: [],
    },
    quien_eres: {
      emoji: '🧑',
      title: '¿Quién\neres?',
      sub: 'Cuéntanos cómo usarás TunayWasi para configurar tu cuenta correctamente.',
      bg: heroBgQuienEres,
      features: [
        { icon: '☕', title: 'Soy Cliente', desc: 'Persona, cafetería, restaurante o empresa. Compra café directo al productor.' },
        { icon: '🌱', title: 'Soy Productor', desc: 'Caficultor peruano. Publica tus lotes y recibe pagos directamente.', accentSage: true },
      ],
    },
    cargando: {
      emoji: '☕',
      title: 'Configurando\ntu cuenta…',
      sub: 'Un momento, estamos creando tu perfil en TunayWasi.',
      bg: heroBg,
      features: [],
    },
    abriendo_google: {
      emoji: '🔐',
      title: 'Verificando tu\nperfil de Google.',
      sub: 'Se abrirá una ventana para que selecciones tu cuenta de Google. Espera un momento.',
      bg: heroBg,
      features: [
        { icon: '🔒', title: 'Conexión segura', desc: 'OAuth 2.0 cifrado de extremo a extremo.' },
        { icon: '⚡', title: 'Acceso rápido', desc: 'Sin contraseñas que recordar.' },
      ],
    },
    google_loading: {
      emoji: '🔐',
      title: 'Volviste de Google\ncon éxito.',
      sub: 'Tu cuenta de Google fue verificada. Estamos confirmando tu identidad en TunayWasi…',
      bg: heroBg,
      features: [
        { icon: '✅', title: 'Cuenta verificada', desc: 'Google confirmó tu identidad correctamente.' },
        { icon: '🔒', title: 'Sesión segura', desc: 'Conexión OAuth 2.0 cifrada de extremo a extremo.' },
        { icon: '⚡', title: 'Acceso inmediato', desc: 'En segundos podrás configurar tu perfil.' },
      ],
    },
    selector_tipo: {
      emoji: '☕',
      title: '¿Cómo\ncompras?',
      sub: 'Elige el tipo de cuenta que mejor describe cómo adquieres el café.',
      bg: heroBg,
      features: [
        { icon: '🧑', title: 'Persona', desc: 'Compra para consumo personal. Solo necesitas tu DNI.' },
        { icon: '🏢', title: 'Negocio', desc: 'Cafetería, restaurante o empresa. Factura electrónica y precios al por mayor.', accentSage: true },
      ],
    },
    caficultor: {
      emoji: '🌱',
      title: 'Vende tu café\ndirecto al comprador.',
      sub: 'Publica tus lotes, fija tu precio y llega a compradores B2C y B2B sin intermediarios.',
      bg: heroBg,
      features: [
        { icon: '🌿', title: 'Tu finca, tu trazabilidad', desc: 'Variedad, altitud, proceso y lote.', accentSage: true },
        { icon: '💰', title: 'Tú pones el precio', desc: 'Sin intermediarios que reduzcan tu margen.', accentSage: true },
        { icon: '🔒', title: 'Pago seguro', desc: 'Cobras cuando el comprador confirma recepción.' },
        { icon: '📲', title: 'Registro por WhatsApp', desc: 'Sin contraseñas, verificación rápida.' },
      ],
    },
  }

  function getHeroKey(): string {
    if (paso === 'wa_login' || paso === 'wa_otp' || paso === 'wa_entrante') return 'login'
    if (paso === 'seleccion_rol_registro' || paso === 'cuenta_email') return 'quien_eres'
    if (paso === 'datos_persona' || paso === 'datos_negocio') return 'selector_tipo'
    if (paso === 'abriendo_google') return 'abriendo_google'
    if (paso === 'google_loading') return 'google_loading'
    if (paso === 'cargando_cuenta') return 'cargando'
    if (rolRegistro === 'seller') return 'caficultor'
    return 'inicio'
  }

  const heroSidebar = (configKey?: string) => {
    const key = configKey ?? getHeroKey()
    const cfg = heroConfigs[key] ?? heroConfigs.inicio
    return (
      <div style={{
        flex: '0 0 420px', background: cfg.bg,
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        alignItems: 'center', textAlign: 'center',
        padding: '40px 32px', position: 'relative', overflow: 'hidden',
        borderRight: '1px solid rgba(255,255,255,0.07)',
      }}>
        {/* Decorative glows */}
        <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'radial-gradient(circle at 30% 40%, rgba(201,110,75,0.15) 0%, transparent 60%), radial-gradient(circle at 70% 70%, rgba(143,175,138,0.1) 0%, transparent 50%)', pointerEvents: 'none' }} />

        <div style={{ fontSize: 56, marginBottom: 24, filter: 'drop-shadow(0 4px 12px rgba(201,110,75,0.4))', position: 'relative', zIndex: 1 }}>{cfg.emoji}</div>
        <h1 style={{ margin: '0 0 10px', fontSize: 28, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, color: '#f4ece1', lineHeight: 1.2, position: 'relative', zIndex: 1, whiteSpace: 'pre-line' }}>
          {cfg.title}
        </h1>
        <p style={{ margin: '0 0 24px', fontSize: 11, color: '#a09080', lineHeight: 1.7, position: 'relative', zIndex: 1 }}>
          {cfg.sub}
        </p>

        {cfg.features.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, width: '100%', position: 'relative', zIndex: 1 }}>
            {cfg.features.map(item => (
              <div key={item.icon} style={{
                display: 'flex', alignItems: 'flex-start', gap: 10, textAlign: 'left',
                background: item.accentSage ? 'rgba(143,175,138,0.06)' : 'rgba(201,110,75,0.08)',
                borderRadius: 8,
                border: `1px solid ${item.accentSage ? 'rgba(143,175,138,0.25)' : 'rgba(201,110,75,0.15)'}`,
                padding: '9px 12px',
              }}>
                <span style={{ fontSize: 14, flexShrink: 0, marginTop: 1 }}>{item.icon}</span>
                <div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: '#f4ece1', marginBottom: 1 }}>{item.title}</div>
                  <div style={{ fontSize: 10, color: '#a09080', lineHeight: 1.4 }}>{item.desc}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  const googleSvg = (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.18 1.48-4.97 2.36-8.16 2.36-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
    </svg>
  )

  const waSvg = (
    <svg width="18" height="18" viewBox="0 0 48 48">
      <circle cx="24" cy="24" r="24" fill="#25D366"/>
      <path fill="#fff" d="M35.3 12.7A15.9 15.9 0 0 0 24 8C15.2 8 8 15.2 8 24c0 2.8.7 5.5 2.1 7.9L8 40l8.3-2.2c2.3 1.3 4.9 1.9 7.7 1.9 8.8 0 16-7.2 16-16 0-4.3-1.7-8.3-4.7-11zM24 37.5c-2.5 0-4.9-.7-7-1.9l-.5-.3-5 1.3 1.3-4.9-.3-.5C11.2 29 10.5 26.5 10.5 24c0-7.5 6-13.5 13.5-13.5 3.6 0 7 1.4 9.5 3.9s3.9 5.9 3.9 9.6c0 7.5-6 13.5-13.4 13.5zm7.4-10.1c-.4-.2-2.4-1.2-2.8-1.3-.4-.1-.6-.2-.9.2-.2.4-.9 1.3-1.1 1.6-.2.3-.4.3-.8.1-.4-.2-1.7-.6-3.2-2-1.2-1-2-2.3-2.2-2.7-.2-.4 0-.6.2-.8l.6-.7c.2-.2.2-.4.4-.7.1-.2 0-.5 0-.7-.1-.2-.9-2.2-1.2-3-.3-.8-.6-.7-.9-.7h-.7c-.3 0-.7.1-1 .5-.4.4-1.3 1.3-1.3 3.1s1.4 3.6 1.5 3.8c.2.2 2.7 4.1 6.5 5.8.9.4 1.6.6 2.2.8.9.3 1.8.2 2.4.1.7-.1 2.2-.9 2.5-1.8.3-.8.3-1.5.2-1.7-.1-.1-.3-.2-.7-.4z"/>
    </svg>
  )

  // ── Render ───────────────────────────────────────────────────────────────────

  // Mobile: full gradient fullscreen
  if (typeof window !== 'undefined' && window.innerWidth < 768 && (paso === 'inicio' || paso === 'cargando' || paso === 'cargando_cuenta' || paso === 'abriendo_google' || paso === 'google_loading')) {
    if (paso === 'cargando_cuenta') {
      return (
        <div style={{ minHeight: '100dvh', background: heroBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 28px calc(32px + env(safe-area-inset-bottom, 0px))', fontFamily: 'Montserrat, sans-serif' }}>
          <div style={{ width: 54, height: 54, borderRadius: '50%', background: '#c96e4b', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 20, boxShadow: '0 3px 12px rgba(201,110,75,0.5)' }}>
            {nombre ? nombre.trim().charAt(0).toUpperCase() : '?'}
          </div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 22, fontWeight: 700, color: '#f4ece1', marginBottom: 8, textAlign: 'center' }}>Creando tu cuenta…</div>
          <div style={{ fontSize: 11, color: '#666', textAlign: 'center', marginBottom: 28, lineHeight: 1.5 }}>Configurando tu perfil en TunayWasi</div>
          <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid #2a2a2a', borderTopColor: '#c96e4b', animation: 'spin 0.8s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )
    }
    if (paso === 'abriendo_google') {
      return (
        <div style={{ minHeight: '100dvh', background: heroBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 28px calc(32px + env(safe-area-inset-bottom, 0px))', fontFamily: 'Montserrat, sans-serif' }}>
          <div style={{ width: 60, height: 60, borderRadius: 14, background: 'linear-gradient(135deg,#4285F4 0%,#34A853 33%,#FBBC05 66%,#EA4335 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900, color: '#fff', marginBottom: 24, boxShadow: '0 3px 14px rgba(66,133,244,0.4)' }}>G</div>
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f4ece1', marginBottom: 8 }}>Abriendo Google…</div>
          <div style={{ fontSize: 11, color: '#666', lineHeight: 1.6, maxWidth: 200, textAlign: 'center', marginBottom: 24 }}>Se abrirá una ventana para que selecciones tu cuenta de Google.</div>
          <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid #2a2a2a', borderTopColor: '#4285F4', animation: 'spin 0.9s linear infinite' }} />
          <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
        </div>
      )
    }
    if (paso === 'google_loading') {
      return (
        <div style={{ minHeight: '100dvh', background: heroBg, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '48px 28px calc(32px + env(safe-area-inset-bottom, 0px))', fontFamily: 'Montserrat, sans-serif' }}>
          <div style={{ width: 60, height: 60, borderRadius: 14, background: 'linear-gradient(135deg,#4285F4 0%,#34A853 33%,#FBBC05 66%,#EA4335 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 24, fontWeight: 900, color: '#fff', marginBottom: 20, boxShadow: '0 3px 14px rgba(66,133,244,0.4)' }}>G</div>
          <div style={{ width: 40, height: 40, borderRadius: '50%', border: '3px solid #2a2a2a', borderTopColor: '#4285F4', animation: 'spin 0.9s linear infinite', marginBottom: 20 }} />
          <div style={{ fontSize: 15, fontWeight: 700, color: '#f4ece1', marginBottom: 6 }}>Verificando…</div>
          <div style={{ fontSize: 10, color: '#666', lineHeight: 1.6, maxWidth: 200, textAlign: 'center' }}>Tu cuenta de Google fue confirmada. Preparando tu perfil.</div>
          <div style={{ display: 'flex', gap: 5, marginTop: 20 }}>
            {['#4285F4','#34A853','#FBBC05','#EA4335'].map((c, i) => (
              <div key={c} style={{ width: 6, height: 6, borderRadius: '50%', background: c, animation: `gldot 1.2s ease-in-out ${i*0.2}s infinite` }} />
            ))}
          </div>
          <style>{`
            @keyframes spin { to { transform: rotate(360deg); } }
            @keyframes gldot { 0%,80%,100% { transform: scale(0.6); opacity: 0.5; } 40% { transform: scale(1); opacity: 1; } }
          `}</style>
        </div>
      )
    }
    return (
      <div style={{ minHeight: '100dvh', background: 'var(--tw-bg)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-start', padding: '48px 28px calc(32px + env(safe-area-inset-bottom, 0px))', fontFamily: 'Montserrat, sans-serif', overflowY: 'auto' }}>
        {/* Logo — tercio superior */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', marginBottom: 24 }}>
          <div style={{ fontSize: 48, marginBottom: 14, filter: 'drop-shadow(0 4px 16px rgba(201,110,75,0.6))' }}>☕</div>
          <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 32, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 5, letterSpacing: '0.03em' }}>Tunay <span>·</span> <span style={{ color: '#c96e4b' }}>Wasi</span></div>
          <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', letterSpacing: '0.14em', textTransform: 'uppercase', marginBottom: 16 }}>El café peruano, directo al productor</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 20, border: '1px solid rgba(201,110,75,.35)', background: 'rgba(201,110,75,.08)', fontSize: 9, fontWeight: 600, color: '#c9906a', fontFamily: 'Montserrat, sans-serif' }}>☕ Verde y tostado</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 20, border: '1px solid rgba(143,175,138,.35)', background: 'rgba(143,175,138,.08)', fontSize: 9, fontWeight: 600, color: '#8faf8a', fontFamily: 'Montserrat, sans-serif' }}>🌿 Productores verificados</div>
          </div>
          {mensajePrevia && (
            <div style={{ marginTop: 20, background: 'rgba(201,110,75,0.15)', border: '1px solid rgba(201,110,75,0.3)', borderRadius: 10, padding: '12px 16px', maxWidth: 320 }}>
              <p style={{ margin: 0, fontSize: 13, color: 'var(--tw-text)', lineHeight: 1.5 }}>{mensajePrevia}</p>
            </div>
          )}
          {error && <p style={{ marginTop: 16, color: '#f87171', fontSize: 13 }}>{error}</p>}
        </div>

        {/* Acciones — zona del pulgar */}
        <div style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: 10 }}>
          {paso === 'cargando' ? (
            <p style={{ textAlign: 'center', color: 'var(--tw-text-muted)', fontSize: 14 }}>Cargando...</p>
          ) : (
            <>
              <button onClick={handleGoogle} style={{
                width: '100%', padding: '13px 0', borderRadius: 10,
                border: 'none', background: '#fff', color: '#1a1a1a',
                fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif',
                cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10,
                boxShadow: '0 2px 8px rgba(0,0,0,0.18)', margin: 0,
              }}>
                {googleSvg}
                Continuar con Google
              </button>

              <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
                <span style={{ fontSize: 9, color: 'var(--tw-text-muted)', fontWeight: 600 }}>O</span>
                <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
              </div>

              <button onClick={() => { setError(null); setPaso('wa_login') }} style={{
                width: '100%', padding: '13px 0', borderRadius: 10,
                border: 'none', background: '#25D366',
                color: '#fff', fontSize: 12, fontWeight: 700,
                fontFamily: 'Montserrat, sans-serif', cursor: 'pointer',
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              }}>
                {waSvg}
                Continuar con WhatsApp
              </button>
            </>
          )}
          <p style={{ fontSize: 8, color: 'var(--tw-text-muted)', textAlign: 'center', lineHeight: 1.6, paddingTop: 2 }}>
            Al continuar aceptas los <span style={{ color: '#c96e4b', textDecoration: 'underline', cursor: 'pointer' }}>Términos de Servicio</span> y la <span style={{ color: '#c96e4b', textDecoration: 'underline', cursor: 'pointer' }}>Política de Privacidad</span> de TunayWasi.
          </p>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100dvh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif', display: 'flex' }}>

      {/* ── Hero sidebar — siempre presente en desktop, oculto en mobile ── */}
      <div className="tw-auth-hero" style={{ display: 'none' }}>
        {heroSidebar()}
      </div>
      <style>{`
        @media (min-width: 768px) {
          .tw-auth-hero { display: flex !important; flex: 0 0 420px; }
        }
        @media (max-width: 767px) {
          .tw-auth-panel { padding: 24px 20px !important; justify-content: flex-start !important; }
        }
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes gldot { 0%,80%,100% { transform: scale(0.6); opacity: 0.5; } 40% { transform: scale(1); opacity: 1; } }
      `}</style>

      {/* ── Panel derecho — toda la lógica de pasos ── */}
      <div className="tw-auth-panel" style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '40px', minHeight: '100dvh', overflowY: 'auto', paddingBottom: 'calc(40px + env(safe-area-inset-bottom, 0px))' }}>

        {/* ── Inicio ── */}
        {paso === 'inicio' && (
          <div style={{ width: '100%', maxWidth: 320, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 28, fontWeight: 700, color: 'var(--tw-text)', letterSpacing: '0.02em', marginBottom: 4, textAlign: 'center' }}>
              Tunay · <span style={{ color: 'var(--tw-terra)' }}>Wasi</span>
            </div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', marginBottom: 20, textAlign: 'center' }}>El café peruano, directo al productor</div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center', marginBottom: 28 }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 20, border: '1px solid rgba(201,110,75,.35)', background: 'rgba(201,110,75,.08)', fontSize: 10, fontWeight: 600, color: '#c9906a' }}>☕ Verde y tostado</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 12px', borderRadius: 20, border: '1px solid rgba(143,175,138,.35)', background: 'rgba(143,175,138,.08)', fontSize: 10, fontWeight: 600, color: 'var(--tw-sage)' }}>🌿 Productores verificados</div>
            </div>
            {mensajePrevia && (
              <div style={{ background: 'rgba(201,110,75,0.1)', border: '1px solid rgba(201,110,75,0.25)', borderRadius: 10, padding: '12px 16px', marginBottom: 20, width: '100%' }}>
                <p style={{ margin: 0, fontSize: 13, color: 'var(--tw-text)', lineHeight: 1.5 }}>{mensajePrevia}</p>
              </div>
            )}
            {error && <p style={{ color: '#f87171', fontSize: 12, marginBottom: 16, padding: '10px 14px', background: 'rgba(248,113,113,0.1)', borderRadius: 8, width: '100%' }}>{error}</p>}
            <button onClick={handleGoogle} disabled={cargando} style={{ width: '100%', padding: '13px 24px', borderRadius: 10, border: '1px solid rgba(0,0,0,0.12)', background: '#fff', color: '#1a1a1a', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: cargando ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.18)', marginBottom: 16, opacity: cargando ? 0.7 : 1 }}>
              {cargando ? <span style={{ fontSize: 11 }}>Abriendo Google…</span> : <>{googleSvg}Continuar con Google</>}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16, width: '100%' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
              <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontWeight: 600 }}>O</span>
              <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
            </div>
            <button onClick={() => { setError(null); setPaso('wa_login') }} style={{ width: '100%', padding: '13px 24px', borderRadius: 10, border: 'none', background: '#25D366', color: '#fff', fontSize: 12, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginBottom: 20 }}>
              {waSvg}
              Continuar con WhatsApp
            </button>
            <p style={{ fontSize: 9, color: 'var(--tw-text-muted)', textAlign: 'center', lineHeight: 1.6, margin: 0 }}>
              Al continuar aceptas los <span style={{ color: 'var(--tw-terra)', textDecoration: 'underline', cursor: 'pointer' }}>Términos de Servicio</span> y la <span style={{ color: 'var(--tw-terra)', textDecoration: 'underline', cursor: 'pointer' }}>Política de Privacidad</span> de TunayWasi
            </p>
          </div>
        )}

        {/* ── ¿Quién eres? (Soy Cliente / Soy Caficultor) ── */}
        {paso === 'seleccion_rol_registro' && (
          <div style={{ width: '100%', maxWidth: 340, display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
            <button
              onClick={async () => {
                setError(null)
                limpiarConfirmacion()
                limpiarGooglePending()
                setGooglePendingTipo(false)
                setPendingUid(null)
                setPendingNombre('')
                setPendingEmail('')
                await logout().catch(() => {})
                setPaso('inicio')
              }}
              style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 11, marginBottom: 24, padding: 0, fontFamily: 'Montserrat, sans-serif', alignSelf: 'flex-start' }}
            >← Usar otra cuenta</button>
            {googlePendingTipo && pendingNombre && (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginBottom: 20 }}>
                <div style={{ width: 52, height: 52, borderRadius: '50%', background: 'var(--tw-terra)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 20, fontWeight: 700, color: '#fff', marginBottom: 10, boxShadow: '0 3px 10px rgba(201,110,75,0.4)' }}>
                  {pendingNombre.trim().charAt(0).toUpperCase()}
                </div>
                <div style={{ fontSize: 14, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 2 }}>{pendingNombre}</div>
                <div style={{ fontSize: 11, color: 'var(--tw-text-muted)' }}>{pendingEmail}</div>
              </div>
            )}
            <div style={{ textAlign: 'center', marginBottom: 20, width: '100%' }}>
              {!googlePendingTipo && <>
                <div style={{ fontFamily: 'Cormorant Garamond, serif', fontSize: 28, fontWeight: 700, letterSpacing: '0.08em', marginBottom: 4 }}>Tunay <span style={{ color: 'var(--tw-text)' }}>·</span> <span style={{ color: 'var(--tw-terra)' }}>Wasi</span></div>
                <div style={{ fontSize: 8, fontWeight: 700, color: 'var(--tw-terra)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 5 }}>Primera vez en TunayWasi</div>
              </>}
              <h2 style={{ margin: '0 0 4px', fontSize: 20, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, color: 'var(--tw-text)' }}>¿Cómo usarás TunayWasi?</h2>
              {soloRolB2B
                ? <p style={{ margin: 0, fontSize: 10, color: '#c9a060', background: 'rgba(232,184,75,.08)', border: '1px solid rgba(232,184,75,.25)', borderRadius: 7, padding: '6px 10px' }}>Tu carrito incluye lotes mayoristas. Solo puedes registrarte como <strong>Negocio B2B</strong>.</p>
                : <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-muted)' }}>Elige cómo quieres usar la plataforma para abrir tu portal.</p>
              }
            </div>
            {error && <p style={{ color: '#f87171', fontSize: 12, marginBottom: 16, padding: '10px 14px', background: 'rgba(248,113,113,0.1)', borderRadius: 8, width: '100%' }}>{error}</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
              {/* Soy Caficultor / Productor — oculto en modo soloRolB2B */}
              {!soloRolB2B && <button
                disabled={cargando}
                onClick={() => {
                  setError(null)
                  if (googlePendingTipo && pendingUid) {
                    void completarRegistroSellerGoogle(pendingUid, pendingNombre, pendingEmail)
                  } else {
                    void asignarRolWhatsApp('seller')
                  }
                }}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: 16, borderRadius: 12, border: '1px solid rgba(143,175,138,.4)', background: 'rgba(143,175,138,.06)', cursor: cargando ? 'not-allowed' : 'pointer', textAlign: 'left', fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'background .15s' }}
              >
                <span style={{ fontSize: 24, flexShrink: 0, marginTop: 1 }}>🌿</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: '#8faf8a', marginBottom: 3 }}>Soy Caficultor / Productor</div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6 }}>Subo mis lotes, obtengo precio justo. Verificación requerida.</div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.3)', fontSize: 8, fontWeight: 700, color: '#8faf8a' }}>Seller</span>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(255,180,50,.08)', border: '1px solid rgba(255,180,50,.25)', fontSize: 8, fontWeight: 600, color: '#c9a060' }}>Verificación pendiente</span>
                  </div>
                </div>
                <span style={{ fontSize: 18, color: '#8faf8a', flexShrink: 0 }}>›</span>
              </button>}
              {/* Compro para mí — B2C — oculto en modo soloRolB2B */}
              {!soloRolB2B && <button
                disabled={cargando}
                onClick={() => {
                  setError(null)
                  if (googlePendingTipo && pendingUid) {
                    // AUTH-02: Google B2C va directo — sin formulario previo, sin DNI bloqueante
                    void completarRegistroB2CGoogle(pendingUid, pendingNombre, pendingEmail)
                  } else {
                    void asignarRolWhatsApp('buyer_b2c')
                  }
                }}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: 16, borderRadius: 12, border: '1px solid rgba(201,110,75,.4)', background: 'rgba(201,110,75,.06)', cursor: cargando ? 'not-allowed' : 'pointer', textAlign: 'left', fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'background .15s' }}
              >
                <span style={{ fontSize: 24, flexShrink: 0, marginTop: 1 }}>☕</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>Compro café para mí o mi hogar</div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6 }}>Verde o tostado fraccionado (1–5 kg). Boleta o factura.{enEspera ? '' : ' Compra inmediata.'}</div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(201,110,75,.12)', border: '1px solid rgba(201,110,75,.3)', fontSize: 8, fontWeight: 700, color: '#c96e4b' }}>B2C</span>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(37,211,102,.08)', border: '1px solid rgba(37,211,102,.25)', fontSize: 8, fontWeight: 600, color: '#25a855' }}>{enEspera ? 'Con lista de espera' : 'Acceso inmediato'}</span>
                  </div>
                </div>
                <span style={{ fontSize: 18, color: 'var(--tw-terra)', flexShrink: 0 }}>›</span>
              </button>}
              {/* Compro para mi negocio — B2B (oculto con el interruptor b2b apagado) */}
              {b2b && <button
                disabled={cargando}
                onClick={() => {
                  setError(null)
                  if (googlePendingTipo && pendingUid) {
                    // AUTH-04: Google B2B va directo — RUC lazy, se pide en checkout
                    void completarRegistroB2BGoogle(pendingUid, pendingNombre, pendingEmail)
                  } else {
                    void asignarRolWhatsApp('buyer_b2b')
                  }
                }}
                style={{ display: 'flex', alignItems: 'flex-start', gap: 14, padding: 16, borderRadius: 12, border: '1px solid rgba(244,236,225,.2)', background: 'rgba(244,236,225,.04)', cursor: cargando ? 'not-allowed' : 'pointer', textAlign: 'left', fontFamily: 'Montserrat, sans-serif', width: '100%', transition: 'background .15s' }}
              >
                <span style={{ fontSize: 24, flexShrink: 0, marginTop: 1 }}>🏪</span>
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 3 }}>Compro para mi cafetería o negocio</div>
                  <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 6 }}>Sacos (30–69 kg) y fracciones. Factura. Validación de RUC al pagar.</div>
                  <div style={{ display: 'flex', gap: 5 }}>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(100,140,200,.12)', border: '1px solid rgba(100,140,200,.3)', fontSize: 8, fontWeight: 700, color: '#7090c0' }}>B2B</span>
                    <span style={{ padding: '2px 7px', borderRadius: 6, background: 'rgba(255,180,50,.08)', border: '1px solid rgba(255,180,50,.25)', fontSize: 8, fontWeight: 600, color: '#c9a060' }}>Validación en checkout</span>
                  </div>
                </div>
                <span style={{ fontSize: 18, color: 'var(--tw-text-muted)', flexShrink: 0 }}>›</span>
              </button>}
            </div>
          </div>
        )}

        {/* ── Paso 1 Tu cuenta (iter.26: nombre + celular, sin email/pass, sin formulario previo) ── */}
        {paso === 'cuenta_email' && (
          <div style={{ width: '100%', maxWidth: 340, display: 'flex', flexDirection: 'column' }}>
            <button onClick={() => { setError(null); if (entradaDirecta && !googlePendingTipo) volverAlOrigen(); else setPaso('seleccion_rol_registro') }} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 11, marginBottom: 24, padding: 0, fontFamily: 'Montserrat, sans-serif', alignSelf: 'flex-start' }}>← Volver</button>
            <div style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
              <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--tw-terra)' }} />
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#8faf8a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>
              {rolRegistro === 'buyer_b2b' ? 'Negocio · Paso 1 de 1' : 'Persona · Paso 1 de 1'}
            </div>
            <h2 style={{ margin: '0 0 4px', fontSize: 22, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>Crea tu cuenta</h2>
            <div style={{ fontSize: 11, color: '#888', marginBottom: 22 }}>{googlePendingTipo ? 'Confirma tus datos de Google.' : 'Verificación por WhatsApp — rápido y sin contraseña.'}</div>
            {error && <p style={{ color: '#f87171', fontSize: 12, marginBottom: 14, padding: '10px 14px', background: 'rgba(248,113,113,0.1)', borderRadius: 8 }}>{error}</p>}
            <label style={{ display: 'block', fontSize: 9, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Nombre del representante <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
            <input
              type="text" placeholder="Juan Pérez"
              value={googlePendingTipo ? pendingNombre : nombre}
              onChange={e => googlePendingTipo ? setPendingNombre(e.target.value) : setNombre(e.target.value)}
              autoComplete="name" style={inputStyle}
            />
            {!googlePendingTipo && (
              <>
                <label style={{ display: 'block', fontSize: 9, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Número de celular (WhatsApp) <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
                <input type="tel" placeholder="+51 999 000 000" value={telefono} onChange={e => setTelefono(e.target.value)} autoComplete="tel" style={inputStyle} />
              </>
            )}
            {googlePendingTipo && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 8, background: 'rgba(66,133,244,0.08)', border: '1px solid rgba(66,133,244,0.2)', marginBottom: 14 }}>
                <span style={{ fontSize: 14 }}>🔒</span>
                <span style={{ fontSize: 10, color: '#4285F4' }}>Cuenta verificada con Google. No necesitas código adicional.</span>
              </div>
            )}
            <button
              onClick={() => {
                const n = googlePendingTipo ? pendingNombre : nombre
                if (!n.trim()) { setError('Ingresa tu nombre.'); return }
                if (!googlePendingTipo && !telefono.trim()) { setError('Ingresa tu número de celular.'); return }
                setError(null)
                if (googlePendingTipo) {
                  // AUTH-02 iter.26: Google ya verificó nombre/email — crear cuenta directamente
                  // sin pasar por datos_persona (sin validación de DNI bloqueante en el alta).
                  if (rolRegistro === 'buyer_b2c') {
                    void completarRegistroB2CGoogle(pendingUid!, pendingNombre, pendingEmail)
                  } else {
                    // AUTH-04 iter.26: B2B lazy — sin verificación RUC en el alta.
                    void completarRegistroB2BGoogle(pendingUid!, pendingNombre, pendingEmail)
                  }
                } else {
                  if (entrante) { void pedirCodigoWa('cuenta_email'); return }
                  // WhatsApp OTP — va directo a wa_otp → wa_verificado (sin datos_persona)
                  triggerWaOtp(nombre.trim(), telefono.trim(), rolRegistro,
                    rolRegistro === 'buyer_b2b' ? { empresa: { estadoAprobacion: 'PENDING_APPROVAL' } } : undefined)
                }
              }}
              style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', marginTop: 4 }}
            >{googlePendingTipo ? 'Continuar →' : 'Registrarme →'}</button>
            {!googlePendingTipo && (
              <div style={{ textAlign: 'center', marginTop: 16, paddingTop: 14, borderTop: '1px solid var(--tw-border)' }}>
                <button type="button" onClick={handleGoogle} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 11, textDecoration: 'underline', padding: 0, marginBottom: 12, fontFamily: 'Montserrat, sans-serif' }}>o continúa con Google</button>
                <p style={{ margin: 0, fontSize: 11, color: 'var(--tw-text-muted)' }}>
                  ¿Ya tienes cuenta?{' '}
                  <button onClick={() => { setError(null); setPaso('wa_login') }} style={{ background: 'none', border: 'none', color: 'var(--tw-terra)', cursor: 'pointer', fontSize: 11, fontWeight: 700 }}>Ingresar</button>
                </p>
              </div>
            )}
          </div>
        )}

        {/* ── Datos Persona (DNI) — AUTH-02 iter.26: este paso ya no es alcanzable en el flujo normal.
            El DNI se solicita opcionalmente en el primer checkout. Se conserva como fallback
            para posibles deep-links internos o migraciones. ── */}
        {paso === 'datos_persona' && (() => {
          // AUTH-08 fix: datos_persona es dead code en iter.26. Redirigir a wa_verificado.
          setPaso('wa_verificado')
          return null
        })()}

        {/* ── Datos Negocio (RUC) ── */}
        {paso === 'datos_negocio' && (
          <div style={{ width: '100%', maxWidth: 340, display: 'flex', flexDirection: 'column' }}>
            <button onClick={() => { setError(null); setPaso('cuenta_email') }} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 11, marginBottom: 24, padding: 0, fontFamily: 'Montserrat, sans-serif', alignSelf: 'flex-start' }}>← Volver</button>
            <div style={{ display: 'flex', gap: 6, marginBottom: 24 }}>
              <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--tw-terra)' }} />
              <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--tw-terra)' }} />
              <div style={{ flex: 1, height: 3, borderRadius: 2, background: '#2a2a2a' }} />
            </div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#8faf8a', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 6 }}>Paso 2 · Empresa</div>
            <h2 style={{ margin: '0 0 4px', fontSize: 22, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>Tu empresa</h2>
            <div style={{ fontSize: 11, color: '#888', marginBottom: 22, lineHeight: 1.5 }}>
              Crea tu cuenta ahora. El RUC se verifica al confirmar tu primer pedido.
            </div>
            {error && <p style={{ color: '#f87171', fontSize: 12, marginBottom: 14, padding: '10px 14px', background: 'rgba(248,113,113,0.1)', borderRadius: 8 }}>{error}</p>}
            <label style={{ display: 'block', fontSize: 9, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>RUC <span style={{ color: '#888', fontWeight: 400 }}>(opcional — se pide al pagar)</span></label>
            <input
              type="text" placeholder="20XXXXXXXXX" maxLength={11}
              value={ruc} onChange={e => simRUC(e.target.value.replace(/\D/g, ''))}
              style={{ ...inputStyle, border: rucEstado === 'ok' ? '1px solid #8faf8a' : rucEstado === 'err' ? '1px solid #ef4444' : '1px solid #2a2a2a' }}
            />
            {rucEstado === 'checking' && (
              <div style={{ fontSize: 11, color: '#888', marginTop: -10, marginBottom: 14 }}>⏳ Verificando en SUNAT…</div>
            )}
            {rucEstado === 'ok' && (
              <div style={{ fontSize: 11, fontWeight: 600, color: '#8faf8a', marginTop: -10, marginBottom: 14 }}>✓ RUC activo en SUNAT</div>
            )}
            {rucEstado === 'err' && (
              <div style={{ fontSize: 11, fontWeight: 600, color: '#ef4444', marginTop: -10, marginBottom: 14 }}>✗ {errorFormatoRuc(ruc, ['10', '20']) ?? 'RUC no encontrado en SUNAT'}</div>
            )}
            {rucEstado === 'inactivo' && (
              <div style={{ fontSize: 11, fontWeight: 600, color: '#ef4444', marginTop: -10, marginBottom: 14 }}>✗ Este RUC no figura como activo en SUNAT</div>
            )}
            {rucEstado === 'manual' && (
              <div style={{ fontSize: 11, color: '#d9a441', marginTop: -10, marginBottom: 14 }}>No pudimos consultar SUNAT ahora. Escribe la razón social; la verificamos antes de aprobar tu cuenta.</div>
            )}
            {(rucEstado === 'ok' || rucEstado === 'manual') && (
              <label style={{ display: 'block', fontSize: 9, fontWeight: 700, color: '#888', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Razón social</label>
            )}
            {(rucEstado === 'ok' || rucEstado === 'manual') && (
              <input
                type="text" placeholder={rucEstado === 'ok' ? 'Se auto-completa con el RUC' : 'Razón social como figura en SUNAT'}
                aria-label="Razón social"
                value={razonSocial} readOnly={rucEstado === 'ok'}
                onChange={e => { if (rucEstado !== 'ok') setRazonSocial(e.target.value) }}
                style={rucEstado === 'ok' ? { ...inputStyle, background: '#1a2a1a', color: '#8faf8a' } : inputStyle}
              />
            )}
            <button
              onClick={completarConDatosNegocio}
              disabled={cargando}
              style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: cargando ? 'not-allowed' : 'pointer', opacity: cargando ? 0.6 : 1, marginTop: 4 }}
            >
              {cargando ? 'Creando cuenta...' : 'Crear cuenta →'}
            </button>
            <div style={{ marginTop: 14, background: 'rgba(143,175,138,0.07)', border: '1px solid rgba(143,175,138,0.2)', borderRadius: 9, padding: '11px 13px', fontSize: 10, color: '#8faf8a', lineHeight: 1.6 }}>
              💡 El RUC es opcional al registrarte. Se verificará en SUNAT cuando llegues al paso de pago en tu primer pedido.
            </div>
          </div>
        )}

        {/* ── WhatsApp login (iter.20) ── */}
        {paso === 'wa_login' && (
          <div style={{ width: '100%', maxWidth: 320, display: 'flex', flexDirection: 'column' }}>
            <button onClick={() => { setError(null); setPaso('inicio') }} style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', cursor: 'pointer', fontSize: 11, marginBottom: 24, padding: 0, fontFamily: 'Montserrat, sans-serif', alignSelf: 'flex-start' }}>← Volver</button>
            <h2 style={{ margin: '0 0 4px', fontSize: 26, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>Ingresar</h2>
            <div style={{ fontSize: 9, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 24 }}>Por WhatsApp — sin contraseña</div>
            {error && <p style={{ color: '#f87171', fontSize: 12, marginBottom: 14, padding: '10px 14px', background: 'rgba(248,113,113,0.1)', borderRadius: 8 }}>{error}</p>}
            <label style={{ display: 'block', marginBottom: 5, fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', letterSpacing: '0.1em', textTransform: 'uppercase' }}>Número de celular <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
            <div style={{ display: 'flex', gap: 8, marginBottom: 6 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '11px 12px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'var(--tw-card)', fontSize: 13, fontWeight: 600, color: 'var(--tw-text)', whiteSpace: 'nowrap', flexShrink: 0, fontFamily: 'Montserrat, sans-serif' }}>🇵🇪 +51</div>
              <input type="tel" placeholder="987 654 321" maxLength={9} value={telefono} onChange={e => setTelefono(e.target.value)} autoComplete="tel" inputMode="numeric" style={{ ...inputStyle, flex: 1, marginBottom: 0, letterSpacing: '0.05em' }} />
            </div>
            <div style={{ fontSize: 10, color: 'var(--tw-text-muted)', marginBottom: 20 }}>{entrante ? 'Lo confirmarás con un mensaje. No tiene costo para ti.' : '9 dígitos · recibirás un código por WhatsApp'}</div>
            <button
              onClick={() => void pedirCodigoWa('wa_login')}
              disabled={cargando}
              style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: cargando ? 'not-allowed' : 'pointer', opacity: cargando ? 0.6 : 1, marginBottom: 14 }}
            >{cargando ? 'Verificando...' : entrante ? 'Continuar →' : 'Enviar código →'}</button>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0 12px' }}>
              <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
              <span style={{ fontSize: 10, color: 'var(--tw-text-muted)', fontWeight: 600 }}>O</span>
              <div style={{ flex: 1, height: 1, background: 'var(--tw-border)' }} />
            </div>
            <button onClick={handleGoogle} disabled={cargando} style={{ width: '100%', padding: '12px 24px', borderRadius: 10, border: '1px solid rgba(0,0,0,0.12)', background: '#fff', color: '#1a1a1a', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: cargando ? 'not-allowed' : 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, boxShadow: '0 2px 8px rgba(0,0,0,0.18)', marginBottom: 14, opacity: cargando ? 0.7 : 1 }}>
              {googleSvg} Continuar con Google
            </button>
          </div>
        )}

        {paso === 'wa_entrante' && sesionWa && (
          <IngresoWhatsapp telefono={telefono} sesion={sesionWa} onListo={entrarConWhatsapp}
            onOtroCodigo={() => pedirCodigoWa(volverWa)} onCambiarNumero={() => { setError(null); setPaso(volverWa) }} onGoogle={handleGoogle} />
        )}

        {/* ── WhatsApp OTP — verificación celular (B2C registro / login) ── */}
        {paso === 'wa_otp' && (() => {
          return (
            <div style={{ width: '100%', maxWidth: 360, display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center' }}>
              <div style={{ width: 64, height: 64, borderRadius: 16, background: 'rgba(37,211,102,.12)', border: '2px solid rgba(37,211,102,.4)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 16, fontSize: 28 }}>💬</div>
              <h2 style={{ margin: '0 0 6px', fontSize: 22, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }}>Revisa tu WhatsApp</h2>
              <p style={{ margin: '0 0 20px', fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>
                Te enviamos un código al <strong style={{ color: 'var(--tw-text)' }}>{telefono || 'número registrado'}</strong>.<br />Ingrésalo aquí para confirmar tu cuenta.
              </p>

              {/* Input código */}
              <form style={{ width: '100%' }} onSubmit={async e => {
                e.preventDefault()
                setError('')
                setCargando(true)
                try {
                  if (esLoginExistente) {
                    // Login flow: sin auth — el Lambda devuelve custom token
                    const res = await fetch(`${import.meta.env.VITE_LAMBDA_WA_URL}/wa/verify-login`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ telefono: telefono.trim(), codigo: codigoIngresado.trim().toUpperCase() }),
                    })
                    const json = await res.json() as { ok: boolean; token?: string; rol?: string | null; esNuevo?: boolean; error?: string }
                    if (json.ok && json.token) {
                      const { auth } = await import('@/shared/firebase')
                      const { signInWithCustomToken } = await import('firebase/auth')
                      await signInWithCustomToken(auth, json.token)
                      const rolExistente = json.rol as RolONE | null
                      if (!rolExistente || json.esNuevo) {
                        // Usuario autenticado por primera vez y aún sin rol asignado → "¿Quién eres?"
                        setEsLoginExistente(false)
                        marcarConfirmacionPendiente()
                        window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
                        setPaso('seleccion_rol_registro')
                      } else {
                        // Usuario existente con rol ya asignado → directo a su portal / destino
                        setRolRegistro(rolExistente)
                        setAnalyticsUser(auth.currentUser?.uid ?? '', rolExistente)
                        track('login_exitoso', { rolUsuario: rolExistente })
                        limpiarConfirmacion()
                        window.dispatchEvent(new Event(EVENTO_PERFIL_ACTUALIZADO))
                        redirigirSegunRol(rolExistente)
                      }
                    } else if (json.error === 'expirado') {
                      setError('El código expiró. Vuelve atrás y genera uno nuevo.')
                    } else {
                      setError('Código incorrecto. Revisa el mensaje en tu WhatsApp.')
                    }
                  } else {
                    // Registration flow: usuario ya autenticado anónimamente
                    if (!uidRegistrado) return
                    const { auth } = await import('@/shared/firebase')
                    const idToken = await auth.currentUser?.getIdToken()
                    const res = await fetch(`${import.meta.env.VITE_LAMBDA_WA_URL}/wa/verify-otp`, {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${idToken}` },
                      body: JSON.stringify({ codigo: codigoIngresado.trim().toUpperCase() }),
                    })
                    const json = await res.json() as { ok: boolean; error?: string }
                    if (json.ok) {
                      // onSnapshot lo detecta y avanza a wa_verificado
                    } else if (json.error === 'expirado') {
                      setError('El código expiró. Vuelve atrás y genera uno nuevo.')
                    } else {
                      setError('Código incorrecto. Revisa el mensaje en tu WhatsApp.')
                    }
                  }
                } catch {
                  setError('No se pudo verificar. Intenta de nuevo.')
                } finally {
                  setCargando(false)
                }
              }}>
                <input
                  style={{ ...inputStyle, textAlign: 'center', fontSize: 20, letterSpacing: '0.15em', fontWeight: 700, marginBottom: 12 }}
                  placeholder="CAFE-XXXXXXXX"
                  value={codigoIngresado}
                  onChange={e => setCodigoIngresado(e.target.value)}
                  autoComplete="one-time-code"
                  maxLength={13}
                />
                <button type="submit" disabled={cargando || codigoIngresado.length < 9} style={{
                  width: '100%', padding: 14, borderRadius: 10, border: 'none',
                  background: 'linear-gradient(135deg, var(--tw-terra) 0%, var(--tw-terra-h) 100%)',
                  color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif',
                  cursor: cargando ? 'wait' : 'pointer', opacity: cargando ? 0.7 : 1,
                }}>
                  {cargando ? 'Verificando…' : 'Confirmar código'}
                </button>
              </form>

              <div style={{ borderTop: '1px dashed rgba(255,255,255,.08)', paddingTop: 12, width: '100%', marginTop: 16 }}>
                {isDemo && (
                  <button
                    onClick={() => {
                      completarOnboarding('demo', rolRegistro || 'buyer_b2c', flujoOnb !== 'desconocido' ? flujoOnb : 'b2c', 'whatsapp')
                      setPaso('wa_verificado')
                    }}
                    style={{ width: '100%', padding: '11px', borderRadius: 10, border: '1px dashed var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', marginBottom: 8 }}
                  >▶ Simular: acceso confirmado</button>
                )}
              </div>
            </div>
          )
        })()}

        {/* ── Email login / registro / reset ── */}
        {/* AUTH-01 iter.26: flujos email/contraseña eliminados de la UI y del componente.
            Solo Google y WhatsApp. Para cuentas con email, el usuario puede autenticarse
            con Google usando el mismo email (Firebase account linking). */}

        {/* ── Registro Caficultor — Finca ── */}
        {/* AUTH-03: flujo de registro de finca eliminado. Los datos de finca se capturan
            desde el portal en /mi-finca después del alta. */}

        {/* ── Cargando sesión ── */}
        {paso === 'cargando' && (
          <div style={{ textAlign: 'center', width: '100%', maxWidth: 320 }}>
            <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(201,110,75,0.12)', border: '2px solid rgba(201,110,75,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', fontSize: 28 }}>☕</div>
            <div style={{ width: 48, height: 48, borderRadius: '50%', border: '4px solid #1e1e1e', borderTopColor: 'var(--tw-terra)', animation: 'spin 0.8s linear infinite', margin: '0 auto 24px' }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8 }}>Cargando tu cuenta…</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>Verificando tu sesión en TunayWasi</div>
          </div>
        )}

        {/* ── Creando Cuenta ── */}
        {paso === 'cargando_cuenta' && (
          <div style={{ textAlign: 'center', width: '100%', maxWidth: 320 }}>
            <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(201,110,75,0.12)', border: '2px solid rgba(201,110,75,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px', fontSize: 28 }}>☕</div>
            <div style={{ width: 48, height: 48, borderRadius: '50%', border: '4px solid #1e1e1e', borderTopColor: 'var(--tw-terra)', animation: 'spin 0.8s linear infinite', margin: '0 auto 24px' }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8 }}>Creando tu cuenta…</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>Configurando tu perfil en TunayWasi</div>
          </div>
        )}

        {/* ── Abriendo Google ── */}
        {paso === 'abriendo_google' && (
          <div style={{ textAlign: 'center', width: '100%', maxWidth: 320 }}>
            <div style={{ width: 68, height: 68, borderRadius: 18, background: 'linear-gradient(135deg,#4285F4 0%,#34A853 33%,#FBBC05 66%,#EA4335 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 900, color: '#fff', margin: '0 auto 24px', boxShadow: '0 6px 24px rgba(66,133,244,0.4)' }}>G</div>
            <div style={{ width: 48, height: 48, borderRadius: '50%', border: '4px solid #1e1e1e', borderTopColor: '#4285F4', animation: 'spin 0.8s linear infinite', margin: '0 auto 24px' }} />
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8 }}>Abriendo Google…</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6, maxWidth: 220, margin: '0 auto' }}>Se abrirá una ventana para que selecciones tu cuenta de Google.</div>
          </div>
        )}

        {/* ── Google Loading ── */}
        {paso === 'google_loading' && (
          <div style={{ textAlign: 'center', width: '100%', maxWidth: 320 }}>
            <div style={{ width: 68, height: 68, borderRadius: 18, background: 'linear-gradient(135deg,#4285F4 0%,#34A853 33%,#FBBC05 66%,#EA4335 100%)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 30, fontWeight: 900, color: '#fff', margin: '0 auto 24px', boxShadow: '0 6px 24px rgba(66,133,244,0.4)' }}>G</div>
            <div style={{ display: 'flex', gap: 7, justifyContent: 'center', marginBottom: 24 }}>
              {[{c:'#4285F4',d:'0s'},{c:'#34A853',d:'0.15s'},{c:'#FBBC05',d:'0.3s'},{c:'#EA4335',d:'0.45s'}].map(({c,d}) => (
                <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c, animation: `gldot 1.1s ease-in-out ${d} infinite` }} />
              ))}
            </div>
            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--tw-text)', marginBottom: 8 }}>Verificando tu cuenta…</div>
            <div style={{ fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.6, maxWidth: 220, margin: '0 auto' }}>Google confirmó tu identidad. Preparando tu perfil en TunayWasi.</div>
          </div>
        )}

        {/* ── Selector de rol legado (unificado en seleccion_rol_registro vía useEffect) ── */}
        {paso === 'wa_rol' && null}

        {/* ── Verifica tu correo ── */}
        {paso === 'wa_verificado' && (() => {
          const esSeller = rolRegistro === 'seller'
          const esB2B    = rolRegistro === 'buyer_b2b'
          return (
            <div style={{ width: '100%', maxWidth: 360, textAlign: 'center' }}>
              <div style={{ width: 68, height: 68, borderRadius: '50%', background: 'rgba(37,211,102,.15)', border: '2.5px solid #25D366', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px', fontSize: 28, color: '#25D366', fontWeight: 800 }}>✓</div>
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 14, background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.3)', fontSize: 10, fontWeight: 700, color: '#8faf8a', marginBottom: 12 }}>
                {esSeller ? 'Caficultor · Cuenta activa' : esB2B ? 'Negocio · Cuenta activa' : 'Comprador · Boleta electrónica'}
              </div>
              <h2 style={{ margin: '0 0 8px', fontSize: 24, fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, color: 'var(--tw-text)' }}>
                {esSeller && !entroConGoogle() ? '¡Número verificado!' : '¡Bienvenido/a!'}
              </h2>
              <p style={{ fontSize: 12, color: 'var(--tw-text-muted)', marginBottom: esSeller || esB2B ? 20 : 24, lineHeight: 1.6 }}>
                {esSeller
                  ? 'Puedes explorar el portal desde ya. Para publicar lotes, completa identidad y finca.'
                  : esB2B
                    ? 'Tu cuenta está activa. Puedes explorar el catálogo desde ya.'
                    : 'Tu cuenta está lista. DNI y dirección los completas en tu primera compra.'}
              </p>
              {esSeller && (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 20 }}>
                  <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '.1em', marginBottom: 4 }}>📋 Para publicar en el catálogo</div>
                  {/* ✓ completado */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 9, background: 'rgba(37,211,102,.06)', border: '1px solid rgba(37,211,102,.2)' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: '#25D366', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, color: '#fff', fontWeight: 800, flexShrink: 0 }}>✓</div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Registro completado</div>
                      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>{entroConGoogle() ? 'Cuenta de Google verificada' : 'Número verificado por WhatsApp'}</div>
                    </div>
                  </div>
                  {/* 2 identidad */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 9, background: 'var(--tw-card)', border: '1px solid var(--tw-border)' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--tw-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, color: 'var(--tw-text-muted)', flexShrink: 0 }}>2</div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Identidad</div>
                      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>DNI anverso · reverso · selfie</div>
                    </div>
                  </div>
                  {/* 3 finca */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 9, background: 'var(--tw-card)', border: '1px solid var(--tw-border)' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--tw-border)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800, color: 'var(--tw-text-muted)', flexShrink: 0 }}>3</div>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>Finca</div>
                      <div style={{ fontSize: 9, color: 'var(--tw-text-muted)' }}>Nombre, ubicación, variedades</div>
                    </div>
                  </div>
                </div>
              )}
              {esB2B && (
                <div style={{ background: 'rgba(201,110,75,.08)', border: '1px solid rgba(201,110,75,.2)', borderRadius: 10, padding: '12px 14px', textAlign: 'left', marginBottom: 16 }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--tw-terra)', marginBottom: 10 }}>📋 Para activar ventas mayoristas</div>
                  {[['1', 'Datos de empresa', 'RUC (11 dígitos) → auto-completa razón social en SUNAT'], ['2', 'Identidad del contacto', 'DNI + nombre del encargado'], ['3', 'Documento de respaldo', 'Ficha RUC en PDF o foto']].map(([num, titulo, desc], i) => (
                    <div key={i} style={{ display: 'flex', gap: 9, marginBottom: i < 2 ? 8 : 0, alignItems: 'flex-start' }}>
                      <div style={{ width: 18, height: 18, borderRadius: '50%', background: 'rgba(201,110,75,.2)', border: '1px solid rgba(201,110,75,.4)', color: 'var(--tw-terra)', fontSize: 9, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>{num}</div>
                      <div style={{ fontSize: 10, color: '#c4b297', lineHeight: 1.5 }}><strong style={{ color: 'var(--tw-text)' }}>{titulo}</strong><br /><span style={{ color: '#888' }}>{desc}</span></div>
                    </div>
                  ))}
                </div>
              )}
              {esSeller ? (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {error && <p role="alert" style={{ color: '#f87171', fontSize: 12, margin: 0 }}>{error}</p>}
                  <button onClick={entrarAlPortalCaficultor} style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>Ir a mi portal →</button>
                  <button onClick={() => { limpiarConfirmacion(); navigate('/') }} style={{ width: '100%', padding: '11px', borderRadius: 10, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 12, fontWeight: 600, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>Ver catálogo</button>
                </div>
              ) : (
                <button onClick={() => { limpiarConfirmacion(); irTrasAcceso(rolRegistro, true) }} style={{ width: '100%', padding: '14px', borderRadius: 10, border: 'none', background: 'var(--tw-terra)', color: '#fff', fontSize: 13, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer' }}>
                  {esB2B ? 'Ir al portal →' : 'Ver catálogo →'}
                </button>
              )}
            </div>
          )
        })()}

        {paso === 'verifica_correo' && (() => {
          // AUTH-04 fix: verifica_correo es código muerto en iter.26 — todos los flujos usan wa_verificado.
          // Si se alcanza por bug o deep-link, redirigir automáticamente al paso correcto.
          setPaso('wa_verificado')
          return null
        })()}

      </div>{/* /panel derecho */}
    </div>
  )
}

export default AuthScreen

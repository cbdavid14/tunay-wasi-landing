/**
 * RegistroEmprendedor.tsx — Registro B2B comprador (buyer_b2b)
 * Flujo (iter.16): 1 paso (nombre + celular + RUC) → WhatsApp OTP → Cuenta activa
 * US-01: validación RUC SUNAT, razón social autofill, rol buyer_b2b, estadoActivacion PENDING_DOCS
 */
import React, { useState, useRef, useEffect, Suspense, lazy } from 'react'
const QRCodeSVG = lazy(() => import('qrcode.react').then(m => ({ default: m.QRCodeSVG })))
import { navigate } from '@/router'
import { irALogin } from '../retorno'
import { auth } from '@/shared/firebase'
import { db } from '@/shared/firebase'
import { doc, setDoc, serverTimestamp, onSnapshot, waitForPendingWrites, getDocFromServer } from 'firebase/firestore'
import { claveRuc, errorFormatoRuc } from '../documentos'
import { completarOnboarding, useOnboardingTracking } from '../onboarding'
import { signInAnonymously, signOut } from 'firebase/auth'

// REG-04: comprador B2B con RUC 10 (persona natural con negocio) o 20 (persona jurídica)
const PREFIJOS_RUC_B2B = ['10', '20'] as const

type Paso = 0 | 1 | 'wa_otp' | 'confirmacion'
type RucEstado = 'idle' | 'checking' | 'ok' | 'err'

const inputStyle: React.CSSProperties = {
  width: '100%',
  padding: '11px 13px',
  borderRadius: 8,
  border: '1px solid var(--tw-border)',
  background: 'var(--tw-bg)',
  color: 'var(--tw-text)',
  fontSize: 13,
  fontFamily: 'Montserrat, sans-serif',
  outline: 'none',
  boxSizing: 'border-box',
}

const autofillStyle: React.CSSProperties = {
  ...inputStyle,
  background: 'var(--tw-sage-muted)',
  borderColor: 'var(--tw-sage)',
  color: 'var(--tw-sage)',
  fontWeight: 600,
}

const labelStyle: React.CSSProperties = {
  display: 'block',
  fontSize: 10,
  fontWeight: 700,
  color: 'var(--tw-text-muted)',
  marginBottom: 5,
  textTransform: 'uppercase',
  letterSpacing: '0.05em',
}

// ─── Barra de progreso ────────────────────────────────────────────────────────
const ProgressBar: React.FC<{ paso: Paso }> = ({ paso }) => {
  if (paso === 0) return null
  return (
    <div style={{ display: 'flex', gap: 6, marginBottom: 28 }}>
      <div style={{ flex: 1, height: 3, borderRadius: 2, background: 'var(--tw-terra)' }} />
    </div>
  )
}

// ─── Panel derecho (solo desktop) ────────────────────────────────────────────
const PanelDerecho: React.FC<{ tipo: 'b2b' | 'b2c' | null }> = ({ tipo }) => {
  const esB2C = tipo === 'b2c'
  return (
    <div style={{
      position: 'sticky', top: 76,
      background: 'var(--tw-card)',
      border: '1px solid var(--tw-border)',
      borderRadius: 16,
      overflow: 'hidden',
      fontFamily: 'Montserrat, sans-serif',
    }}>
      <div style={{
        background: esB2C ? 'var(--tw-terra-muted)' : 'var(--tw-sage-muted)',
        padding: '24px',
        borderBottom: '1px solid var(--tw-border)',
      }}>
        <p style={{ margin: '0 0 6px', fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', textTransform: 'uppercase', letterSpacing: '0.15em' }}>
          {esB2C ? 'Compradores B2C' : 'Compradores B2B'}
        </p>
        <h2 style={{ margin: '0 0 8px', fontSize: 21, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700, lineHeight: 1.2 }}>
          {esB2C ? <>Café de especialidad<br />directo al productor.</> : <>Lotes de especialidad<br />con factura electrónica.</>}
        </h2>
        <p style={{ margin: 0, fontSize: 12, color: 'var(--tw-text-muted)', lineHeight: 1.6 }}>
          {esB2C
            ? 'Compra con boleta electrónica. Registro simple con DNI.'
            : 'Compra directamente al productor. Facturación automática contra tu RUC activo en SUNAT.'}
        </p>
      </div>
      <div style={{ padding: '18px 20px' }}>
        <p style={{ margin: '0 0 10px', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-faint)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Lo que obtienes
        </p>
        {(esB2C ? [
          { icon: '☕', titulo: 'Catálogo completo', desc: 'Accede a todos los lotes disponibles para consumo personal.' },
          { icon: '🧾', titulo: 'Boleta electrónica', desc: 'Se genera automáticamente en cada compra con tu DNI.' },
          { icon: '📍', titulo: 'Dirección de entrega', desc: 'Guarda tu dirección favorita para pedidos rápidos.' },
        ] : [
          { icon: '📋', titulo: 'Acceso a lotes TYPE_A', desc: 'Lotes de especialidad SCA ≥ 80 pts, disponibles solo para compradores B2B.' },
          { icon: '🧾', titulo: 'Factura electrónica automática', desc: 'Se genera contra tu RUC al confirmar cada orden. Sin trámites.' },
          { icon: '💬', titulo: 'Negociación directa', desc: 'Envía ofertas de precio en lotes negociables. El caficultor responde en 48h.' },
        ]).map(b => (
          <div key={b.titulo} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: 12 }}>
            <span style={{ fontSize: 16, flexShrink: 0 }}>{b.icon}</span>
            <div>
              <p style={{ margin: 0, fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{b.titulo}</p>
              <p style={{ margin: '1px 0 0', fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.4 }}>{b.desc}</p>
            </div>
          </div>
        ))}
        <div style={{ marginTop: 14, padding: 12, borderRadius: 9, background: 'var(--tw-terra-muted)', border: '1px solid rgba(201,110,75,.2)' }}>
          <p style={{ margin: '0 0 2px', fontSize: 11, fontWeight: 700, color: 'var(--tw-terra)' }}>Escrow seguro</p>
          <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.4 }}>Tu pago queda retenido hasta que confirmas la recepción conforme.</p>
        </div>
      </div>
    </div>
  )
}

// ─── Simulación SUNAT ─────────────────────────────────────────────────────────
function consultarSunat(ruc: string): Promise<{ ok: boolean; razonSocial: string }> {
  return new Promise(resolve => {
    setTimeout(() => {
      if (ruc === '20000000001') {
        resolve({ ok: false, razonSocial: '' })
      } else if (ruc === '20601234565') {
        resolve({ ok: true, razonSocial: 'CAFÉ EL ORIGEN S.A.C.' })
      } else {
        resolve({ ok: true, razonSocial: 'EMPRESA DEMO S.A.C.' })
      }
    }, 900)
  })
}

// ─── Componente principal ─────────────────────────────────────────────────────
const RegistroEmprendedor: React.FC<{ isDemo: boolean }> = ({ isDemo }) => {
  // Paso 1 — Datos (nombre del representante + celular + RUC)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [ruc, setRuc] = useState('')
  const [razonSocial, setRazonSocial] = useState('')
  const [rucEstado, setRucEstado] = useState<RucEstado>('idle')
  const [codigoWa, setCodigoWa] = useState('')
  const [uidRegistrado, setUidRegistrado] = useState<string | null>(null)
  const [errorNumero, setErrorNumero] = useState<string | null>(null)

  // Estado general
  // GAP-F01-16: quien ya eligió "Negocio" (?tipo=negocio) no vuelve a ver Persona/Negocio
  const [paso, setPaso] = useState<Paso>(() => new URLSearchParams(window.location.search).get('tipo') === 'negocio' ? 1 : 0)
  const [tipo, setTipo] = useState<'b2b' | 'b2c' | null>(null)
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  // Embudo de onboarding (iter.16) — antes de cualquier return
  useOnboardingTracking(
    paso === 0 ? 'selector_tipo' : paso === 1 ? 'cuenta' : paso === 'wa_otp' ? 'cuenta' : 'confirmacion',
    paso === 0 ? 'desconocido' : 'b2b', 'whatsapp', error)

  const rucTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Listener Firestore: detecta telefonoVerificado:true o codigoWaError del Lambda
  useEffect(() => {
    if (paso !== 'wa_otp' || !uidRegistrado || isDemo) return
    const ref = doc(db, 'one_usuarios', uidRegistrado)
    const unsub = onSnapshot(ref, snap => {
      const data = snap.data()
      if (!data) return
      if (data.telefonoVerificado === true) {
        setPaso('confirmacion')
      } else if (data.codigoWaError === 'numero_incorrecto') {
        setErrorNumero(data.codigoWaErrorRemitente ?? 'otro número')
      }
    })
    return unsub
  }, [paso, uidRegistrado, isDemo])

  // ─── Selección de tipo ───────────────────────────────────────────────────────
  function handleConfirmTipo() {
    if (!tipo) return
    if (tipo === 'b2c') {
      navigate('/registro')
      return
    }
    setError(null)
    setPaso(1)
  }

  // ─── RUC handler ─────────────────────────────────────────────────────────────
  function handleRucChange(val: string) {
    const cleaned = val.replace(/\D/g, '').slice(0, 11)
    setRuc(cleaned)
    setRucEstado('idle')
    setRazonSocial('')

    if (rucTimerRef.current) clearTimeout(rucTimerRef.current)

    if (cleaned.length === 11) {
      // REG-04: formato + dígito verificador antes de consultar SUNAT
      if (errorFormatoRuc(cleaned, PREFIJOS_RUC_B2B)) { setRucEstado('err'); return }
      setRucEstado('checking')
      consultarSunat(cleaned).then(res => {
        if (res.ok) {
          setRucEstado('ok')
          setRazonSocial(res.razonSocial)
        } else {
          setRucEstado('err')
        }
      })
    }
  }

  // ─── Validaciones ────────────────────────────────────────────────────────────
  function validarPaso1(): string | null {
    if (!nombre.trim()) return 'Ingresa el nombre del representante.'
    if (!telefono.trim()) return 'Ingresa tu número de celular (WhatsApp).'
    const errFormato = errorFormatoRuc(ruc, PREFIJOS_RUC_B2B)
    if (errFormato) return errFormato
    if (rucEstado === 'checking') return 'Esperando verificación SUNAT...'
    if (rucEstado === 'err') return 'RUC no encontrado en SUNAT — revisa el número.'
    if (rucEstado !== 'ok') return 'Verifica el RUC antes de continuar.'
    return null
  }

  function generarCodigoWa(): string {
    // Regla 3: 8 hex chars → 4 294 967 296 combinaciones; single-use + expira 3 min (validado en Lambda)
    const bytes = new Uint8Array(4)
    crypto.getRandomValues(bytes)
    const hex = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('').toUpperCase()
    return `CAFE-${hex}`
  }

  function obtenerSessionId(): string {
    // Regla 2: anti-CSRF — un UUID por sesión de navegador, incluido en el mensaje wa.me
    const KEY = 'one_wa_session_id'
    let sid = sessionStorage.getItem(KEY)
    if (!sid) {
      const bytes = new Uint8Array(16)
      crypto.getRandomValues(bytes)
      sid = Array.from(bytes).map(b => b.toString(16).padStart(2, '0')).join('')
      sessionStorage.setItem(KEY, sid)
    }
    return sid
  }

  async function handleRegistrar() {
    const err = validarPaso1()
    if (err) { setError(err); return }
    setEnviando(true); setError(null)
    try {
      const codigo = generarCodigoWa()
      const sessionId = obtenerSessionId()
      setCodigoWa(codigo)
      if (!isDemo) {
        // Crear cuenta anónima en Firebase Auth; el webhook WhatsApp la vincula con teléfono
        await signOut(auth).catch(() => {})
        const cred = await signInAnonymously(auth)
        const uid = cred.user.uid
        setUidRegistrado(uid)
        // Regla 3: codigoWaExpira = ahora + 3 min; Lambda rechaza si Timestamp.now() > expira
        // Regla 2: sessionId = UUID del navegador; Lambda verifica que el mensaje incluya este valor
        // Regla 1: webhook valida X-Hub-Signature-256 (responsabilidad del Lambda /wa/callback)
        const expira = new Date(Date.now() + 3 * 60 * 1000)
        await setDoc(doc(db, 'one_usuarios', uid), {
          uid,
          nombre,
          telefono,
          rol: 'buyer_b2b',
          telefonoVerificado: false,
          codigoWa: codigo,
          codigoWaExpira: expira,
          codigoWaSessionId: sessionId,
          empresa: {
            ruc,
            razonSocial,
            estadoActivacion: 'PENDING_DOCS',
            solicitudAt: serverTimestamp(),
          },
          negocio: { distritoLocal: '', etapa: 'planificando', pedidoIds: [] },
          documentos: [claveRuc(ruc)],
          updatedAt: serverTimestamp(),
        }, { merge: true })
        await waitForPendingWrites(db)
        const serverSnap = await getDocFromServer(doc(db, 'one_usuarios', uid))
        console.log('[reg] doc en servidor:', serverSnap.exists(), '| uid:', uid, '| proyecto:', import.meta.env.VITE_FIREBASE_PROJECT_ID)
        if (!serverSnap.exists()) throw new Error(`Firestore rechazó el write (uid ${uid})`)
        completarOnboarding(uid, 'buyer_b2b', 'b2b', 'whatsapp')
      }
      setPaso('wa_otp')
    } catch (e: unknown) {
      const msg = String((e as { message?: string })?.message ?? e)
      setError(`Error al registrar: ${msg}`)
    } finally {
      setEnviando(false)
    }
  }

  async function handleSimularOtp() {
    if (!isDemo) return
    // Demo: simula que el webhook validó el OTP → cuenta activa
    await new Promise(r => setTimeout(r, 600))
    setPaso('confirmacion')
  }

  // ─── Pantalla WhatsApp OTP ────────────────────────────────────────────────────
  if (paso === 'wa_otp') {
    const sessionId = obtenerSessionId()
    const mensajeWa = `${codigoWa} ${sessionId}`
    const waLink = `https://wa.me/51905933391?text=${encodeURIComponent(mensajeWa)}`
    return (
      <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', fontFamily: 'Montserrat, sans-serif' }}>
        <div style={{ maxWidth: 400, width: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 18 }}>

          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: 44, marginBottom: 10 }}>💬</div>
            <h2 style={{ margin: '0 0 6px', fontSize: 22, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>
              Verifica tu celular
            </h2>
            <p style={{ margin: 0, fontSize: 12, color: 'var(--tw-text-muted)' }}>
              Escanea el QR o copia el código y envíalo manualmente.
            </p>
          </div>

          {/* Código + botón copiar */}
          <div style={{ width: '100%', background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 12, padding: '14px 20px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <p style={{ margin: '0 0 2px', fontSize: 10, fontWeight: 700, color: 'var(--tw-text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Tu código</p>
              <p style={{ margin: 0, fontSize: 24, fontWeight: 700, color: 'var(--tw-terra)', letterSpacing: '0.1em', fontFamily: 'monospace' }}>{codigoWa}</p>
            </div>
            <button
              onClick={() => navigator.clipboard.writeText(mensajeWa).catch(() => {})}
              style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid var(--tw-border)', background: 'transparent', color: 'var(--tw-text-muted)', fontSize: 11, fontWeight: 600, cursor: 'pointer', flexShrink: 0, fontFamily: 'Montserrat, sans-serif' }}
            >
              Copiar código
            </button>
          </div>

          {/* QR */}
          <div style={{ background: '#fff', padding: 14, borderRadius: 12, boxShadow: '0 2px 12px rgba(0,0,0,0.08)' }}>
            <Suspense fallback={<div style={{ width: 180, height: 180, background: '#eee', borderRadius: 4 }} />}>
              <QRCodeSVG value={waLink} size={180} />
            </Suspense>
          </div>

          {/* Nota número + opción manual */}
          <div style={{ width: '100%', textAlign: 'center' }}>
            {telefono && (
              <p style={{ margin: '0 0 6px', fontSize: 11, color: 'var(--tw-text-muted)' }}>
                💡 Si tienes dos WhatsApp, envía desde <strong style={{ color: 'var(--tw-text)' }}>{telefono}</strong>
              </p>
            )}
            <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-faint)' }}>
              ¿No funciona el QR? Copia el código y envíalo a{' '}
              <a href={`https://wa.me/51905933391`} target="_blank" rel="noopener noreferrer" style={{ color: 'var(--tw-terra)', textDecoration: 'none', fontWeight: 600 }}>
                905 933 391
              </a>
            </p>
          </div>

          {errorNumero ? (
            <div style={{ width: '100%', padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.3)', textAlign: 'center' }}>
              <p style={{ margin: 0, fontSize: 12, color: '#ef4444', lineHeight: 1.6 }}>
                ⚠️ Detectamos el mensaje desde <strong>{errorNumero}</strong>.<br />
                Envía el código desde <strong>{telefono}</strong>.
              </p>
            </div>
          ) : (
            <p style={{ textAlign: 'center', fontSize: 11, color: 'var(--tw-text-muted)', margin: 0 }}>
              Esperando verificación… El código caduca en 3 minutos.
            </p>
          )}

          {isDemo && (
            <button onClick={handleSimularOtp} style={{
              width: '100%', padding: 11, borderRadius: 10, border: '1px dashed var(--tw-terra)',
              background: 'transparent', color: 'var(--tw-terra)', fontSize: 12, fontWeight: 700, cursor: 'pointer',
            }}>
              Simular verificación (demo)
            </button>
          )}
        </div>
      </div>
    )
  }

  // ─── Pantalla confirmación (cuenta activa + PENDING_DOCS) ─────────────────────
  if (paso === 'confirmacion') {
    const pasos = [
      { n: 1, titulo: 'Datos de empresa', desc: 'RUC → auto-completa razón social, valida en SUNAT' },
      { n: 2, titulo: 'Identidad del representante', desc: 'DNI + nombre del encargado + foto/documento del DNI' },
      { n: 3, titulo: 'Ficha RUC', desc: 'PDF o foto — confirma que la empresa existe' },
    ]
    return (
      <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px 16px', fontFamily: 'Montserrat, sans-serif' }}>
        <div style={{ maxWidth: 480, width: '100%' }}>
          <div style={{ textAlign: 'center', marginBottom: 20 }}>
            <div style={{
              width: 72, height: 72, borderRadius: '50%',
              background: 'var(--tw-sage-muted)', border: '2px solid var(--tw-sage)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              margin: '0 auto 18px', fontSize: 32, color: 'var(--tw-sage)',
            }}>✓</div>
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 20, background: 'rgba(143,175,138,.12)', border: '1px solid rgba(143,175,138,.4)', fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', marginBottom: 16 }}>
              Negocio · Cuenta activa
            </div>
            <h2 style={{ margin: '0 0 6px', fontSize: 22, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>
              ¡Bienvenido/a!
            </h2>
            <p style={{ margin: '0 0 4px', fontSize: 13, color: 'var(--tw-text-muted)' }}>Tu cuenta está activa.</p>
            <p style={{ margin: '0 0 20px', fontSize: 11, color: 'var(--tw-text-faint)' }}>Puedes explorar el portal desde ya.</p>
          </div>

          {/* Banner activación ventas mayoristas */}
          <div style={{ background: 'rgba(201,110,75,.06)', border: '1px solid rgba(201,110,75,.25)', borderRadius: 12, padding: '16px 18px', marginBottom: 20 }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 700, color: 'var(--tw-terra)' }}>📋 Para activar ventas mayoristas</p>
            {pasos.map(p => (
              <div key={p.n} style={{ display: 'flex', gap: 10, alignItems: 'flex-start', marginBottom: p.n < 3 ? 10 : 0 }}>
                <div style={{ width: 22, height: 22, borderRadius: '50%', background: 'var(--tw-terra)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 700, flexShrink: 0 }}>{p.n}</div>
                <div>
                  <p style={{ margin: '0 0 1px', fontSize: 11, fontWeight: 700, color: 'var(--tw-text)' }}>{p.titulo}</p>
                  <p style={{ margin: 0, fontSize: 10, color: 'var(--tw-text-muted)', lineHeight: 1.4 }}>{p.desc}</p>
                </div>
              </div>
            ))}
          </div>

          <a href="/portal" onClick={(e) => { e.preventDefault(); navigate('/portal') }} style={{
            display: 'block', padding: 14, borderRadius: 10, textAlign: 'center',
            background: 'var(--tw-terra)', color: '#fff', textDecoration: 'none', fontSize: 14, fontWeight: 700,
          }}>
            Ir al portal →
          </a>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--tw-bg)', fontFamily: 'Montserrat, sans-serif' }}>
      {/* Header */}
      <header style={{ height: 52, padding: '0 32px', borderBottom: '1px solid var(--tw-border)', display: 'flex', alignItems: 'center', gap: 16 }}>
        {paso === 0 ? (
          <a href="/" onClick={(e) => { e.preventDefault(); navigate('/') }} style={{ fontSize: 12, color: 'var(--tw-text-muted)', textDecoration: 'none' }}>← Volver al catálogo</a>
        ) : (
          <button
            onClick={() => { setError(null); setPaso(p => (p === 'wa_otp' ? 1 : p === 1 ? 0 : 0)) }}
            style={{ background: 'none', border: 'none', color: 'var(--tw-text-muted)', fontSize: 12, cursor: 'pointer', padding: 0 }}
          >
            ← Volver
          </button>
        )}
        <span style={{ color: 'var(--tw-border)' }}>|</span>
        <p style={{ margin: 0, fontSize: 18, fontWeight: 700, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif' }}>Tunay · Wasi</p>
      </header>

      {/* CSS responsive */}
      <style>{`
        @media (max-width: 700px) {
          .reg-b2b-grid { grid-template-columns: 1fr !important; }
          .reg-b2b-panel { display: none !important; }
          .reg-b2b-pass-row { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div className="reg-b2b-grid" style={{
        maxWidth: 960,
        margin: '0 auto',
        padding: '48px 32px 80px',
        display: 'grid',
        gridTemplateColumns: '1fr 360px',
        gap: 48,
        alignItems: 'start',
      }}>
        {/* Columna izquierda — form */}
        <div style={{ background: 'var(--tw-card)', border: '1px solid var(--tw-border)', borderRadius: 16, padding: 32 }}>
          <ProgressBar paso={paso} />

          {/* ── PASO 0: Selección de tipo ── */}
          {paso === 0 && (
            <div>
              <p style={{ margin: '0 0 6px', fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Registro</p>
              <h1 style={{ margin: '0 0 4px', fontSize: 24, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>¿Cómo quieres registrarte?</h1>
              <p style={{ margin: '0 0 24px', fontSize: 12, color: 'var(--tw-text-muted)' }}>Elige el tipo de cuenta según tu perfil.</p>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, marginBottom: 20 }}>
                {[
                  { key: 'b2c' as const, emoji: '🧑', titulo: 'Persona', desc: 'Compro café para consumo personal.', badge: 'DNI' },
                  { key: 'b2b' as const, emoji: '🏢', titulo: 'Negocio', desc: 'Compro para mi empresa con factura.', badge: 'RUC' },
                ].map(opt => (
                  <button
                    key={opt.key}
                    onClick={() => setTipo(opt.key)}
                    style={{
                      background: tipo === opt.key ? 'var(--tw-terra-muted)' : 'var(--tw-card)',
                      border: `2px solid ${tipo === opt.key ? 'var(--tw-terra)' : 'var(--tw-border)'}`,
                      borderRadius: 12,
                      padding: '20px 16px',
                      cursor: 'pointer',
                      textAlign: 'left',
                      transition: 'border-color 0.2s, background 0.2s',
                    }}
                  >
                    <div style={{ fontSize: 28, marginBottom: 8 }}>{opt.emoji}</div>
                    <p style={{ margin: '0 0 4px', fontSize: 14, fontWeight: 700, color: 'var(--tw-text)' }}>{opt.titulo}</p>
                    <p style={{ margin: '0 0 10px', fontSize: 11, color: 'var(--tw-text-muted)', lineHeight: 1.4 }}>{opt.desc}</p>
                    <span style={{ display: 'inline-block', padding: '2px 8px', borderRadius: 20, background: 'var(--tw-terra-muted)', border: '1px solid rgba(201,110,75,.3)', fontSize: 9, fontWeight: 700, color: 'var(--tw-terra)' }}>{opt.badge}</span>
                  </button>
                ))}
              </div>

              {tipo && (
                <p style={{ margin: '0 0 14px', fontSize: 11, color: 'var(--tw-sage)', textAlign: 'center' }}>
                  {tipo === 'b2b' ? '→ Flujo B2B: nombre + celular + RUC → WhatsApp OTP' : '→ Flujo B2C: nombre + celular → WhatsApp OTP'}
                </p>
              )}

              <button
                onClick={handleConfirmTipo}
                disabled={!tipo}
                style={{
                  width: '100%', padding: 14, borderRadius: 10,
                  background: tipo ? 'var(--tw-terra)' : 'var(--tw-border)',
                  color: tipo ? '#fff' : 'var(--tw-text-faint)',
                  border: 'none', fontSize: 14, fontWeight: 700,
                  cursor: tipo ? 'pointer' : 'not-allowed',
                  opacity: tipo ? 1 : 0.5,
                  transition: 'background 0.2s, color 0.2s, opacity 0.2s',
                }}
              >
                Continuar →
              </button>
            </div>
          )}

          {/* ── PASO 1: Datos (nombre + celular + RUC) ── */}
          {paso === 1 && (
            <div>
              <p style={{ margin: '0 0 6px', fontSize: 10, fontWeight: 700, color: 'var(--tw-sage)', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Negocio · Paso 1 de 1</p>
              <h1 style={{ margin: '0 0 4px', fontSize: 24, color: 'var(--tw-text)', fontFamily: 'Cormorant Garamond, serif', fontWeight: 700 }}>Crea tu cuenta</h1>
              <p style={{ margin: '0 0 24px', fontSize: 12, color: 'var(--tw-text-muted)' }}>Acceso al catálogo de lotes TYPE_A y precios por volumen.</p>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                <div>
                  <label style={labelStyle}>Nombre del representante <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
                  <input type="text" placeholder="María García López" value={nombre} onChange={e => setNombre(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>Número de celular (WhatsApp) <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
                  <input type="tel" placeholder="+51 999 000 000" value={telefono} onChange={e => setTelefono(e.target.value)} style={inputStyle} />
                </div>
                <div>
                  <label style={labelStyle}>RUC <span style={{ color: 'var(--tw-terra)' }}>*</span></label>
                  <input
                    type="text"
                    placeholder="20XXXXXXXXX"
                    value={ruc}
                    onChange={e => handleRucChange(e.target.value)}
                    maxLength={11}
                    style={{
                      ...inputStyle,
                      borderColor: rucEstado === 'ok' ? 'var(--tw-sage)' : rucEstado === 'err' ? '#ef4444' : 'var(--tw-border)',
                    }}
                  />
                  {rucEstado === 'checking' && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 5, fontSize: 11, color: 'var(--tw-text-muted)' }}>
                      <div style={{ width: 11, height: 11, border: '2px solid var(--tw-border)', borderTopColor: 'var(--tw-terra)', borderRadius: '50%', animation: 'spin .6s linear infinite', flexShrink: 0 }} />
                      Verificando en SUNAT…
                    </div>
                  )}
                  {rucEstado === 'ok' && <p style={{ margin: '5px 0 0', fontSize: 11, fontWeight: 600, color: 'var(--tw-sage)' }}>✓ RUC verificado en SUNAT</p>}
                  {rucEstado === 'err' && <p style={{ margin: '5px 0 0', fontSize: 11, fontWeight: 600, color: '#ef4444' }}>✗ {errorFormatoRuc(ruc, PREFIJOS_RUC_B2B) ?? 'RUC no encontrado en SUNAT — revisa el número'}</p>}
                </div>
                <div>
                  <label style={labelStyle}>Razón social</label>
                  <input
                    type="text"
                    placeholder="Se completa automáticamente desde SUNAT"
                    value={razonSocial}
                    readOnly
                    style={razonSocial ? autofillStyle : inputStyle}
                  />
                  <p style={{ margin: '4px 0 0', fontSize: 9, color: 'var(--tw-text-faint)' }}>Auto-completado al verificar el RUC. No editable.</p>
                </div>
              </div>

              {error && <p style={{ margin: '12px 0 0', padding: '10px 14px', borderRadius: 8, background: 'rgba(239,68,68,.1)', border: '1px solid rgba(239,68,68,.3)', fontSize: 12, color: '#ef4444' }}>{error}</p>}

              <button onClick={handleRegistrar} disabled={enviando} style={{ marginTop: 22, width: '100%', padding: 14, borderRadius: 10, background: enviando ? 'var(--tw-text-faint)' : 'var(--tw-terra)', color: '#fff', border: 'none', fontSize: 14, fontWeight: 700, cursor: enviando ? 'not-allowed' : 'pointer' }}>
                {enviando ? 'Registrando...' : 'Registrarme →'}
              </button>
              <p style={{ margin: '12px 0 0', fontSize: 11, color: 'var(--tw-text-faint)', textAlign: 'center' }}>
                ¿Ya tienes cuenta?{' '}
                <a href="/login" onClick={(e) => { e.preventDefault(); irALogin() }} style={{ color: 'var(--tw-terra)', textDecoration: 'none', fontWeight: 700 }}>Inicia sesión</a>
              </p>
            </div>
          )}
        </div>

        {/* Panel derecho */}
        <div className="reg-b2b-panel">
          <PanelDerecho tipo={tipo} />
        </div>
      </div>

      <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
    </div>
  )
}

export default RegistroEmprendedor

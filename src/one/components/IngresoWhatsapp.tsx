// Ingreso por WhatsApp sin costo: la persona nos envía el código desde su celular y esta pantalla,
// que pregunta cada 3 segundos, entra sola. Servidor: lambda/whatsapp-otp/entrante.js
// Mockup: tunay-wasi-docs/static/mockups/screens/captacion-primera-etapa.html (pasos numero, waMio y waError)
import React, { useEffect, useState } from 'react'
import { QRCodeSVG } from 'qrcode.react'

const API = import.meta.env.VITE_LAMBDA_WA_URL
const NUMERO = '51905933391'

export interface SesionEntrante { codigo: string; secreto: string; expiraEnSeg: number }
export interface IngresoListo { token: string; rol: string | null; esNuevo: boolean }

export const mensajeWhatsapp = (codigo: string) => `https://wa.me/${NUMERO}?text=${encodeURIComponent(`${codigo}\nQuiero ingresar a TunayWasi`)}`

export async function llamarWa(ruta: string, cuerpo: object): Promise<Record<string, unknown>> {
  const res = await fetch(`${API}/wa/${ruta}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cuerpo) })
  return await res.json() as Record<string, unknown>
}

const esCelular = () => window.matchMedia('(pointer: coarse)').matches
const titulo: React.CSSProperties = { margin: '0 0 8px', fontSize: 26, fontFamily: 'Cormorant Garamond, serif', color: 'var(--tw-text)', fontWeight: 700 }
const parrafo: React.CSSProperties = { margin: '0 0 16px', fontSize: 14, lineHeight: 1.6, color: 'var(--tw-text-muted)' }
const boton: React.CSSProperties = { display: 'block', width: '100%', boxSizing: 'border-box', padding: 14, borderRadius: 10, border: 'none', fontSize: 14, fontWeight: 700, fontFamily: 'Montserrat, sans-serif', cursor: 'pointer', textAlign: 'center', textDecoration: 'none', marginTop: 10 }
const terra = { ...boton, background: 'var(--tw-terra)', color: '#fff' }
const linea = { ...boton, background: 'none', border: '1px solid var(--tw-border)', color: 'var(--tw-text)' }

interface Props {
  telefono: string
  sesion: SesionEntrante
  /** Crea otra sesión para el mismo número. */
  onOtroCodigo: () => Promise<void>
  onCambiarNumero: () => void
  onGoogle: () => void
  onListo: (r: IngresoListo) => Promise<void>
}

const IngresoWhatsapp: React.FC<Props> = ({ telefono, sesion, onOtroCodigo, onCambiarNumero, onGoogle, onListo }) => {
  const [fallo, setFallo] = useState<'vencido' | 'otro' | 'ingreso' | null>(null)
  const [sinRed, setSinRed] = useState(false)
  const [entrando, setEntrando] = useState(false)
  const [pidiendo, setPidiendo] = useState(false)
  const [quedan, setQuedan] = useState(sesion.expiraEnSeg)
  const [movil] = useState(esCelular)
  const alListo = React.useRef(onListo)
  alListo.current = onListo

  useEffect(() => {
    setFallo(null); setSinRed(false); setEntrando(false)
    const fin = Date.now() + sesion.expiraEnSeg * 1000
    let vivo = true
    let espera: ReturnType<typeof setTimeout> | undefined
    let preguntando = false
    const reloj = setInterval(() => setQuedan(Math.max(0, Math.ceil((fin - Date.now()) / 1000))), 1000)
    setQuedan(sesion.expiraEnSeg)
    async function preguntar() {
      if (!vivo || preguntando) return
      preguntando = true
      clearTimeout(espera)
      let seguir = true
      try {
        const r = await llamarWa('estado-login', { codigo: sesion.codigo, secreto: sesion.secreto })
        if (!vivo) return
        setSinRed(false)
        if (r.estado === 'listo' && typeof r.token === 'string') {
          seguir = false
          setEntrando(true)
          try { await alListo.current({ token: r.token, rol: (r.rol as string | null) ?? null, esNuevo: r.esNuevo === true }) } catch (e) {
            console.error('[IngresoWhatsapp]', e)
            if (vivo) { setEntrando(false); setFallo('ingreso') }
          }
        } else if (r.estado === 'otro_numero') { seguir = false; setFallo('otro') }
        else if (['expirado', 'usado', 'no_encontrado'].includes(String(r.error))) { seguir = false; setFallo('vencido') }
      } catch { if (vivo) setSinRed(true) } finally {
        preguntando = false
        if (vivo && seguir) espera = setTimeout(preguntar, 3000)
      }
    }
    espera = setTimeout(preguntar, 3000)
    // Al volver de WhatsApp pregunta de inmediato: el navegador frena los relojes de una pestaña oculta.
    const alVolver = () => { if (document.visibilityState === 'visible' && espera) void preguntar() }
    document.addEventListener('visibilitychange', alVolver)
    return () => { vivo = false; clearTimeout(espera); clearInterval(reloj); document.removeEventListener('visibilitychange', alVolver) }
  }, [sesion])

  async function otro() {
    setPidiendo(true)
    try { await onOtroCodigo() } finally { setPidiendo(false) }
  }

  if (fallo) return (
    <div style={{ width: '100%', maxWidth: 340 }} role="alert">
      <h2 style={titulo}>{fallo === 'vencido' ? 'El código venció' : fallo === 'otro' ? 'El mensaje llegó de otro número' : 'No pudimos entrar a tu cuenta'}</h2>
      <p style={parrafo}>{fallo === 'otro' ? <>Envíalo desde el WhatsApp <b style={{ color: 'var(--tw-text)' }}>{telefono}</b> o cambia el número.</> : 'Saca un código nuevo y envíalo antes de 3 minutos.'}</p>
      <button type="button" style={{ ...terra, opacity: pidiendo ? .6 : 1 }} disabled={pidiendo} onClick={() => void otro()}>{pidiendo ? 'Un momento…' : fallo === 'otro' ? 'Intentar de nuevo' : 'Sacar otro código'}</button>
      <button type="button" style={linea} onClick={onCambiarNumero}>Cambiar número</button>
      <button type="button" style={{ ...linea, border: 'none', color: 'var(--tw-text-muted)' }} onClick={onGoogle}>Entrar con Google</button>
    </div>
  )

  return (
    <div style={{ width: '100%', maxWidth: 340 }}>
      <h2 style={titulo}>Confirma tu número</h2>
      <p style={parrafo}>{movil ? <>Envíanos este código desde el WhatsApp <b style={{ color: 'var(--tw-text)' }}>{telefono}</b>. El mensaje ya está escrito.</>
        : <>Escanea el QR con tu celular y envíanos el mensaje desde el WhatsApp <b style={{ color: 'var(--tw-text)' }}>{telefono}</b>.</>}</p>
      {!movil && <div style={{ background: '#fff', borderRadius: 14, padding: 16, width: 'fit-content', margin: '0 auto 14px' }}>
        <QRCodeSVG value={mensajeWhatsapp(sesion.codigo)} size={172} fgColor="#1f3028" bgColor="#ffffff" level="M" title="Código QR para abrir WhatsApp con el mensaje escrito" />
      </div>}
      <div style={{ border: '1px dashed var(--tw-border)', borderRadius: 10, padding: 14, textAlign: 'center', fontSize: 20, fontWeight: 700, letterSpacing: '.06em', color: 'var(--tw-text)' }}>{sesion.codigo}</div>
      <a href={mensajeWhatsapp(sesion.codigo)} target="_blank" rel="noopener noreferrer" style={movil ? { ...boton, background: '#1f8a4c', color: '#fff' } : linea}>
        {movil ? 'Abrir WhatsApp' : 'Usar WhatsApp en esta computadora'}
      </a>
      <p role="status" style={{ ...parrafo, margin: '16px 0 6px', textAlign: 'center', color: 'var(--tw-text)' }}>
        {entrando ? 'Listo, entrando…' : sinRed ? 'Sin conexión. Seguimos intentando…' : 'Esperando tu mensaje…'}
      </p>
      <p style={{ ...parrafo, fontSize: 12.5, textAlign: 'center', margin: 0 }}>
        Envíalo solo si tú abriste TunayWasi. Vence en {Math.floor(quedan / 60)}:{String(quedan % 60).padStart(2, '0')}.
      </p>
      <button type="button" style={{ ...linea, border: 'none', color: 'var(--tw-text-muted)' }} onClick={onCambiarNumero}>Cambiar número</button>
    </div>
  )
}

export default IngresoWhatsapp

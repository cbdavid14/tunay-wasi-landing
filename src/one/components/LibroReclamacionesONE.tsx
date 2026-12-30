// /reclamaciones · Mockup: tunay-wasi-docs/static/mockups/screens/landing-libro-reclamaciones.html
// Hoja de reclamación (Ley 29571 y Ley 32495). Se guarda en `reclamaciones`; solo la lee el admin.
import React, { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { ConIndice, Ir, Marco } from '../publicas/Marco'
import { enlaceWhatsapp } from '../publicas/sesion'

const VACIO = { tipoReclamo: 'reclamo', tipoPersona: 'natural', nombre: '', dni: '', telefono: '', email: '', domicilio: '', pedidoId: '', monto: '', detalle: '', solucion: '' }
type Campo = keyof typeof VACIO

const Formulario: React.FC = () => {
  const [f, setF] = useState(VACIO)
  const [estado, setEstado] = useState<'llenar' | 'enviando'>('llenar')
  const [error, setError] = useState('')
  const [codigo, setCodigo] = useState('')
  const natural = f.tipoPersona === 'natural'
  const pon = (k: Campo, v: string) => setF(x => ({ ...x, [k]: v }))

  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const d = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.trim()])) as typeof VACIO
    const falta = !d.nombre ? (natural ? 'Escribe tu nombre completo.' : 'Escribe la razón social.')
      : natural ? (!/^[0-9A-Za-z]{8,12}$/.test(d.dni) && 'Revisa tu DNI o CE.') : (!/^\d{11}$/.test(d.dni) && 'El RUC debe tener 11 números.')
    const otra = falta || (!/^\S+@\S+\.\S+$/.test(d.email) ? 'Revisa tu correo.' : !d.domicilio ? 'Escribe tu domicilio.' : !d.detalle ? 'Cuéntanos qué pasó.' : !d.solucion ? 'Escribe qué solución pides.' : '')
    if (otra) return setError(otra)
    setError(''); setEstado('enviando')
    try {
      const ref = await addDoc(collection(db, 'reclamaciones'), { ...d, creadoEn: serverTimestamp(), estado: 'pendiente' })
      setCodigo('REC-' + ref.id.slice(0, 8).toUpperCase())
      document.getElementById('registrar')?.scrollIntoView()
    } catch (err) {
      console.error('[LibroReclamaciones]', err)
      setError('No se pudo enviar. Inténtalo de nuevo o escríbenos a tunaywasi@gmail.com.')
    } finally { setEstado('llenar') }
  }

  if (codigo) return (
    <div className="tarj" role="status"><h3>✅ Recibimos tu {f.tipoReclamo}</h3><p>Tu código es <b>{codigo}</b>. Guárdalo para consultar tu caso.</p>
      <p style={{ marginTop: 10 }}>Te responderemos a <b>{f.email.trim()}</b> en un máximo de <b>15 días hábiles</b>.</p>
      <button type="button" className="cta lin" style={{ marginTop: 18 }} onClick={() => { setCodigo(''); setF(VACIO) }}>Registrar otro</button></div>
  )
  const par = (k: Campo, ops: [string, string][]) => <div className="fil" role="group">{ops.map(([v, t]) => <button key={v} type="button" aria-pressed={f[k] === v} onClick={() => pon(k, v)}>{t}</button>)}</div>
  const campo = (k: Campo, t: string, max: number, extra: React.InputHTMLAttributes<HTMLInputElement> = {}) => <><label htmlFor={`l-${k}`}>{t}</label><input id={`l-${k}`} maxLength={max} value={f[k]} onChange={e => pon(k, e.target.value)} {...extra} /></>
  const texto = (k: Campo, t: string, max: number, filas: number) => <><label htmlFor={`l-${k}`}>{t}</label><textarea id={`l-${k}`} rows={filas} maxLength={max} value={f[k]} onChange={e => pon(k, e.target.value)} /></>
  return (
    <form className="camp" onSubmit={e => void enviar(e)} noValidate>
      <h4 style={{ marginTop: 0 }}>¿Qué quieres registrar?</h4>{par('tipoReclamo', [['reclamo', 'Reclamo'], ['queja', 'Queja']])}
      <p>{f.tipoReclamo === 'reclamo' ? <><b>Reclamo:</b> el producto o el servicio no fue lo que esperabas.</> : <><b>Queja:</b> no te gustó cómo te atendimos.</>}</p>
      <h4>¿Quién reclama?</h4>{par('tipoPersona', [['natural', 'Una persona'], ['juridica', 'Una empresa']])}
      {campo('nombre', natural ? 'Nombre completo' : 'Razón social', 200, { autoComplete: natural ? 'name' : 'organization' })}
      <div className="par"><div>{campo('dni', natural ? 'DNI o CE' : 'RUC', natural ? 12 : 11, { inputMode: natural ? 'text' : 'numeric' })}</div><div>{campo('telefono', 'Celular', 30, { inputMode: 'tel', autoComplete: 'tel' })}</div></div>
      {campo('email', 'Correo', 200, { type: 'email', autoComplete: 'email' })}{campo('domicilio', 'Domicilio', 300, { autoComplete: 'street-address' })}
      <div className="par"><div>{campo('pedidoId', 'N.° de pedido (si tienes)', 60)}</div><div>{campo('monto', 'Monto reclamado en S/ (opcional)', 20, { inputMode: 'decimal' })}</div></div>
      {texto('detalle', '¿Qué pasó?', 5000, 4)}{texto('solucion', '¿Qué solución pides?', 2000, 2)}
      <p className="err-p" role="alert">{error}</p>
      <button className="cta" style={{ marginTop: 22 }} disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : `Registrar ${f.tipoReclamo}`}</button>
      <p style={{ marginTop: 12 }}>Usamos tus datos solo para atender tu caso. <Ir href="/privacidad">Privacidad de datos</Ir></p>
    </form>
  )
}

const SECCIONES: [string, string, React.ReactNode][] = [
  ['cual', '¿Es la opción que necesitas?', <div className="rej dos" style={{ marginTop: 6 }}>
    <div className="tarj"><h3>📦 Problema con un pedido</h3><p>Café dañado, incompleto o que no llegó. Repórtalo desde tu pedido: es más rápido y guardamos el pago mientras lo resolvemos.</p><p style={{ marginTop: 12 }}><a href={enlaceWhatsapp('Hola, tengo un problema con mi pedido')} target="_blank" rel="noopener noreferrer">Pedir ayuda</a></p></div>
    <div className="tarj"><h3>📋 Dejar un registro formal</h3><p>Para reclamar contra TunayWasi o si no quedaste conforme con nuestra respuesta. Puedes usarlo en cualquier momento.</p><p style={{ marginTop: 12 }}><a href="#registrar" onClick={e => { e.preventDefault(); document.getElementById('registrar')?.scrollIntoView() }}>Ir al formulario</a></p></div></div>],
  ['registrar', 'Registrar un reclamo o queja', <Formulario />],
  ['despues', 'Qué pasa después', <><ol className="guia-p"><li><b>Recibes tu código</b>Aparece al registrar. Guárdalo.</li><li><b>Revisamos tu caso</b>Si falta algo, te escribimos.</li><li><b>Te respondemos</b>En 15 días hábiles como máximo.</li><li><b>¿No estás conforme?</b>Puedes acudir a INDECOPI con tu código. Reclamar aquí no te impide hacerlo antes.</li></ol>
    <p><b>ALPASO LIVE COMMERCE S.A.C.</b> · RUC 20615431631 · Cal. El Greco 223 Dpto. 302, San Borja, Lima · tunaywasi@gmail.com</p></>],
]

const LibroReclamacionesONE: React.FC = () => <Marco volver><ConIndice secciones={SECCIONES} cabecera={<><span className="cupo">📋 Ley 32495 · Gratis</span><h2 role="heading" aria-level={1}>Libro de <em>Reclamaciones</em></h2><p>Conforme al Código de Protección y Defensa del Consumidor. No necesitas tener una cuenta. Te respondemos en un máximo de 15 días hábiles.</p></>} /></Marco>

export default LibroReclamacionesONE

// Guía para el hogar y plantilla de costos: el correo queda en `one_leads` y se avisa al servicio que la envía.
// Mockup: tunay-wasi-docs/static/mockups/landing-interactivo.js (paso «regalo»)
import React, { useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { BotonIngreso, Ventana } from './Marco'
import { useEnLista } from '../features'

const API = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'

export const Regalo: React.FC<{ tipo: 'b2c' | 'b2b'; onCerrar: () => void }> = ({ tipo, onCerrar }) => {
  const negocio = tipo === 'b2b'
  const enLista = useEnLista()
  const [f, setF] = useState({ nombre: '', empresa: '', email: '', volumenMensual: 'menos-10kg', etapa: 'explorando' })
  const [estado, setEstado] = useState<'llenar' | 'enviando' | 'listo'>('llenar')
  const [error, setError] = useState('')
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const email = f.email.trim()
    if (f.nombre.trim().length < 2) return setError('Escribe tu nombre.')
    if (negocio && !f.empresa.trim()) return setError('Escribe el nombre de tu empresa.')
    if (!/^\S+@\S+\.\S+$/.test(email)) return setError('Revisa tu correo.')
    setError(''); setEstado('enviando')
    const datos = { nombre: f.nombre.trim(), email, segmento: tipo, canal: 'web', ...(negocio ? { empresa: f.empresa.trim(), volumenMensual: f.volumenMensual, etapa: f.etapa } : {}) }
    try {
      await addDoc(collection(db, 'one_leads'), { ...datos, createdAt: serverTimestamp(), n8nStatus: 'pending' })
    } catch (err) {
      console.error('[Regalo]', err)
      setEstado('llenar'); setError('No se pudo enviar. Inténtalo de nuevo.')
      return
    }
    // El contacto ya quedó guardado; si el servicio de correos no responde, se envía después
    fetch(`${API}/api/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(datos) })
      .catch(err => console.warn('[Regalo] Queda pendiente de envío', err))
    setEstado('listo')
  }
  const cosa = negocio ? 'la plantilla' : 'la guía'
  return (
    <Ventana titulo={negocio ? 'Plantilla de costos' : 'Guía para preparar café en casa'} onCerrar={onCerrar}>
      {estado === 'listo' ? <div role="status">
        <div className="gran" aria-hidden="true">✉️</div><h2>¡Listo! Recibimos tus datos</h2><p>Te enviaremos {cosa} a <b>{f.email.trim()}</b>.</p>
        <BotonIngreso rol={negocio ? 'negocio' : 'buyer_b2c'}>{enLista ? 'Unirme a la lista' : 'Crear mi cuenta'}</BotonIngreso>
        <button type="button" className="tx-p" onClick={onCerrar}>Cerrar</button>
      </div> : <>
        <h2>{negocio ? 'Plantilla de costos' : 'Guía para preparar café en casa'}</h2><p>Gratis. Te la enviamos por correo.</p>
        <form className="camp" onSubmit={e => void enviar(e)} noValidate>
          <label htmlFor="r-nom">Tu nombre</label><input id="r-nom" autoComplete="name" maxLength={120} value={f.nombre} onChange={pon('nombre')} />
          {negocio && <>
            <label htmlFor="r-neg">Empresa</label><input id="r-neg" autoComplete="organization" maxLength={120} value={f.empresa} onChange={pon('empresa')} />
            <label htmlFor="r-kg">¿Cuánto café necesitas al mes?</label><select id="r-kg" value={f.volumenMensual} onChange={pon('volumenMensual')}><option value="menos-10kg">Menos de 10 kg</option><option value="10-50kg">10 a 50 kg</option><option value="50-200kg">50 a 200 kg</option><option value="mas-200kg">Más de 200 kg</option></select>
            <label htmlFor="r-eta">¿En qué etapa estás?</label><select id="r-eta" value={f.etapa} onChange={pon('etapa')}><option value="explorando">Solo averiguo</option><option value="comparando">Comparo proveedores</option><option value="listo-cotizar">Listo para cotizar esta semana</option></select>
          </>}
          <label htmlFor="r-cor">Correo</label><input id="r-cor" type="email" autoComplete="email" maxLength={200} placeholder="nombre@ejemplo.pe" value={f.email} onChange={pon('email')} />
          <p className="err-p" role="alert">{error}</p>
          <button className="cta" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : 'Enviármela'}</button>
        </form>
      </>}
    </Ventana>
  )
}

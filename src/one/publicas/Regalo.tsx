// Ventana que entrega el regalo de cada landing: la persona deja sus datos en `one_leads` y lo abre aquí mismo.
// Mockup: tunay-wasi-docs/static/mockups/landing-interactivo.js (paso «regalo»)
import React, { useContext, useState } from 'react'
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { BotonIngreso, Ir, Ventana } from './Marco'
import { useEnLista } from '../features'
import { celularPeru } from '../invitaciones'
import { SesionPublica, enlaceWhatsapp } from './sesion'
import { REGALOS } from './regalos'
import type { TipoRegalo } from './regalos'

const API = import.meta.env.VITE_AI_URL ?? 'https://channels.tunaywasi.com'
const ROL: Record<TipoRegalo, string> = { caficultor: 'productor', b2c: 'buyer_b2c', b2b: 'negocio' }

export const Regalo: React.FC<{ tipo: TipoRegalo; onCerrar: () => void }> = ({ tipo, onCerrar }) => {
  const negocio = tipo === 'b2b'
  const caficultor = tipo === 'caficultor'
  const { id, titulo, cosa, archivo, hojas } = REGALOS[tipo]
  const enLista = useEnLista()
  const yo = useContext(SesionPublica)
  const [f, setF] = useState({ nombre: yo?.nombre ?? '', empresa: '', email: yo?.email ?? '', celular: celularPeru(yo?.telefono) ?? '', volumenMensual: 'menos-10kg', etapa: 'explorando' })
  const [novedades, setNovedades] = useState(false)
  const [estado, setEstado] = useState<'llenar' | 'enviando' | 'listo'>('llenar')
  const [error, setError] = useState('')
  const pon = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  async function enviar(e: React.FormEvent) {
    e.preventDefault()
    const email = f.email.trim()
    const celular = celularPeru(f.celular)
    if (f.nombre.trim().length < 2) return setError('Escribe tu nombre.')
    if (negocio && !f.empresa.trim()) return setError('Escribe el nombre de tu empresa.')
    if (caficultor && !celular) return setError('El número debe tener 9 cifras y empezar con 9.')
    if (negocio && f.celular.trim() && !celular) return setError('El número debe tener 9 cifras y empezar con 9.')
    if (!caficultor && !/^\S+@\S+\.\S+$/.test(email)) return setError('Revisa tu correo.')
    setError(''); setEstado('enviando')
    const datos = { nombre: f.nombre.trim(), segmento: tipo, canal: 'web', ...(caficultor ? { celular } : { email }), ...(negocio ? { empresa: f.empresa.trim(), volumenMensual: f.volumenMensual, etapa: f.etapa, ...(celular ? { celular } : {}) } : {}) }
    // El servicio manda una serie de correos: solo a quien la acepta. Al caficultor no se le escribe
    // primero por WhatsApp, porque Meta cobra esos mensajes
    const conCorreos = novedades && !caficultor
    try {
      await addDoc(collection(db, 'one_leads'), { ...datos, novedades, createdAt: serverTimestamp(), n8nStatus: conCorreos ? 'pending' : 'no_aplica' })
    } catch (err) {
      console.error('[Regalo]', err)
      setEstado('llenar'); setError('No se pudo enviar. Inténtalo de nuevo.')
      return
    }
    // El contacto ya quedó guardado; si el servicio de correos no responde, se envía después
    // El celular del negocio no va: el servicio le escribiría primero por WhatsApp
    if (conCorreos) fetch(`${API}/api/leads`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...datos, celular: undefined }) })
      .catch(err => console.warn('[Regalo] Queda pendiente de envío', err))
    setEstado('listo')
  }
  return (
    <Ventana titulo={titulo} onCerrar={onCerrar}>
      {estado === 'listo' ? <div role="status">
        <h2>Tu {cosa} está lista</h2><img className="reg-p" src={hojas[0][0]} alt={titulo} />
        <Ir className="cta" href={`/recursos/${id}`}>Ver la {cosa}</Ir><a className="cta lin" href={archivo} download>Descargar</a>
        {caficultor && <a className="cta wa" href={enlaceWhatsapp(`Hola, quiero la guía gratuita: ${titulo}`)} target="_blank" rel="noopener noreferrer">Guardarla en mi WhatsApp</a>}
        {!yo?.rol && <BotonIngreso rol={ROL[tipo]} className="tx-p">{caficultor ? 'Quiero vender mi café' : enLista ? 'Unirme a la lista' : 'Crear mi cuenta'}</BotonIngreso>}
      </div> : <>
        <h2>{titulo}</h2><p>Gratis. Déjanos tus datos y {cosa === 'guía' ? 'ábrela' : 'descárgala'} aquí mismo.</p>
        <form className="camp" onSubmit={e => void enviar(e)} noValidate>
          <label htmlFor="r-nom">Nombre</label><input id="r-nom" autoComplete="name" maxLength={120} value={f.nombre} onChange={pon('nombre')} />
          {negocio && <>
            <label htmlFor="r-neg">Empresa</label><input id="r-neg" autoComplete="organization" maxLength={120} value={f.empresa} onChange={pon('empresa')} />
            <label htmlFor="r-kg">¿Cuánto café necesitas al mes?</label><select id="r-kg" value={f.volumenMensual} onChange={pon('volumenMensual')}><option value="menos-10kg">Menos de 10 kg</option><option value="10-50kg">10 a 50 kg</option><option value="50-200kg">50 a 200 kg</option><option value="mas-200kg">Más de 200 kg</option></select>
            <label htmlFor="r-eta">¿En qué etapa estás?</label><select id="r-eta" value={f.etapa} onChange={pon('etapa')}><option value="explorando">Solo averiguo</option><option value="comparando">Comparo proveedores</option><option value="listo-cotizar">Listo para cotizar esta semana</option></select>
          </>}
          {caficultor
            ? <><label htmlFor="r-cel">Número de WhatsApp</label><input id="r-cel" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={20} placeholder="900 000 000" value={f.celular} onChange={pon('celular')} /></>
            : <><label htmlFor="r-cor">Correo</label><input id="r-cor" type="email" autoComplete="email" maxLength={200} placeholder="nombre@ejemplo.pe" value={f.email} onChange={pon('email')} /></>}
          {negocio && <><label htmlFor="r-cel">WhatsApp (opcional)</label><input id="r-cel" type="tel" inputMode="numeric" autoComplete="tel-national" maxLength={20} placeholder="900 000 000" value={f.celular} onChange={pon('celular')} /></>}
          <label className="acep"><input type="checkbox" checked={novedades} onChange={e => setNovedades(e.target.checked)} />Quiero recibir novedades de Tunay Wasi (opcional)</label>
          <p className="err-p" role="alert">{error}</p>
          <button className="cta" disabled={estado === 'enviando'}>{estado === 'enviando' ? 'Enviando…' : `Ver mi ${cosa}`}</button>
          <p className="mini">Usamos tus datos según nuestra <Ir href="/privacidad">Privacidad de datos</Ir>.</p>
        </form>
      </>}
    </Ventana>
  )
}

/** Botón que abre la ventana, para páginas que no usan el marco público. */
export const BotonRegalo: React.FC<{ tipo: TipoRegalo; children: React.ReactNode }> = ({ tipo, children }) => {
  const [abierto, setAbierto] = useState(false)
  return (
    <div className="pub" style={{ display: 'contents' }}>
      <button type="button" className="cta" style={{ width: '100%' }} onClick={() => setAbierto(true)}>{children}</button>
      {abierto && <Regalo tipo={tipo} onCerrar={() => setAbierto(false)} />}
    </div>
  )
}

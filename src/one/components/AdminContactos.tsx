// Admin · Contactos: personas que pidieron un regalo en la web, con los negocios listos para cotizar primero.
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-contactos.html
import React, { useState } from 'react'
import type { Timestamp } from 'firebase/firestore'
import { collection, doc, limit, onSnapshot, orderBy, query, serverTimestamp, updateDoc } from 'firebase/firestore'
import { db } from '@/shared/firebase'
import { buscarContactos, ETAPAS, listoParaCotizar, mensajePara, ordenarContactos, porCotizar, VOLUMENES } from '../contactos'
import type { ContactoWeb } from '../contactos'
import { celularPeru } from '../invitaciones'
import { REGALOS } from '../publicas/regalos'
import type { TipoRegalo } from '../publicas/regalos'
import { CSS, fecha } from './AdminAccesos'
import type { Toast } from './AdminAccesos'

const MAXIMO = 500
const TIPOS: [string, string, string][] = [['b2b', '🏢', 'Negocios'], ['b2c', '👤', 'Consumidores'], ['caficultor', '🌱', 'Caficultores']]

export function escucharContactos(ok: (l: ContactoWeb[]) => void, error: (e: Error) => void) {
  return onSnapshot(query(collection(db, 'one_leads'), orderBy('createdAt', 'desc'), limit(MAXIMO)),
    s => ok(s.docs.map(d => ({ ...(d.data({ serverTimestamps: 'estimate' }) as ContactoWeb), id: d.id }))), error)
}

interface Props { contactos: ContactoWeb[] | null; error: boolean; onToast: Toast }

export const AdminContactos: React.FC<Props> = ({ contactos, error, onToast }) => {
  const [hechos, setHechos] = useState(false)
  const [tipo, setTipo] = useState('')
  const [busca, setBusca] = useState('')
  const [guardando, setGuardando] = useState<string | null>(null)
  const todos = contactos ?? []
  const de = (h: boolean) => todos.filter(c => !!c.contactadoAt === h)
  const lista = ordenarContactos(buscarContactos(de(hechos).filter(c => !tipo || c.segmento === tipo), busca))
  const listos = porCotizar(todos)

  async function marcar(c: ContactoWeb) {
    setGuardando(c.id)
    try {
      await updateDoc(doc(db, 'one_leads', c.id), { contactadoAt: c.contactadoAt ? null : serverTimestamp() })
      onToast(c.contactadoAt ? 'Volvió a Pendientes' : 'Pasó a Contactados')
    } catch (e) {
      console.error('[AdminContactos]', e)
      onToast('No se pudo guardar el cambio. Inténtalo de nuevo.', 'error')
    } finally { setGuardando(null) }
  }

  return (
    <div className="aa">
      <style>{CSS}</style>
      <h2>Contactos</h2>
      <p className="sub">Personas que pidieron un regalo en la web.{listos > 0 && <b> {listos} {listos === 1 ? 'negocio listo' : 'negocios listos'} para cotizar.</b>}</p>
      <div className="aa-chips" role="group" aria-label="Estado">
        {([[false, 'Pendientes'], [true, 'Contactados']] as const).map(([h, t]) => <button key={t} type="button" aria-pressed={hechos === h} onClick={() => setHechos(h)}>{t} ({de(h).length})</button>)}
      </div>
      <div className="aa-chips" role="group" aria-label="Tipo de persona">
        <button type="button" aria-pressed={!tipo} onClick={() => setTipo('')}>Todos</button>
        {TIPOS.map(([v, ico, t]) => <button key={v} type="button" aria-pressed={tipo === v} onClick={() => setTipo(v)}>{ico} {t} ({de(hechos).filter(c => c.segmento === v).length})</button>)}
      </div>
      <input className="aa-busca" type="search" placeholder="Buscar por nombre, empresa, correo o celular" aria-label="Buscar contacto" value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="aa-caja">
        {error ? <div className="aa-vacio">No se pudo cargar la lista. Recarga la página.</div>
          : contactos === null ? <div className="aa-vacio">Cargando…</div>
          : !lista.length ? <div className="aa-vacio">{!todos.length ? 'Aún nadie pidió un regalo.' : busca.trim() ? 'No encontramos a nadie con ese dato.' : 'No hay nadie aquí.'}</div>
          : lista.map(c => {
            const cel = celularPeru(c.celular)
            const listo = listoParaCotizar(c)
            const { asunto, texto } = mensajePara(c)
            const regalo = REGALOS[c.segmento as TipoRegalo]?.titulo
            return (
              <div key={c.id} className="aa-fila" style={listo && !c.contactadoAt ? { boxShadow: 'inset 4px 0 0 #4f7449' } : undefined}>
                <span aria-hidden="true" style={{ fontSize: 20 }}>{TIPOS.find(([v]) => v === c.segmento)?.[1] ?? '👤'}</span>
                <div className="aa-txt">
                  <b>{c.empresa || c.nombre}{c.etapa && ETAPAS[c.etapa] && <span className="aa-tag" style={listo ? undefined : { background: '#5d5d5d' }}>{ETAPAS[c.etapa]}</span>}</b>
                  {c.empresa ? `${c.nombre} · ${VOLUMENES[c.volumenMensual ?? ''] ?? 'Sin cantidad'} al mes` : `Pidió: ${regalo ?? 'un regalo'}`} · {fecha(c.createdAt as Timestamp | null)}
                  <br />{[cel && `📱 ${cel}`, c.email && `✉️ ${c.email}`].filter(Boolean).join(' · ')} · {c.novedades ? 'Acepta novedades' : 'Sin novedades: no enviar promociones'}
                </div>
                <div className="aa-acc">
                  {cel && <a className="aa-btn wa" href={`https://wa.me/51${cel}?text=${encodeURIComponent(texto)}`} target="_blank" rel="noopener noreferrer">WhatsApp</a>}
                  {c.email && <a className="aa-btn wa" href={`mailto:${encodeURIComponent(c.email)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(texto)}`}>Escribir correo</a>}
                  <button type="button" className={`aa-btn${c.contactadoAt ? '' : ' ok'}`} disabled={guardando === c.id} onClick={() => void marcar(c)}>{c.contactadoAt ? 'Volver a pendientes' : 'Ya lo contacté'}</button>
                </div>
              </div>
            )
          })}
      </div>
      {todos.length === MAXIMO && <p className="sub" style={{ margin: '10px 2px' }}>Se muestran los {MAXIMO} más recientes.</p>}
    </div>
  )
}

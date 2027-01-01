// Admin · WhatsApp: conversaciones del número de Wasi. Cuando alguien pide una persona, Wasi se calla y se responde aquí.
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-conversaciones.html
import React, { useEffect, useRef, useState } from 'react'
import { avisarAqui, avisarPorCorreo, escucharMensajes, hayNotificaciones, leerAvisos, quienAtiende, responderChat } from '../conversaciones'
import { celularDeChat, chatsDe, errorDeEnvio, NOMBRE_CHAT, nombreDeChat, puedeEscribirle } from '../conversacionesBase'
import type { ChatWa, EstadoChat, MensajeWa } from '../conversacionesBase'
import type { Toast } from './AdminAccesos'

const CSS = `
.cw{display:flex;height:calc(100vh - 170px);height:calc(100dvh - 170px);min-height:420px;border:1px solid var(--tw-border);border-radius:12px;overflow:hidden;font-family:Montserrat,sans-serif;color:var(--tw-text);background:var(--tw-bg)}
.cw button,.cw textarea{font-family:inherit}.cw button{cursor:pointer}.cw button:disabled{opacity:.45;cursor:not-allowed}
.cw button:focus-visible,.cw a:focus-visible,.cw textarea:focus-visible,.cw input:focus-visible{outline:2px solid var(--tw-terra);outline-offset:2px}
.cw-lista{width:300px;flex-shrink:0;display:flex;flex-direction:column;min-height:0;border-right:1px solid var(--tw-border)}
.cw-lista h2{margin:0;padding:16px 14px 0;font:700 23px 'Cormorant Garamond',serif}
.cw-lista>p{margin:2px 14px 10px;font-size:12px;color:var(--tw-text-muted)}
.cw-fil{display:flex;gap:6px;flex-wrap:wrap;padding:0 14px 10px}
.cw-fil button{min-height:32px;padding:6px 11px;border-radius:16px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text-muted);font-size:12px;font-weight:600}
.cw-fil button[aria-pressed=true]{background:var(--tw-terra);border-color:var(--tw-terra);color:#fff}
.cw-chats{flex:1;overflow-y:auto;border-top:1px solid var(--tw-border)}
.cw-ch{display:block;width:100%;text-align:left;border:0;border-bottom:1px solid var(--tw-border);background:none;color:var(--tw-text);padding:12px 14px}
.cw-ch[aria-current=true]{background:var(--tw-card);box-shadow:inset 3px 0 var(--tw-terra)}
.cw-ch b{display:flex;justify-content:space-between;gap:8px;font-size:13px}
.cw-ch time{font-size:12px;font-weight:500;color:var(--tw-text-muted);white-space:nowrap}
.cw-ch p{margin:3px 0 7px;font-size:12px;color:var(--tw-text-muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cw-et{display:inline-block;font-size:12px;font-weight:700;border-radius:8px;padding:2px 9px;border:1px solid var(--tw-border);color:var(--tw-text-muted)}
.cw-et.pide{background:var(--tw-terra);border-color:var(--tw-terra);color:#fff}.cw-et.tu{background:#4f7449;border-color:#4f7449;color:#fff}
.cw-av{border-top:1px solid var(--tw-border);padding:11px 14px;font-size:12px;line-height:1.45;color:var(--tw-text-muted)}
.cw-av label{display:flex;gap:8px;align-items:center;margin-top:7px;color:var(--tw-text);font-weight:600}
.cw-av input{width:16px;height:16px;margin:0;accent-color:var(--tw-terra)}
.cw-chat{flex:1;min-width:0;display:flex;flex-direction:column}
.cw-top{display:flex;gap:10px;align-items:center;padding:11px 16px;border-bottom:1px solid var(--tw-border);background:var(--tw-card)}
.cw-top>div{flex:1;min-width:0;font-size:12px;color:var(--tw-text-muted);overflow-wrap:anywhere}.cw-top b{display:block;font-size:14px;color:var(--tw-text)}
.cw-vol{display:none;border:0;background:none;color:var(--tw-text);font-size:20px;min-width:36px;min-height:40px}
.cw-btn{display:inline-flex;align-items:center;justify-content:center;min-height:40px;padding:9px 13px;border-radius:9px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text);font-size:12px;font-weight:700;text-decoration:none}
.cw-btn.ok{background:var(--tw-terra);border-color:var(--tw-terra);color:#fff}
.cw-msgs{flex:1;overflow-y:auto;padding:16px;display:flex;flex-direction:column;gap:8px}
.cw-m{max-width:78%;align-self:flex-start;border-radius:13px;padding:9px 12px;border:1px solid var(--tw-border);background:var(--tw-card);font-size:13px;line-height:1.5;white-space:pre-line;overflow-wrap:anywhere}
.cw-m small{display:block;font-size:12px;font-weight:700;color:var(--tw-text-muted);margin-bottom:2px}
.cw-m.w,.cw-m.t{align-self:flex-end;color:#1f1a14}
.cw-m.w{background:#e6ecdf;border-color:#c5d1bc}.cw-m.w small{color:#3f5c3a}
.cw-m.t{background:#f3d9c9;border-color:#e3b89f}.cw-m.t small{color:#8c4526}
.cw-m em{display:block;font-style:normal;font-size:12px;font-weight:700;color:#a12d1f;margin-top:4px}
.cw-nota{align-self:center;text-align:center;font-size:12px;color:var(--tw-text-muted);padding:4px 10px}
.cw-vacio{margin:auto;padding:28px;text-align:center;font-size:12px;color:var(--tw-text-muted)}
.cw-pie{border-top:1px solid var(--tw-border);background:var(--tw-card);padding:12px 16px}
.cw-pie p{margin:0 0 9px;font-size:12px;line-height:1.5;color:var(--tw-text-muted)}.cw-pie p b{color:var(--tw-text)}
.cw-pie form{display:flex;gap:8px;align-items:flex-end}
.cw-pie textarea{flex:1;min-width:0;height:64px;box-sizing:border-box;resize:none;padding:10px 12px;border-radius:10px;border:1px solid var(--tw-border);background:var(--tw-bg);color:var(--tw-text);font-size:16px}
.cw-bs{display:flex;gap:8px;flex-wrap:wrap}
@media(max-width:860px){.cw-lista{width:auto;flex:1;min-width:0;border-right:0}.cw-chat{display:none}.cw.abierto .cw-lista{display:none}.cw.abierto .cw-chat{display:flex}.cw-vol{display:block}}
`
const QUIEN = { p: '', w: 'Wasi', t: 'Tú', n: '' }

function cuando(t?: { toMillis(): number } | null) {
  if (!t) return ''
  const d = new Date(t.toMillis())
  return d.toDateString() === new Date().toDateString()
    ? d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }) : d.toLocaleDateString('es-PE', { day: 'numeric', month: 'short' })
}

const Avisos: React.FC<{ onToast: Toast }> = ({ onToast }) => {
  const [a, setA] = useState<{ correo: boolean; aqui: boolean } | null>(null)
  const [ocupado, setOcupado] = useState(false)
  // Para instalarlo en la pantalla de inicio: solo el Admin lo ofrece
  useEffect(() => {
    if (document.querySelector('link[rel=manifest]')) return
    const l = Object.assign(document.createElement('link'), { rel: 'manifest', href: '/admin.webmanifest' })
    document.head.append(l)
    return () => l.remove()
  }, [])
  useEffect(() => { leerAvisos().then(setA, e => console.error('[AdminConversaciones] avisos', e)) }, [])
  async function cambiar(hacer: () => Promise<'ok' | 'bloqueado' | void>, nuevo: { correo: boolean; aqui: boolean }) {
    const antes = a
    setOcupado(true); setA(nuevo)
    try {
      if (await hacer() === 'bloqueado') { setA(antes); onToast('Tu navegador bloqueó las notificaciones. Actívalas en los permisos de esta página.', 'error') }
    } catch (e) {
      console.error('[AdminConversaciones] avisos', e)
      setA(antes)
      onToast('No se pudo guardar. Inténtalo de nuevo.', 'error')
    } finally { setOcupado(false) }
  }
  if (!a) return null
  return (
    <div className="cw-av">Cuando alguien te necesite, avísame por:
      {hayNotificaciones()
        ? <label><input type="checkbox" checked={a.aqui} disabled={ocupado} onChange={e => void cambiar(() => avisarAqui(e.target.checked), { ...a, aqui: e.target.checked })} />Notificación en este dispositivo</label>
        : <div style={{ marginTop: 7 }}>Este navegador no permite notificaciones. En iPhone, agrega primero esta página a tu pantalla de inicio.</div>}
      <label><input type="checkbox" checked={a.correo} disabled={ocupado} onChange={e => void cambiar(() => avisarPorCorreo(e.target.checked), { ...a, correo: e.target.checked })} />Correo</label>
    </div>
  )
}

const Chat: React.FC<{ c: ChatWa; onVolver: () => void; onAtiende: (e: EstadoChat) => void; onToast: Toast }> = ({ c, onVolver, onAtiende, onToast }) => {
  const [mensajes, setMensajes] = useState<MensajeWa[] | null>(null)
  const [error, setError] = useState(false)
  const [texto, setTexto] = useState('')
  const [ocupado, setOcupado] = useState(false)
  const [, refrescar] = useState(0)
  const caja = useRef<HTMLDivElement>(null)
  const campo = useRef<HTMLTextAreaElement>(null)
  useEffect(() => escucharMensajes(c.id, setMensajes, e => { console.error('[AdminConversaciones] mensajes', e); setError(true) }), [c.id])
  useEffect(() => { caja.current?.scrollTo(0, caja.current.scrollHeight) }, [mensajes])
  // Las 24 horas pueden vencer con la pantalla abierta
  useEffect(() => { const t = setInterval(() => refrescar(n => n + 1), 60_000); return () => clearInterval(t) }, [])
  const nombre = nombreDeChat(c), cel = celularDeChat(c.id), dentro = puedeEscribirle(c)

  async function atiende(estado: 'tu' | 'wasi') {
    setOcupado(true)
    try {
      await quienAtiende(c.id, estado)
      onAtiende(estado)
      if (estado === 'wasi') onToast('Wasi vuelve a atender este chat', 'ok')
      else setTimeout(() => campo.current?.focus(), 60)
    } catch (e) {
      console.error('[AdminConversaciones]', e)
      onToast('No se pudo guardar el cambio. Inténtalo de nuevo.', 'error')
    } finally { setOcupado(false) }
  }
  async function enviar() {
    const t = texto.trim()
    if (!t || ocupado) return
    setOcupado(true)
    const r = await responderChat(c.id, t)
    setOcupado(false)
    if (r.ok) setTexto('')
    else onToast(errorDeEnvio(r.error), 'error')
    setTimeout(() => campo.current?.focus(), 60)
  }

  return (
    <div role="region" className="cw-chat" aria-label={`Conversación con ${nombre}`}>
      <div className="cw-top">
        <button type="button" className="cw-vol" aria-label="Volver a la lista" onClick={onVolver}>←</button>
        <div><b>{nombre}</b>{[c.rol || 'Sin cuenta', cel].filter(Boolean).join(' · ')}</div>
        {c.estado === 'tu' ? <button type="button" className="cw-btn" disabled={ocupado} onClick={() => void atiende('wasi')}>Devolver a Wasi</button> : <span className={`cw-et ${c.estado}`}>{NOMBRE_CHAT[c.estado]}</span>}
      </div>
      <div className="cw-msgs" ref={caja} role="log" aria-label="Mensajes">
        {error ? <div className="cw-vacio">No se pudieron cargar los mensajes. Recarga la página.</div>
          : mensajes === null ? <div className="cw-vacio">Cargando…</div>
          : mensajes.map(m => m.q === 'n' ? <div key={m.id} className="cw-nota">— {m.texto} —</div>
            : <div key={m.id} className={`cw-m ${m.q}`}><small>{m.q === 'p' ? nombre : QUIEN[m.q]} · {cuando(m.at)}</small>{m.texto}{m.error && <em>No se entregó</em>}</div>)}
      </div>
      <div className="cw-pie">
        {!dentro ? <>
          <p><b>Ya no puedes escribirle desde el número de Wasi.</b> WhatsApp solo lo permite durante las 24 horas siguientes a su último mensaje. Si te vuelve a escribir, se activa de nuevo.</p>
          <div className="cw-bs">
            {/^\d{8,15}$/.test(c.id) && <a className="cw-btn ok" href={`https://wa.me/${c.id}?text=${encodeURIComponent(`Hola${c.nombre ? `, ${c.nombre.split(' ')[0]}` : ''}. Te escribo de TunayWasi por tu mensaje.`)}`} target="_blank" rel="noopener noreferrer">Escribir desde mi WhatsApp</a>}
            {c.estado === 'pide' && <button type="button" className="cw-btn" disabled={ocupado} onClick={() => void atiende('wasi')}>Devolver a Wasi</button>}
          </div>
        </> : c.estado !== 'tu' ? <>
          <p>{c.estado === 'pide' ? <><b>Espera tu respuesta.</b> Wasi no escribirá mientras tanto.</> : 'Wasi está respondiendo. Si entras tú, se queda en silencio.'}</p>
          <button type="button" className="cw-btn ok" disabled={ocupado} onClick={() => void atiende('tu')}>Atender yo</button>
        </> : <>
          <form onSubmit={e => { e.preventDefault(); void enviar() }}>
            <textarea ref={campo} aria-label="Tu respuesta" placeholder="Escribe tu respuesta" maxLength={1000} value={texto} onChange={e => setTexto(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void enviar() } }} />
            <button className="cw-btn ok" disabled={ocupado || !texto.trim()}>{ocupado ? 'Enviando…' : 'Enviar'}</button>
          </form>
          <p style={{ margin: '8px 0 0' }}>Sale desde el número de Wasi. Puedes responder hasta 24 horas después de su último mensaje.</p>
        </>}
      </div>
    </div>
  )
}

interface Props { chats: ChatWa[] | null; error: boolean; onToast: Toast }

export const AdminConversaciones: React.FC<Props> = ({ chats, error, onToast }) => {
  const [sel, setSel] = useState<string | null>(() => new URLSearchParams(window.location.search).get('chat'))
  const [filtro, setFiltro] = useState<EstadoChat | 'todas'>(() => sel ? 'todas' : 'pide')
  const todos = chats ?? []
  const lista = chatsDe(todos, filtro)
  const actual = todos.find(c => c.id === sel)
  const cu = (e: EstadoChat) => todos.filter(c => c.estado === e).length
  return (
    <div className={`cw${actual ? ' abierto' : ''}`}>
      <style>{CSS}</style>
      <div className="cw-lista">
        <h2>WhatsApp</h2>
        <p>Mensajes al número de Wasi: 905 933 391</p>
        <div className="cw-fil" role="group" aria-label="Quién atiende">
          {([['pide', `Te necesitan (${cu('pide')})`], ['tu', `Atiendes tú (${cu('tu')})`], ['wasi', `Wasi (${cu('wasi')})`], ['todas', 'Todas']] as const)
            .map(([v, t]) => <button key={v} type="button" aria-pressed={filtro === v} onClick={() => setFiltro(v)}>{t}</button>)}
        </div>
        <div className="cw-chats">
          {error ? <div className="cw-vacio">No se pudo cargar. Recarga la página.</div>
            : chats === null ? <div className="cw-vacio">Cargando…</div>
            : !lista.length ? <div className="cw-vacio">{filtro === 'pide' ? 'Nadie te espera ahora.' : 'No hay conversaciones aquí.'}</div>
            : lista.map(c => (
              <button key={c.id} type="button" className="cw-ch" aria-current={c.id === sel} onClick={() => setSel(c.id)}>
                <b><span>{nombreDeChat(c)}</span><time>{cuando(c.ultimoAt)}</time></b>
                <p>{c.ultimoDe === 't' ? 'Tú: ' : c.ultimoDe === 'w' ? 'Wasi: ' : ''}{c.ultimoTexto}</p>
                <span className={`cw-et ${c.estado}`}>{NOMBRE_CHAT[c.estado]}</span>
              </button>
            ))}
        </div>
        <Avisos onToast={onToast} />
      </div>
      {actual ? <Chat key={actual.id} c={actual} onVolver={() => setSel(null)} onAtiende={setFiltro} onToast={onToast} />
        : <div className="cw-chat"><div className="cw-vacio">Elige una conversación.</div></div>}
    </div>
  )
}

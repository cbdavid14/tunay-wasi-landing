// Admin · Funciones y Accesos: enciende funciones (Apagado, Piloto, Todos) y decide quién entra.
// Mockup: tunay-wasi-docs/static/mockups/screens/admin-funciones-accesos.html
import React, { useEffect, useRef, useState } from 'react'
import type { Timestamp } from 'firebase/firestore'
import { useConfigFeatures, CUPOS_CAFICULTORES } from '../features'
import { estadoFuncion, FEATURES_CON_PILOTO } from '../featuresBase'
import type { EstadoAcceso, EstadoFuncion, FeatureONE, IngresoWhatsapp, ModoAcceso } from '../featuresBase'
import { aprobarAcceso, cambiarFuncion, cambiarIngresoWhatsapp, cambiarModoAcceso, contactoDe, escucharCambios, escucharInvitaciones, invitar, marcarPiloto, quitarInvitacion, NOMBRE_ESTADO, quitarAcceso } from '../accesosService'
import type { AccesoONE, CambioONE } from '../accesosService'
import { avisarPorWasi, puedeAvisarWasi } from '../conversaciones'
import { celularPeru, esInvitado } from '../invitaciones'
import { BuscarDocumento } from './DocumentosAdmin'
import type { Contacto, Invitacion } from '../invitaciones'

export type Toast = (t: string, tipo?: 'ok' | 'error' | 'info') => void
export interface Pregunta { titulo: string; detalle: string; boton: string; hacer: () => Promise<void> }

const FUNCIONES: { id: FeatureONE; ico: string; n: string; d: string; off: string }[] = [
  { id: 'compras', ico: '🛒', n: 'Compras nuevas', d: 'Apágalo para pausar los pedidos nuevos.', off: 'Nadie podrá hacer pedidos nuevos. Los pedidos en curso siguen igual.' },
  { id: 'b2b', ico: '🏢', n: 'Empresas', d: 'Registro y portal de empresas.', off: 'Las empresas no podrán registrarse ni comprar. Sus pedidos en curso siguen igual.' },
  { id: 'chatPedido', ico: '💬', n: 'Chat del pedido', d: 'Comprador y caficultor conversan en cada pedido.', off: 'Nadie podrá escribir mensajes nuevos.' },
  { id: 'cotizaciones', ico: '🤝', n: 'Negociaciones', d: 'Empresas hacen ofertas por café verde.', off: 'No se podrán hacer ofertas nuevas. Las que están en curso siguen hasta terminar.' },
  { id: 'muestras', ico: '🧪', n: 'Muestras', d: 'Empresas piden muestras antes de comprar.', off: 'No se podrán pedir muestras nuevas. Las que están en curso siguen hasta terminar.' },
]
const ROL: Record<string, { n: string; ico: string }> = {
  seller: { n: 'Caficultor', ico: '🌱' }, buyer_b2b: { n: 'Empresa', ico: '🏢' }, buyer_b2c: { n: 'Consumidor', ico: '👤' },
}
const COLOR: Record<string, string> = { off: '#5d5d5d', lista: '#5d5d5d', piloto: '#a87c08', todos: '#4f7449', abierto: '#4f7449', entrante: '#4f7449', enviado: '#4f7449' }

export const CSS = `
.aa{max-width:880px;font-family:Montserrat,sans-serif;color:var(--tw-text)}
.aa h2{margin:0;font:700 22px 'Cormorant Garamond',serif}
.aa h3{margin:24px 0 8px;font-size:12px;color:var(--tw-text-muted)}
.aa .sub{margin:2px 0 16px;font-size:12px;color:var(--tw-text-muted)}
.aa-caja{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:12px;overflow:hidden}
.aa-fila{display:flex;align-items:center;gap:14px;padding:14px 16px;border-top:1px solid var(--tw-border)}
.aa-fila:first-child{border-top:0}
.aa-txt{flex:1;min-width:0;font-size:12px;line-height:1.45;color:var(--tw-text-muted);overflow-wrap:anywhere}
.aa-txt b{display:block;font-size:13px;color:var(--tw-text)}
.aa button{font-family:inherit;cursor:pointer;font-size:12px;min-height:36px}
.aa button:disabled{opacity:.45;cursor:not-allowed}
.aa button:focus-visible,.aa input:focus-visible{outline:2px solid var(--tw-terra);outline-offset:2px}
.aa-seg{display:flex;border:1px solid var(--tw-border);border-radius:9px;overflow:hidden;flex-shrink:0}
.aa-seg button{border:0;border-left:1px solid var(--tw-border);background:transparent;color:var(--tw-text-muted);font-weight:600;padding:8px 13px}
.aa-seg button:first-child{border-left:0}
.aa-seg button[aria-pressed=true]{color:#fff}
.aa-btn{border-radius:8px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text);font-weight:700;padding:8px 12px}
.aa-btn.ok{background:#4f7449;border-color:#4f7449;color:#fff}
.aa-btn.no{color:var(--tw-terra);border-color:var(--tw-terra)}
.aa-btn.pil[aria-pressed=true]{background:#a87c08;border-color:#a87c08;color:#fff}
.aa-acc{display:flex;gap:7px;flex-shrink:0}
.aa-chips{display:flex;gap:7px;flex-wrap:wrap;margin:18px 0 10px}
.aa-chips button{padding:7px 13px;border-radius:18px;border:1px solid var(--tw-border);background:transparent;color:var(--tw-text-muted);font-weight:600}
.aa-chips button[aria-pressed=true]{background:var(--tw-terra);border-color:var(--tw-terra);color:#fff}
.aa-busca{width:100%;box-sizing:border-box;padding:10px 13px;border:1px solid var(--tw-border);border-radius:9px;background:var(--tw-card);color:var(--tw-text);font:500 13px Montserrat,sans-serif;margin-bottom:10px}
.aa-tag{display:inline-block;margin-left:6px;padding:2px 8px;border-radius:10px;background:#4f7449;color:#fff;font-size:11px;font-weight:700}
.aa-btn.wa{display:inline-flex;align-items:center;justify-content:center;text-decoration:none;font-size:12px;border-color:#4f7449}
.aa-inv{display:grid;grid-template-columns:1fr 1fr 150px auto;gap:8px;padding:14px 16px;border-top:1px solid var(--tw-border)}
.aa-inv input{min-width:0;padding:9px 11px;border:1px solid var(--tw-border);border-radius:8px;background:var(--tw-bg);color:var(--tw-text);font:500 13px Montserrat,sans-serif}
@media(max-width:700px){.aa-inv{grid-template-columns:1fr}}
.aa-vacio{padding:28px;text-align:center;font-size:12px;color:var(--tw-text-muted)}
.aa-velo{position:fixed;inset:0;background:rgba(0,0,0,.65);display:flex;align-items:center;justify-content:center;padding:20px;z-index:400}
.aa-modal{background:var(--tw-card);border:1px solid var(--tw-border);border-radius:14px;padding:22px;max-width:400px;width:100%}
.aa-modal p{white-space:pre-line;overflow-wrap:anywhere;font-size:13px;line-height:1.55;color:var(--tw-text-muted);margin:8px 0 18px}
@media(max-width:700px){.aa-fila{flex-wrap:wrap}.aa-seg,.aa-acc{width:100%}.aa-seg button,.aa-acc button{flex:1}}
`

export function fecha(t?: Timestamp | null): string {
  return t ? t.toDate().toLocaleDateString('es-PE', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'ahora'
}

function Segmentos<T extends string>({ nombre, opciones, actual, onElegir }: {
  nombre: string; opciones: [T, string][]; actual: T; onElegir: (v: T) => void
}) {
  return (
    <div className="aa-seg" role="group" aria-label={nombre}>
      {opciones.map(([v, t]) => (
        <button key={v} type="button" aria-pressed={v === actual}
          style={v === actual ? { background: COLOR[v] } : undefined} onClick={() => { if (v !== actual) onElegir(v) }}>{t}</button>
      ))}
    </div>
  )
}

export const Confirmar: React.FC<{ p: Pregunta; onCerrar: () => void; onToast: Toast }> = ({ p, onCerrar, onToast }) => {
  const [enviando, setEnviando] = useState(false)
  const no = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    no.current?.focus()
    return () => { if (antes?.isConnected) antes.focus() }
  }, [])
  async function si() {
    setEnviando(true)
    try { await p.hacer(); onToast('Listo. Ya se aplicó.') } catch (e) {
      console.error('[AdminAccesos]', e)
      onToast('No se pudo guardar el cambio. Inténtalo de nuevo.', 'error')
    }
    onCerrar()
  }
  return (
    <div className="aa-velo" onClick={e => { if (e.target === e.currentTarget && !enviando) onCerrar() }} onKeyDown={e => { if (e.key === 'Escape' && !enviando) onCerrar() }}>
      <div className="aa-modal" role="dialog" aria-modal="true" aria-labelledby="aa-titulo">
        <h2 id="aa-titulo">{p.titulo}</h2>
        <p>{p.detalle}</p>
        <div style={{ display: 'flex', gap: 9, justifyContent: 'flex-end' }}>
          <button ref={no} type="button" className="aa-btn" disabled={enviando} onClick={onCerrar}>Cancelar</button>
          <button type="button" className="aa-btn ok" disabled={enviando} onClick={() => void si()}>{enviando ? 'Guardando…' : p.boton}</button>
        </div>
      </div>
    </div>
  )
}

/** Últimos cambios del admin en Funciones, Accesos y Medios de pago. */
export const Historial: React.FC = () => {
  const [cambios, setCambios] = useState<CambioONE[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => escucharCambios(setCambios, e => { console.error('[AdminAccesos] historial', e); setError(true) }), [])
  return (
    <>
      <h3>Historial</h3>
      <div className="aa-caja">
        {error ? <div className="aa-vacio">No se pudo cargar el historial.</div>
          : cambios === null ? <div className="aa-vacio">Cargando…</div>
          : !cambios.length ? <div className="aa-vacio">Aún no hay cambios.</div>
          : cambios.map(c => (
            <div key={c.id} className="aa-fila" style={{ padding: '11px 16px' }}>
              <div className="aa-txt"><span style={{ color: 'var(--tw-text)' }}>{c.texto}</span> · {c.porEmail}</div>
              <time style={{ fontSize: 12, color: 'var(--tw-text-muted)', whiteSpace: 'nowrap' }}>{fecha(c.at)}</time>
            </div>
          ))}
      </div>
    </>
  )
}

/** `accesos` es null mientras carga; lo trae AdminONE, que también cuenta los pendientes en el menú. */
interface Props { accesos: AccesoONE[] | null; onToast: Toast }

export const AdminFunciones: React.FC<Props> = ({ accesos, onToast }) => {
  const { config, cargada } = useConfigFeatures()
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const pilotos = accesos?.filter(a => a.piloto && a.estado === 'APROBADO').length ?? 0

  function preguntar(f: typeof FUNCIONES[number], de: EstadoFuncion, a: EstadoFuncion) {
    setPregunta({
      titulo: `${f.n}: ${NOMBRE_ESTADO[de]} → ${NOMBRE_ESTADO[a]}`,
      detalle: a === 'off' ? f.off : a === 'piloto' ? 'Solo la verán las personas marcadas como piloto.' : 'La verán todas las personas con acceso.',
      boton: 'Confirmar',
      hacer: () => cambiarFuncion(f.id, f.n, a),
    })
  }

  return (
    <div className="aa">
      <style>{CSS}</style>
      <h2>Funciones</h2>
      <p className="sub">Los cambios llegan a la web y a la app en segundos.</p>
      <div className="aa-caja">
        {!cargada ? <div className="aa-vacio">Cargando…</div> : FUNCIONES.map(f => {
          const actual = estadoFuncion(config, f.id)
          const opciones: EstadoFuncion[] = FEATURES_CON_PILOTO.includes(f.id) ? ['off', 'piloto', 'todos'] : ['off', 'todos']
          return (
            <div key={f.id} className="aa-fila">
              <span aria-hidden="true" style={{ fontSize: 20 }}>{f.ico}</span>
              <div className="aa-txt"><b>{f.n}</b>{f.d}</div>
              <Segmentos nombre={f.n} opciones={opciones.map(o => [o, NOMBRE_ESTADO[o]])} actual={actual}
                onElegir={a => preguntar(f, actual, a)} />
            </div>
          )
        })}
      </div>
      <h3>Ingreso por WhatsApp</h3>
      <div className="aa-caja"><div className="aa-fila">
        <span aria-hidden="true" style={{ fontSize: 20 }}>📲</span>
        <div className="aa-txt"><b>Código para entrar</b>{!cargada ? 'Cargando…' : config.ingresoWhatsapp === 'entrante' ? 'La persona nos envía el código. No tiene costo.' : 'Nosotros enviamos el código. Meta cobra cada mensaje.'}</div>
        {cargada && <Segmentos<IngresoWhatsapp> nombre="Código para entrar" opciones={[['entrante', 'Nos lo envían'], ['enviado', 'Lo enviamos']]} actual={config.ingresoWhatsapp}
          onElegir={m => setPregunta({ titulo: m === 'enviado' ? '¿Enviar nosotros el código?' : '¿Que la persona envíe el código?',
            detalle: m === 'enviado' ? 'Necesitas el plan de pago de WhatsApp y una plantilla aprobada. Sin eso, nadie podrá entrar con WhatsApp.' : 'La persona envía un mensaje a nuestro WhatsApp y entra sola. No tiene costo.', boton: 'Confirmar', hacer: () => cambiarIngresoWhatsapp(m) })} />}
      </div></div>
      <p className="sub" style={{ margin: '10px 2px 0' }}>Piloto: solo la ven las personas marcadas como piloto en Accesos ({pilotos}).</p>
      <Historial />
      {pregunta && <Confirmar p={pregunta} onCerrar={() => setPregunta(null)} onToast={onToast} />}
    </div>
  )
}

/** Caficultores con cupo reservado. Al registrarse con el mismo correo o celular aparecen como «Invitado». */
const Invitados: React.FC<{ lista: Invitacion[]; registrada: (i: Invitacion) => boolean; onToast: Toast; preguntar: (p: Pregunta) => void }> = ({ lista, registrada, onToast, preguntar }) => {
  const [f, setF] = useState<Invitacion>({ nombre: '', correo: '', celular: '' })
  const [guardando, setGuardando] = useState(false)
  async function agregar(e: React.FormEvent) {
    e.preventDefault()
    const celular = f.celular.trim() ? celularPeru(f.celular) : ''
    if (celular === null) return onToast('El celular debe tener 9 números y empezar con 9.', 'error')
    if (!f.nombre.trim() || (!f.correo.trim() && !celular)) return onToast('Escribe el nombre y su correo o celular.', 'error')
    setGuardando(true)
    try { await invitar({ ...f, celular }); setF({ nombre: '', correo: '', celular: '' }); onToast('Cupo reservado. No se envió ningún mensaje.') } catch (err) {
      console.error('[AdminAccesos] invitar', err)
      onToast('No se pudo guardar. Inténtalo de nuevo.', 'error')
    } finally { setGuardando(false) }
  }
  const campo = (k: 'nombre' | 'correo' | 'celular', t: string, tipo = 'text') => (
    <input type={tipo} placeholder={t} aria-label={t} value={f[k]} maxLength={120} onChange={e => setF({ ...f, [k]: e.target.value })} />
  )
  return (
    <>
      <h3>Cupos reservados ({lista.length})</h3>
      <div className="aa-caja">
        {lista.map(i => (
          <div key={i.id} className="aa-fila">
            <div className="aa-txt"><b>{i.nombre}</b>{[i.celular && `📱 ${i.celular}`, i.correo && `✉️ ${i.correo}`].filter(Boolean).join(' · ')} · {registrada(i) ? 'ya se registró' : 'aún no se registra'}</div>
            <button type="button" className="aa-btn no" onClick={() => preguntar({ titulo: `¿Quitar el cupo de ${i.nombre}?`, detalle: 'Su cupo quedará libre para otra persona. Si ya se registró, su cuenta sigue igual.', boton: 'Quitar cupo', hacer: () => quitarInvitacion(i.id!) })}>Quitar</button>
          </div>
        ))}
        <form className="aa-inv" onSubmit={e => void agregar(e)} style={lista.length ? undefined : { borderTop: 0 }}>
          {campo('nombre', 'Nombre')}{campo('correo', 'Correo', 'email')}{campo('celular', 'Celular', 'tel')}
          <button type="submit" className="aa-btn ok" disabled={guardando}>Reservar cupo</button>
        </form>
      </div>
    </>
  )
}

const APROBADO = {
  seller: 'Ya puedes completar tu finca y publicar tu primer lote: https://tunaywasi.com/login\n\n¿Tienes Android? También puedes probar nuestra app. Entra y escribe el correo de Google de tu celular: https://tunaywasi.com/probar-app',
  comprador: 'Ya puedes comprar tu café: https://tunaywasi.com/login',
}
const saludo = (a: AccesoONE) => encodeURIComponent(`Hola${a.nombre ? `, ${a.nombre.split(' ')[0]}` : ''}. ${
  a.estado === 'APROBADO' ? `Aprobamos tu registro en Tunay Wasi. ${a.rol === 'seller' ? APROBADO.seller : APROBADO.comprador}` : a.rol === 'seller' ? 'Recibimos tu registro como caficultor.' : 'Recibimos tu registro. Te avisaremos cuando puedas comprar.'}`)

/** Abre WhatsApp con el mensaje ya escrito; lo envía el admin. */
const EnlaceWa: React.FC<{ a: AccesoONE; cel: string; children: React.ReactNode }> = ({ a, cel, children }) => (
  <a className="aa-btn wa" href={`https://wa.me/51${cel}?text=${saludo(a)}`} target="_blank" rel="noopener noreferrer">{children}</a>
)

const FILTROS: [EstadoAcceso, string][] = [['PENDIENTE', 'Por aprobar'], ['APROBADO', 'Aprobadas'], ['RECHAZADO', 'Rechazadas']]

export const AdminAccesos: React.FC<Props & { error: boolean }> = ({ accesos, error, onToast }) => {
  const { config, cargada } = useConfigFeatures()
  const [filtro, setFiltro] = useState<EstadoAcceso>('PENDIENTE')
  const [rol, setRol] = useState<string>('todos')
  const [busca, setBusca] = useState('')
  const [pregunta, setPregunta] = useState<Pregunta | null>(null)
  const [guardando, setGuardando] = useState<string | null>(null)
  const [aprobada, setAprobada] = useState<AccesoONE | null>(null)
  const [invitados, setInvitados] = useState<Invitacion[]>([])
  const [contactos, setContactos] = useState<Record<string, Contacto>>({})
  const pedidos = useRef(new Set<string>())
  useEffect(() => escucharInvitaciones(setInvitados, e => console.error('[AdminAccesos] invitaciones', e)), [])
  useEffect(() => {
    for (const { uid } of accesos ?? []) {
      if (pedidos.current.has(uid)) continue
      pedidos.current.add(uid)
      contactoDe(uid).then(c => setContactos(x => ({ ...x, [uid]: c }))).catch(e => { pedidos.current.delete(uid); console.error('[AdminAccesos] contacto', e) })
    }
  }, [accesos])
  // ¿Wasi puede escribirle? Solo si le escribió en las últimas 24 horas; si no, queda el WhatsApp del admin
  const [porWasi, setPorWasi] = useState<'viendo' | 'si' | 'no' | 'enviando' | 'enviado'>('viendo')
  const uidAprobada = aprobada?.uid
  useEffect(() => {
    if (!uidAprobada) return
    let vivo = true
    setPorWasi('viendo')
    void puedeAvisarWasi(uidAprobada).then(r => { if (vivo) setPorWasi(r.ok && r.puede ? 'si' : 'no') })
    return () => { vivo = false }
  }, [uidAprobada])
  async function avisarWasi(uid: string) {
    setPorWasi('enviando')
    const r = await avisarPorWasi(uid)
    if (r.ok && r.enviado) { setPorWasi('enviado'); return }
    setPorWasi('no')
    onToast('Wasi no pudo enviarle el mensaje. Avísale desde tu WhatsApp.', 'error')
  }
  const celAprobada = aprobada && celularPeru(contactos[aprobada.uid]?.telefono)
  const cuantos = (e: EstadoAcceso) => accesos?.filter(a => a.estado === e).length ?? 0
  const caficultores = accesos?.filter(a => a.rol === 'seller' && a.estado === 'APROBADO').length ?? 0
  const lista = (accesos ?? []).filter(a => a.estado === filtro && (rol === 'todos' || a.rol === rol) && a.nombre.toLowerCase().includes(busca.trim().toLowerCase()))

  // Igual que el job que publica los cupos: aprobados más invitados que aún no se aprueban
  const aprobadosCaf = (accesos ?? []).filter(a => a.rol === 'seller' && a.estado === 'APROBADO')
  const reservados = invitados.filter(i => !aprobadosCaf.some(a => esInvitado(contactos[a.uid], i))).length
  const ocupados = caficultores + reservados
  const invitado = (a: AccesoONE) => a.rol === 'seller' && invitados.some(i => esInvitado(contactos[a.uid], i))

  function aprobarPersona(a: AccesoONE) {
    const hacer = async () => { await aprobarAcceso(a.uid); setAprobada({ ...a, estado: 'APROBADO' }) }
    if (a.rol === 'seller' && !invitado(a) && ocupados >= CUPOS_CAFICULTORES)
      setPregunta({ titulo: `Los ${CUPOS_CAFICULTORES} cupos ya están ocupados`, detalle: `Si apruebas a ${a.nombre}, serán ${ocupados + 1}. También puedes dejarlo para la segunda etapa.`, boton: 'Aprobar igual', hacer })
    else void directo(a.uid, hacer, `${a.nombre} ya puede entrar`)
  }

  async function directo(uid: string, hacer: () => Promise<void>, ok: string) {
    setGuardando(uid)
    try { await hacer(); onToast(ok) } catch (e) {
      console.error('[AdminAccesos]', e)
      onToast('No se pudo guardar el cambio. Inténtalo de nuevo.', 'error')
    } finally { setGuardando(null) }
  }
  function preguntarModo(modo: ModoAcceso) {
    setPregunta(modo === 'abierto'
      ? { titulo: '¿Abrir la app a todos?', detalle: `Entrará cualquiera que se registre, también las personas por aprobar (${cuantos('PENDIENTE')}). Las rechazadas siguen sin acceso.`, boton: 'Abrir a todos', hacer: () => cambiarModoAcceso(modo) }
      : { titulo: '¿Usar la lista de espera?', detalle: `Solo entrarán las personas aprobadas (${cuantos('APROBADO')}). Las demás esperarán tu aprobación, aunque ya usen la app.`, boton: 'Usar lista de espera', hacer: () => cambiarModoAcceso(modo) })
  }
  function preguntarQuitar(a: AccesoONE) {
    setPregunta(a.estado === 'APROBADO'
      ? { titulo: `¿Quitar el acceso a ${a.nombre}?`, detalle: 'No podrá comprar ni publicar. Sus pedidos en curso los atiende soporte.', boton: 'Quitar acceso', hacer: () => quitarAcceso(a.uid) }
      : { titulo: `¿Rechazar a ${a.nombre}?`, detalle: 'No podrá entrar. Puedes aprobar su acceso después.', boton: 'Rechazar', hacer: () => quitarAcceso(a.uid) })
  }

  return (
    <div className="aa">
      <style>{CSS}</style>
      <h2>Accesos</h2>
      <p className="sub">Quién puede usar TunayWasi. No reemplaza la revisión de empresas ni la identidad del caficultor.</p>
      <div className="aa-caja"><div className="aa-fila">
        <span aria-hidden="true" style={{ fontSize: 20 }}>🚪</span>
        <div className="aa-txt"><b>Entrada a la app</b>{!cargada ? 'Cargando…' : config.acceso === 'lista' ? 'Solo entran las personas que apruebas.' : 'Entra cualquiera que se registre.'}</div>
        {cargada && <Segmentos<ModoAcceso> nombre="Entrada a la app" opciones={[['lista', 'Lista de espera'], ['abierto', 'Abierto']]} actual={config.acceso} onElegir={preguntarModo} />}
      </div></div>
      <div className="aa-chips">
        {FILTROS.map(([e, t]) => <button key={e} type="button" aria-pressed={filtro === e} onClick={() => setFiltro(e)}>{t} ({cuantos(e)})</button>)}
      </div>
      <div className="aa-chips" role="group" aria-label="Tipo de persona">
        <button type="button" aria-pressed={rol === 'todos'} onClick={() => setRol('todos')}>Todos</button>
        {['seller', 'buyer_b2c', 'buyer_b2b'].map(r => <button key={r} type="button" aria-pressed={rol === r} onClick={() => setRol(r)}>
          {ROL[r]?.ico} {ROL[r]?.n ?? r} ({(accesos ?? []).filter(a => a.estado === filtro && a.rol === r).length})</button>)}
      </div>
      {accesos !== null && <p className="sub" style={{ margin: '0 2px 10px' }}>🌱 Caficultores: {ocupados} de {CUPOS_CAFICULTORES} cupos ocupados ({caficultores} aprobados y {reservados} reservados).</p>}
      {aprobada && <div className="aa-caja" style={{ marginBottom: 10 }}><div className="aa-fila">
        <span aria-hidden="true" style={{ fontSize: 20 }}>✅</span>
        <div className="aa-txt" role="status"><b>Aprobaste a {aprobada.nombre || 'esta persona'}</b>{
          porWasi === 'viendo' ? 'Revisando si Wasi puede escribirle…'
            : porWasi === 'enviado' ? 'Wasi le envió el aviso por WhatsApp.'
            : porWasi === 'si' || porWasi === 'enviando' ? 'Le escribió a Wasi en las últimas 24 horas: puedes avisarle desde el número de Wasi.'
            : celAprobada ? 'Wasi no puede escribirle ahora. Avísale desde tu WhatsApp: el mensaje ya está escrito.' : 'Wasi no puede escribirle y no dejó su celular.'}</div>
        <div className="aa-acc">{(porWasi === 'si' || porWasi === 'enviando') && <button type="button" className="aa-btn ok" disabled={porWasi === 'enviando'} onClick={() => void avisarWasi(aprobada.uid)}>{porWasi === 'enviando' ? 'Enviando…' : 'Avisar por Wasi'}</button>}
          {porWasi === 'no' && celAprobada && <EnlaceWa a={aprobada} cel={celAprobada}>Escribir desde mi WhatsApp</EnlaceWa>}<button type="button" className="aa-btn" onClick={() => setAprobada(null)}>Cerrar</button></div>
      </div></div>}
      <input className="aa-busca" type="search" placeholder="Buscar por nombre" aria-label="Buscar por nombre" value={busca} onChange={e => setBusca(e.target.value)} />
      <div className="aa-caja">
        {error ? <div className="aa-vacio">No se pudo cargar la lista.</div>
          : accesos === null ? <div className="aa-vacio">Cargando…</div>
          : !lista.length ? <div className="aa-vacio">No hay nadie aquí.</div>
          : lista.map(a => {
            const ocupado = guardando === a.uid
            const contacto = contactos[a.uid]
            const cel = celularPeru(contacto?.telefono)
            const aprobar = <button type="button" className="aa-btn ok" disabled={ocupado} onClick={() => aprobarPersona(a)}>Aprobar</button>
            return (
              <div key={a.uid} className="aa-fila">
                <span aria-hidden="true" style={{ fontSize: 20 }}>{ROL[a.rol]?.ico ?? '👤'}</span>
                <div className="aa-txt"><b>{a.nombre || 'Sin nombre'}{invitado(a) && <span className="aa-tag">Invitado</span>}</b>{ROL[a.rol]?.n ?? a.rol} · entró con {a.via === 'google' ? 'Google' : 'WhatsApp'} · {fecha(a.creadoAt)}
                  {contacto && <><br />{cel ? `📱 ${cel}` : 'Sin celular'}{contacto.email && ` · ✉️ ${contacto.email}`}{contacto.app && <><br />📲 Pidió la app: <b>{contacto.app}</b></>}</>}</div>
                <div className="aa-acc">
                  {cel && <EnlaceWa a={a} cel={cel}>WhatsApp</EnlaceWa>}
                  {a.estado === 'PENDIENTE' && <><button type="button" className="aa-btn no" disabled={ocupado} onClick={() => preguntarQuitar(a)}>Rechazar</button>{aprobar}</>}
                  {a.estado === 'APROBADO' && <>
                    <button type="button" className="aa-btn pil" aria-pressed={a.piloto} disabled={ocupado}
                      onClick={() => void directo(a.uid, () => marcarPiloto(a.uid, !a.piloto), a.piloto ? `${a.nombre} ya no es piloto` : `${a.nombre} verá las funciones en piloto`)}>
                      {a.piloto ? '✓ Piloto' : 'Hacer piloto'}</button>
                    <button type="button" className="aa-btn no" disabled={ocupado} onClick={() => preguntarQuitar(a)}>Quitar acceso</button>
                  </>}
                  {a.estado === 'RECHAZADO' && aprobar}
                </div>
              </div>
            )
          })}
      </div>
      <Invitados lista={invitados} registrada={i => (accesos ?? []).some(a => esInvitado(contactos[a.uid], i))} onToast={onToast} preguntar={setPregunta} />
      <BuscarDocumento onToast={onToast} onPregunta={setPregunta} />
      {pregunta && <Confirmar p={pregunta} onCerrar={() => setPregunta(null)} onToast={onToast} />}
    </div>
  )
}
